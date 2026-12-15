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
const {
  applyActivityTick,
  DEFAULT_SETTINGS,
  listNoteSummaries,
  readJsonFile,
  readNote,
  removeNote,
  sanitizeSettings,
  writeJsonAtomic,
  writeNote,
  findWallpaperFile,
  saveWallpaperFile,
  removeWallpaperFile,
} = require('./storage.cjs');
const { checkForUpdates, isAllowedExternalUrl } = require('./updater.cjs');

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

function createWindow(getSettings) {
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
      backgroundThrottling: false,
    },
  });

  const devUrl = process.env.PULSEDESK_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting && getSettings().minimizeToTray) {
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
  const rawSettings = readJsonFile(paths.settingsFile, {});
  let settings = sanitizeSettings(rawSettings, DEFAULT_SETTINGS);
  const rawActivity = readJsonFile(paths.activityFile, {});
  let activityMap =
    rawActivity && typeof rawActivity === 'object' && !Array.isArray(rawActivity)
      ? rawActivity
      : {};

  applyAutoStartSetting(settings.launchAtStartup);
  createWindow(() => settings);
  setupTray();

  powerMonitor.on('lock-screen', () => { isScreenLocked = true; });
  powerMonitor.on('suspend', () => { isScreenLocked = true; });
  powerMonitor.on('unlock-screen', () => { isScreenLocked = false; });
  powerMonitor.on('resume', () => {
    try {
      if (powerMonitor.getSystemIdleState(1) !== 'locked') {
        isScreenLocked = false;
      }
    } catch {
      // Keep current lock state if idle state query fails
    }
  });

  ipcMain.handle('pulsedesk:bootstrap', () => ({
    activityMap,
    settings,
    notes: listNoteSummaries(paths.notesDir),
    dataDir: paths.dataDir,
    notesDir: paths.notesDir,
  }));

  ipcMain.handle('pulsedesk:tick', (_e, payload) => {
    const result = applyActivityTick(activityMap, payload);
    activityMap = result.activityMap;
    writeJsonAtomic(paths.activityFile, activityMap);
    return { day: result.day };
  });

  ipcMain.handle('pulsedesk:getNote', (_e, noteId) => {
    return readNote(paths.notesDir, noteId);
  });

  ipcMain.handle('pulsedesk:saveNote', (_e, noteId, content) => {
    return writeNote(paths.notesDir, noteId, content);
  });

  ipcMain.handle('pulsedesk:deleteNote', (_e, noteId) => {
    return removeNote(paths.notesDir, noteId);
  });

  ipcMain.handle('pulsedesk:saveSettings', (_e, partial) => {
    settings = sanitizeSettings(partial, settings);
    writeJsonAtomic(paths.settingsFile, settings);
    applyAutoStartSetting(settings.launchAtStartup);
    return { settings };
  });

  ipcMain.handle('pulsedesk:idleSeconds', () => {
    if (settings.pauseOnScreenLock) {
      let lockedByOs = false;
      try {
        lockedByOs = powerMonitor.getSystemIdleState(1) === 'locked';
      } catch {
        lockedByOs = false;
      }
      if (isScreenLocked || lockedByOs) {
        return settings.idleThresholdSeconds + 60;
      }
    }
    return powerMonitor.getSystemIdleTime();
  });

    ipcMain.handle('pulsedesk:openNotesFolder', () => shell.openPath(paths.notesDir));
    ipcMain.handle('pulsedesk:getWallpaper', () => {
      const info = findWallpaperFile(paths.dataDir);
      if (!info) return null;
      try {
        return {
          bytes: fs.readFileSync(info.filePath),
          mimeType: info.mimeType,
          updatedAt: info.updatedAt,
        };
      } catch {
        return null;
      }
    });
    ipcMain.handle('pulsedesk:saveWallpaper', (_e, payload) => {
      const rawBytes = payload && payload.bytes;
      const mimeType = payload && payload.mimeType;
      const buffer = Buffer.isBuffer(rawBytes)
        ? rawBytes
        : rawBytes instanceof ArrayBuffer
          ? Buffer.from(rawBytes)
          : ArrayBuffer.isView(rawBytes)
            ? Buffer.from(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength)
            : null;
      return saveWallpaperFile(paths.dataDir, buffer, mimeType);
    });
    ipcMain.handle('pulsedesk:removeWallpaper', () => {
      return removeWallpaperFile(paths.dataDir);
    });
    ipcMain.handle('pulsedesk:checkForUpdates', () =>
      checkForUpdates({
        currentVersion: app.getVersion(),
        platform: process.platform,
        arch: process.arch,
      })
    );
    ipcMain.handle('pulsedesk:openExternal', (_e, url) => {
      if (!isAllowedExternalUrl(url)) {
        throw new Error('Blocked external URL');
      }
      return shell.openExternal(url);
    });
  });

  app.on('activate', () => {
    showAndFocusMainWindow();
  });
}
