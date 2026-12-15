/**
 * PulseDesk Cross-Platform Electron Main Process (Linux, macOS, Windows)
 * - Runs locally offline with zero external network dependencies.
 * - Lives in the OS System Tray / Menu Bar for one-click access.
 * - Auto-launches at OS login (Windows, macOS, Linux XDG autostart).
 * - Uses OS-level powerMonitor.getSystemIdleTime() + lock-screen/suspend hooks
 *   to accurately distinguish real keyboard/mouse activity from unattended screen-on time.
 * - Persists daily notes as plain UTF-8 YYYY-MM-DD.txt files inside userData/notes.
 */
const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  powerMonitor,
  shell,
  Tray,
} = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const NOTE_ID_REGEX = /^(\d{4}-\d{2}-\d{2})(?:_([a-z0-9-]{1,40}))?$/;

let mainWindow = null;
let tray = null;
let isQuitting = false;
let isScreenLocked = false;

function getStoragePaths() {
  const dataDir = path.resolve(app.getPath('userData'), 'pulsedesk-data');
  const notesDir = path.resolve(dataDir, 'notes');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(notesDir, { recursive: true });
  return {
    dataDir,
    notesDir,
    activityFile: path.resolve(dataDir, 'activity-log.json'),
    settingsFile: path.resolve(dataDir, 'settings.json'),
  };
}

function isValidDateKey(value) {
  if (typeof value !== 'string' || !DATE_KEY_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidNoteId(value) {
  if (typeof value !== 'string') return false;
  const match = NOTE_ID_REGEX.exec(value);
  return Boolean(match && isValidDateKey(match[1]));
}

function extractDateFromNoteId(noteId) {
  const match = NOTE_ID_REGEX.exec(noteId);
  return match ? match[1] : String(noteId).slice(0, 10);
}

function resolveSafeNotePath(notesDir, noteId) {
  if (!isValidNoteId(noteId)) return null;
  const resolved = path.resolve(notesDir, `${noteId}.txt`);
  if (!resolved.startsWith(notesDir + path.sep)) return null;
  return resolved;
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, filePath);
}

function listNoteSummaries(notesDir) {
  const entries = fs.readdirSync(notesDir, { withFileTypes: true });
  const list = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.txt')) continue;
    const noteId = entry.name.slice(0, -4);
    const notePath = resolveSafeNotePath(notesDir, noteId);
    if (!notePath) continue;
    try {
      const stat = fs.statSync(notePath);
      const content = fs.readFileSync(notePath, 'utf-8');
      const trimmed = content.trim();
      list.push({
        id: noteId,
        date: extractDateFromNoteId(noteId),
        filename: `${noteId}.txt`,
        preview: trimmed.replace(/\s+/g, ' ').slice(0, 120) || '(Tệp ghi chú trống)',
        wordCount: trimmed ? trimmed.split(/\s+/).length : 0,
        charCount: content.length,
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
      });
    } catch {
      // ignore unreadable entry
    }
  }
  return list.sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    return byDate !== 0 ? byDate : b.updatedAt.localeCompare(a.updatedAt);
  });
}

function applyAutoStartSetting(enabled) {
  if (process.platform === 'darwin' || process.platform === 'win32') {
    app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
    return;
  }
  // Linux XDG autostart desktop entry
  if (process.platform === 'linux') {
    const autostartDir = path.join(os.homedir(), '.config', 'autostart');
    const desktopFile = path.join(autostartDir, 'pulsedesk.desktop');
    try {
      if (enabled) {
        fs.mkdirSync(autostartDir, { recursive: true });
        const content = [
          '[Desktop Entry]',
          'Type=Application',
          'Name=PulseDesk',
          'Comment=Theo doi thoi gian hoat dong truoc may tinh',
          `Exec=${process.execPath}`,
          'Terminal=false',
          'X-GNOME-Autostart-enabled=true',
        ].join('\n');
        fs.writeFileSync(desktopFile, content, 'utf-8');
      } else if (fs.existsSync(desktopFile)) {
        fs.unlinkSync(desktopFile);
      }
    } catch {
      // Ignore permission issues in restricted sandboxes
    }
  }
}

function resolveAssetPath(filename) {
  const defaultPath = path.join(__dirname, filename);
  const unpackedPath = defaultPath.replace(
    `${path.sep}app.asar${path.sep}`,
    `${path.sep}app.asar.unpacked${path.sep}`
  );
  if (unpackedPath !== defaultPath && fs.existsSync(unpackedPath)) {
    return unpackedPath;
  }
  return defaultPath;
}

function createTrayIcon() {
  const iconPath = resolveAssetPath('tray-icon.png');
  // On Linux (GNOME AppIndicator / StatusNotifierItem), passing a real unpacked
  // PNG path or non-empty NativeImage is required; SVG data URLs render empty (...).
  const img = nativeImage.createFromPath(iconPath);
  if (process.platform === 'darwin') {
    return img.resize({ width: 18, height: 18, quality: 'best' });
  }
  if (process.platform === 'linux') {
    return iconPath;
  }
  return img.resize({ width: 22, height: 22, quality: 'best' });
}

function createWindow(settings) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 920,
    minHeight: 620,
    backgroundColor: '#171717',
    icon: resolveAssetPath('app-icon.png'),
    title: 'PulseDesk — Theo dõi thời gian hoạt động',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const devUrl = process.env.PULSEDESK_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting && settings.minimizeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function showAndFocusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  if (!mainWindow.isVisible()) {
    mainWindow.show();
  }
  mainWindow.focus();
}

function setupTray() {
  if (tray && !tray.isDestroyed()) return;
  tray = new Tray(createTrayIcon());
  tray.setToolTip('PulseDesk — Nhấn để xem hoạt động hôm nay');

  const toggleWindow = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      showAndFocusMainWindow();
    }
  };

  tray.on('click', toggleWindow);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Mở PulseDesk', click: showAndFocusMainWindow },
      { type: 'separator' },
      { label: 'Thoát hoàn toàn', click: () => { isQuitting = true; app.quit(); } },
    ])
  );
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showAndFocusMainWindow();
  });

  app.on('before-quit', () => {
    isQuitting = true;
    if (tray && !tray.isDestroyed()) {
      tray.destroy();
      tray = null;
    }
  });

  app.whenReady().then(() => {
  const paths = getStoragePaths();
  const rawSettings = readJson(paths.settingsFile, {});
  let settings = {
    language: rawSettings.language === 'en' ? 'en' : 'vi',
    idleThresholdSeconds: 180,
    dailyGoalMinutes: 360,
    launchAtStartup: true,
    minimizeToTray: true,
    pauseOnScreenLock: true,
    trackWindowFocus: true,
    ...rawSettings,
  };
  let activityMap = readJson(paths.activityFile, {});

  applyAutoStartSetting(settings.launchAtStartup);
  createWindow(settings);
  setupTray();

  powerMonitor.on('lock-screen', () => { isScreenLocked = true; });
  powerMonitor.on('suspend', () => { isScreenLocked = true; });
  powerMonitor.on('unlock-screen', () => { isScreenLocked = false; });
  powerMonitor.on('resume', () => { isScreenLocked = false; });

  ipcMain.handle('pulsedesk:bootstrap', () => ({
    activityMap,
    settings,
    notes: listNoteSummaries(paths.notesDir),
    dataDir: paths.dataDir,
    notesDir: paths.notesDir,
  }));

  ipcMain.handle('pulsedesk:tick', (_e, payload) => {
    const dateKey = isValidDateKey(payload?.date)
      ? payload.date
      : new Date().toISOString().slice(0, 10);
    const hour = Math.max(0, Math.min(23, Math.floor(Number(payload?.hour) || 0)));
    const existing = activityMap[dateKey] || {
      date: dateKey,
      activeSeconds: 0,
      idleSeconds: 0,
      keystrokes: 0,
      mouseClicks: 0,
      mouseMoves: 0,
      hourlyActive: Array.from({ length: 24 }, () => 0),
      lastUpdated: new Date().toISOString(),
    };

    const nextHourly = [...existing.hourlyActive];
    const activeDelta = Math.max(0, Math.min(120, Math.floor(Number(payload?.activeSecondsDelta) || 0)));
    const idleDelta = Math.max(0, Math.min(120, Math.floor(Number(payload?.idleSecondsDelta) || 0)));
    nextHourly[hour] = Math.min(3600, (nextHourly[hour] || 0) + activeDelta);

    const updated = {
      ...existing,
      activeSeconds: existing.activeSeconds + activeDelta,
      idleSeconds: existing.idleSeconds + idleDelta,
      keystrokes: existing.keystrokes + Math.max(0, Math.floor(Number(payload?.keystrokesDelta) || 0)),
      mouseClicks: existing.mouseClicks + Math.max(0, Math.floor(Number(payload?.mouseClicksDelta) || 0)),
      mouseMoves: existing.mouseMoves + Math.max(0, Math.floor(Number(payload?.mouseMovesDelta) || 0)),
      hourlyActive: nextHourly,
      lastUpdated: new Date().toISOString(),
    };
    activityMap[dateKey] = updated;
    writeJsonAtomic(paths.activityFile, activityMap);
    return { day: updated };
  });

  ipcMain.handle('pulsedesk:getNote', (_e, noteId) => {
    const notePath = resolveSafeNotePath(paths.notesDir, noteId);
    if (!notePath) throw new Error('Invalid note ID');
    const dateKey = extractDateFromNoteId(noteId);
    if (!fs.existsSync(notePath)) {
      return { id: noteId, date: dateKey, filename: `${noteId}.txt`, content: '', exists: false, updatedAt: null };
    }
    const stat = fs.statSync(notePath);
    return {
      id: noteId,
      date: dateKey,
      filename: `${noteId}.txt`,
      content: fs.readFileSync(notePath, 'utf-8'),
      exists: true,
      updatedAt: stat.mtime.toISOString(),
    };
  });

  ipcMain.handle('pulsedesk:saveNote', (_e, noteId, content) => {
    const notePath = resolveSafeNotePath(paths.notesDir, noteId);
    if (!notePath || typeof content !== 'string') throw new Error('Invalid note payload');
    fs.writeFileSync(notePath, content, 'utf-8');
    const stat = fs.statSync(notePath);
    return {
      note: {
        id: noteId,
        date: extractDateFromNoteId(noteId),
        filename: `${noteId}.txt`,
        content,
        exists: true,
        updatedAt: stat.mtime.toISOString(),
      },
      notes: listNoteSummaries(paths.notesDir),
    };
  });

  ipcMain.handle('pulsedesk:deleteNote', (_e, noteId) => {
    const notePath = resolveSafeNotePath(paths.notesDir, noteId);
    if (!notePath) throw new Error('Invalid note ID');
    if (fs.existsSync(notePath)) fs.unlinkSync(notePath);
    return { deleted: true, notes: listNoteSummaries(paths.notesDir) };
  });

  ipcMain.handle('pulsedesk:saveSettings', (_e, partial) => {
    const nextLang =
      partial?.language === 'en' || partial?.language === 'vi'
        ? partial.language
        : settings.language;
    settings = { ...settings, ...partial, language: nextLang };
    writeJsonAtomic(paths.settingsFile, settings);
    applyAutoStartSetting(settings.launchAtStartup);
    return { settings };
  });

  ipcMain.handle('pulsedesk:idleSeconds', () => {
    if (isScreenLocked && settings.pauseOnScreenLock) {
      return settings.idleThresholdSeconds + 60;
    }
    return powerMonitor.getSystemIdleTime();
  });

    ipcMain.handle('pulsedesk:openNotesFolder', () => shell.openPath(paths.notesDir));
  });

  app.on('activate', () => {
    showAndFocusMainWindow();
  });
}
