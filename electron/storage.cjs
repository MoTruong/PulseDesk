const fs = require('fs');
const path = require('path');

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const NOTE_ID_REGEX = /^(\d{4}-\d{2}-\d{2})(?:_([a-z0-9-]{1,40}))?$/;

const VALID_BACKGROUND_MODES = new Set(['none', 'preset', 'custom']);
const VALID_WALLPAPER_PRESETS = new Set([
  'emerald-aurora',
  'midnight-mesh',
  'obsidian-dusk',
  'cyber-forest',
]);

const MAX_WALLPAPER_BYTES = 12 * 1024 * 1024;
const WALLPAPER_MIME_TO_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const WALLPAPER_EXT_TO_MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

const DEFAULT_SETTINGS = Object.freeze({
  language: 'vi',
  idleThresholdSeconds: 180,
  dailyGoalMinutes: 360,
  launchAtStartup: true,
  minimizeToTray: true,
  pauseOnScreenLock: true,
  trackWindowFocus: true,
  backgroundMode: 'none',
  backgroundPreset: 'emerald-aurora',
  backgroundDim: 48,
  glassOpacity: 56,
  glassBlur: 16,
});

function getLocalDateKey(date = new Date()) {
  const target = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const day = String(target.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidDateKey(value) {
  if (typeof value !== 'string' || !DATE_KEY_REGEX.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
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
  const baseDir = path.resolve(notesDir);
  const resolved = path.resolve(baseDir, `${noteId}.txt`);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

function clampNonNegativeInt(val, max) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(max, Math.floor(val)));
}

function clampIntInRange(val, min, max, fallback) {
  const chosen = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  const safe = typeof chosen === 'number' && Number.isFinite(chosen) ? chosen : min;
  return Math.max(min, Math.min(max, Math.floor(safe)));
}

function createEmptyDayActivity(date) {
  return {
    date,
    activeSeconds: 0,
    idleSeconds: 0,
    keystrokes: 0,
    mouseClicks: 0,
    mouseMoves: 0,
    hourlyActive: Array.from({ length: 24 }, () => 0),
    lastUpdated: new Date().toISOString(),
  };
}

function sanitizeSettings(partial, base = DEFAULT_SETTINGS) {
  const src = partial && typeof partial === 'object' ? partial : {};
  const baseObj = base && typeof base === 'object' ? base : DEFAULT_SETTINGS;

  const baseLang = baseObj.language === 'en' ? 'en' : 'vi';
  const language =
    src.language === 'en' || src.language === 'vi' ? src.language : baseLang;

  const baseIdle = clampIntInRange(
    baseObj.idleThresholdSeconds,
    10,
    3600,
    DEFAULT_SETTINGS.idleThresholdSeconds
  );
  const baseGoal = clampIntInRange(
    baseObj.dailyGoalMinutes,
    30,
    960,
    DEFAULT_SETTINGS.dailyGoalMinutes
  );

  const pickBool = (key) => {
    if (typeof src[key] === 'boolean') return src[key];
    if (typeof baseObj[key] === 'boolean') return baseObj[key];
    return DEFAULT_SETTINGS[key];
  };

  const baseBgMode = VALID_BACKGROUND_MODES.has(baseObj.backgroundMode)
    ? baseObj.backgroundMode
    : DEFAULT_SETTINGS.backgroundMode;
  const backgroundMode = VALID_BACKGROUND_MODES.has(src.backgroundMode)
    ? src.backgroundMode
    : baseBgMode;

  const baseBgPreset = VALID_WALLPAPER_PRESETS.has(baseObj.backgroundPreset)
    ? baseObj.backgroundPreset
    : DEFAULT_SETTINGS.backgroundPreset;
  const backgroundPreset = VALID_WALLPAPER_PRESETS.has(src.backgroundPreset)
    ? src.backgroundPreset
    : baseBgPreset;

  const baseDim = clampIntInRange(
    baseObj.backgroundDim,
    0,
    85,
    DEFAULT_SETTINGS.backgroundDim
  );
  const baseOpacity = clampIntInRange(
    baseObj.glassOpacity,
    25,
    88,
    DEFAULT_SETTINGS.glassOpacity
  );
  const baseBlur = clampIntInRange(
    baseObj.glassBlur,
    0,
    32,
    DEFAULT_SETTINGS.glassBlur
  );

  return {
    language,
    idleThresholdSeconds: clampIntInRange(src.idleThresholdSeconds, 10, 3600, baseIdle),
    dailyGoalMinutes: clampIntInRange(src.dailyGoalMinutes, 30, 960, baseGoal),
    launchAtStartup: pickBool('launchAtStartup'),
    minimizeToTray: pickBool('minimizeToTray'),
    pauseOnScreenLock: pickBool('pauseOnScreenLock'),
    trackWindowFocus: pickBool('trackWindowFocus'),
    backgroundMode,
    backgroundPreset,
    backgroundDim: clampIntInRange(src.backgroundDim, 0, 85, baseDim),
    glassOpacity: clampIntInRange(src.glassOpacity, 25, 88, baseOpacity),
    glassBlur: clampIntInRange(src.glassBlur, 0, 32, baseBlur),
  };
}

function applyActivityTick(activityMap, payload, now = new Date()) {
  const map = activityMap && typeof activityMap === 'object' ? activityMap : {};
  const body = payload && typeof payload === 'object' ? payload : {};
  const safeNow = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();

  const dateKey =
    typeof body.date === 'string' && isValidDateKey(body.date)
      ? body.date
      : getLocalDateKey(safeNow);

  const hour = clampNonNegativeInt(body.hour, 23);
  const activeDelta = clampNonNegativeInt(body.activeSecondsDelta, 120);
  const idleDelta = clampNonNegativeInt(body.idleSecondsDelta, 120);
  const keystrokesDelta = clampNonNegativeInt(body.keystrokesDelta, 5000);
  const mouseClicksDelta = clampNonNegativeInt(body.mouseClicksDelta, 2000);
  const mouseMovesDelta = clampNonNegativeInt(body.mouseMovesDelta, 10000);

  const rawExisting = map[dateKey];
  const existing =
    rawExisting && typeof rawExisting === 'object'
      ? rawExisting
      : createEmptyDayActivity(dateKey);

  const nextHourly =
    Array.isArray(existing.hourlyActive) && existing.hourlyActive.length === 24
      ? existing.hourlyActive.map((v) => clampNonNegativeInt(v, 3600))
      : Array.from({ length: 24 }, () => 0);

  nextHourly[hour] = Math.min(3600, nextHourly[hour] + activeDelta);

  const baseActive = clampNonNegativeInt(existing.activeSeconds, Number.MAX_SAFE_INTEGER);
  const baseIdle = clampNonNegativeInt(existing.idleSeconds, Number.MAX_SAFE_INTEGER);
  const baseKeystrokes = clampNonNegativeInt(existing.keystrokes, Number.MAX_SAFE_INTEGER);
  const baseMouseClicks = clampNonNegativeInt(existing.mouseClicks, Number.MAX_SAFE_INTEGER);
  const baseMouseMoves = clampNonNegativeInt(existing.mouseMoves, Number.MAX_SAFE_INTEGER);

  const updated = {
    date: dateKey,
    activeSeconds: baseActive + activeDelta,
    idleSeconds: baseIdle + idleDelta,
    keystrokes: baseKeystrokes + keystrokesDelta,
    mouseClicks: baseMouseClicks + mouseClicksDelta,
    mouseMoves: baseMouseMoves + mouseMovesDelta,
    hourlyActive: nextHourly,
    lastUpdated: safeNow.toISOString(),
  };

  const nextMap = {
    ...map,
    [dateKey]: updated,
  };

  return { activityMap: nextMap, day: updated };
}

function readJsonFile(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    try {
      if (fs.existsSync(filePath)) {
        const backupPath = `${filePath}.corrupt-${Date.now()}.bak`;
        fs.copyFileSync(filePath, backupPath);
        console.error(`[PulseDesk] Corrupted JSON file ${filePath} backed up to ${backupPath}:`, err);
      }
    } catch (backupErr) {
      console.error(`[PulseDesk] Failed to back up corrupted JSON file ${filePath}:`, backupErr);
    }
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function listNoteSummaries(notesDir) {
  if (!fs.existsSync(notesDir)) return [];
  const entries = fs.readdirSync(notesDir, { withFileTypes: true });
  const summaries = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.txt')) continue;
    const noteId = entry.name.slice(0, -4);
    const notePath = resolveSafeNotePath(notesDir, noteId);
    if (!notePath) continue;

    try {
      const stat = fs.statSync(notePath);
      const content = fs.readFileSync(notePath, 'utf-8');
      const trimmed = content.trim();
      summaries.push({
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
      // Skip unreadable entries safely
    }
  }

  return summaries.sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    return byDate !== 0 ? byDate : b.updatedAt.localeCompare(a.updatedAt);
  });
}

function readNote(notesDir, noteId) {
  const notePath = resolveSafeNotePath(notesDir, noteId);
  if (!notePath) {
    throw new Error('Invalid note ID');
  }
  const dateKey = extractDateFromNoteId(noteId);
  if (!fs.existsSync(notePath)) {
    return {
      id: noteId,
      date: dateKey,
      filename: `${noteId}.txt`,
      content: '',
      exists: false,
      updatedAt: null,
    };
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
}

function writeNote(notesDir, noteId, content) {
  const notePath = resolveSafeNotePath(notesDir, noteId);
  if (!notePath || typeof content !== 'string') {
    throw new Error('Invalid note payload');
  }
  fs.mkdirSync(path.resolve(notesDir), { recursive: true });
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
    notes: listNoteSummaries(notesDir),
  };
}

function removeNote(notesDir, noteId) {
  const notePath = resolveSafeNotePath(notesDir, noteId);
  if (!notePath) {
    throw new Error('Invalid note ID');
  }
  if (fs.existsSync(notePath)) {
    fs.unlinkSync(notePath);
  }
  return {
    deleted: true,
    notes: listNoteSummaries(notesDir),
  };
}

function findWallpaperFile(dataDir) {
  const baseDir = path.resolve(dataDir);
  if (!fs.existsSync(baseDir)) return null;
  for (const [ext, mimeType] of Object.entries(WALLPAPER_EXT_TO_MIME)) {
    const filename = `wallpaper.${ext}`;
    const filePath = path.resolve(baseDir, filename);
    if (fs.existsSync(filePath)) {
      try {
        const stat = fs.statSync(filePath);
        if (stat.isFile() && stat.size > 0 && stat.size <= MAX_WALLPAPER_BYTES) {
          return {
            filePath,
            filename,
            mimeType,
            sizeBytes: stat.size,
            updatedAt: stat.mtime.toISOString(),
          };
        }
      } catch {
        // Ignore unreadable wallpaper entry
      }
    }
  }
  return null;
}

function saveWallpaperFile(dataDir, buffer, mimeType) {
  const normalizedMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : '';
  const ext = WALLPAPER_MIME_TO_EXT[normalizedMime];
  if (!ext) {
    throw new Error('Unsupported wallpaper image type');
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Empty wallpaper payload');
  }
  if (buffer.length > MAX_WALLPAPER_BYTES) {
    throw new Error('Wallpaper exceeds maximum allowed size');
  }

  const baseDir = path.resolve(dataDir);
  fs.mkdirSync(baseDir, { recursive: true });
  const filename = `wallpaper.${ext}`;
  const targetPath = path.resolve(baseDir, filename);
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, targetPath);

  // Remove any stale wallpaper file with another extension
  for (const otherExt of Object.keys(WALLPAPER_EXT_TO_MIME)) {
    if (otherExt === ext) continue;
    const otherPath = path.resolve(baseDir, `wallpaper.${otherExt}`);
    if (fs.existsSync(otherPath)) {
      try {
        fs.unlinkSync(otherPath);
      } catch {
        // Best-effort cleanup
      }
    }
  }

  const stat = fs.statSync(targetPath);
  return {
    filename,
    mimeType: normalizedMime,
    sizeBytes: stat.size,
    updatedAt: stat.mtime.toISOString(),
  };
}

function removeWallpaperFile(dataDir) {
  const baseDir = path.resolve(dataDir);
  if (fs.existsSync(baseDir)) {
    for (const ext of Object.keys(WALLPAPER_EXT_TO_MIME)) {
      const targetPath = path.resolve(baseDir, `wallpaper.${ext}`);
      if (fs.existsSync(targetPath)) {
        try {
          fs.unlinkSync(targetPath);
        } catch {
          // Best-effort removal
        }
      }
    }
  }
  return { deleted: true };
}

module.exports = {
  DEFAULT_SETTINGS,
  MAX_WALLPAPER_BYTES,
  getLocalDateKey,
  isValidDateKey,
  isValidNoteId,
  extractDateFromNoteId,
  resolveSafeNotePath,
  clampNonNegativeInt,
  createEmptyDayActivity,
  sanitizeSettings,
  applyActivityTick,
  readJsonFile,
  writeJsonAtomic,
  listNoteSummaries,
  readNote,
  writeNote,
  removeNote,
  findWallpaperFile,
  saveWallpaperFile,
  removeWallpaperFile,
};
