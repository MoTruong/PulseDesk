import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type { ActivityMap, AppSettings, DailyNoteSummary } from './src/types/activity';
import {
  createEmptyDayActivity,
  DEFAULT_SETTINGS,
  extractDateFromNoteId,
  generateInitialSeedData,
  getTodayDateKey,
  isValidDateKey,
  isValidNoteId,
} from './src/utils/activityStats';

const PORT = 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const NOTES_DIR = path.resolve(DATA_DIR, 'notes');
const ACTIVITY_FILE = path.resolve(DATA_DIR, 'activity-log.json');
const SETTINGS_FILE = path.resolve(DATA_DIR, 'settings.json');

function ensureStorageDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(NOTES_DIR, { recursive: true });
}

function resolveSafeNotePath(noteId: string): string | null {
  if (!isValidNoteId(noteId)) {
    return null;
  }
  const resolved = path.resolve(NOTES_DIR, `${noteId}.txt`);
  if (!resolved.startsWith(NOTES_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function ensureSeededStorage(): { activityMap: ActivityMap; settings: AppSettings } {
  ensureStorageDirs();

  let settings = readJsonFile<Partial<AppSettings>>(SETTINGS_FILE);
  const mergedSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(settings ?? {}),
    language: settings?.language === 'en' ? 'en' : 'vi',
  };
  if (!settings || settings.language !== mergedSettings.language) {
    writeJsonAtomic(SETTINGS_FILE, mergedSettings);
  }
  const finalSettings = mergedSettings;

  let activityMap = readJsonFile<ActivityMap>(ACTIVITY_FILE);
  if (!activityMap || Object.keys(activityMap).length === 0) {
    const todayKey = getTodayDateKey();
    const seeded = generateInitialSeedData(todayKey);
    activityMap = seeded.activityMap;
    writeJsonAtomic(ACTIVITY_FILE, activityMap);

    for (const [dateKey, content] of Object.entries(seeded.notes)) {
      const notePath = resolveSafeNotePath(dateKey);
      if (notePath && !fs.existsSync(notePath)) {
        fs.writeFileSync(notePath, content, 'utf-8');
      }
    }
  }

  return { activityMap, settings: finalSettings };
}

function listNoteSummaries(): DailyNoteSummary[] {
  ensureStorageDirs();
  const entries = fs.readdirSync(NOTES_DIR, { withFileTypes: true });
  const summaries: DailyNoteSummary[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.txt')) continue;
    const noteId = entry.name.slice(0, -4);
    const notePath = resolveSafeNotePath(noteId);
    if (!notePath) continue;

    try {
      const stat = fs.statSync(notePath);
      const content = fs.readFileSync(notePath, 'utf-8');
      const trimmed = content.trim();
      const firstLines = trimmed.replace(/\s+/g, ' ').slice(0, 120);
      const words = trimmed ? trimmed.split(/\s+/).length : 0;
      const dateKey = extractDateFromNoteId(noteId);

      summaries.push({
        id: noteId,
        date: dateKey,
        filename: `${noteId}.txt`,
        preview: firstLines || '(Tệp ghi chú trống)',
        wordCount: words,
        charCount: content.length,
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
      });
    } catch {
      // Skip unreadable entries safely
    }
  }

  summaries.sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  return summaries;
}

function clampNonNegativeInt(val: unknown, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(max, Math.floor(val)));
}

async function startServer(): Promise<void> {
  const { activityMap: initialMap, settings: initialSettings } = ensureSeededStorage();
  let activityCache: ActivityMap = initialMap;
  let settingsCache: AppSettings = initialSettings;

  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/bootstrap', (_req, res) => {
    const notes = listNoteSummaries();
    res.json({
      activityMap: activityCache,
      settings: settingsCache,
      notes,
      dataDir: './data',
      notesDir: './data/notes',
    });
  });

  app.post('/api/activity/tick', (req, res) => {
    const body = req.body ?? {};
    const dateKey = typeof body.date === 'string' && isValidDateKey(body.date)
      ? body.date
      : getTodayDateKey();
    const hour = clampNonNegativeInt(body.hour, 23);
    const activeDelta = clampNonNegativeInt(body.activeSecondsDelta, 120);
    const idleDelta = clampNonNegativeInt(body.idleSecondsDelta, 120);
    const keystrokesDelta = clampNonNegativeInt(body.keystrokesDelta, 5000);
    const mouseClicksDelta = clampNonNegativeInt(body.mouseClicksDelta, 2000);
    const mouseMovesDelta = clampNonNegativeInt(body.mouseMovesDelta, 10000);

    const existing = activityCache[dateKey] ?? createEmptyDayActivity(dateKey);
    const nextHourly = Array.isArray(existing.hourlyActive) && existing.hourlyActive.length === 24
      ? [...existing.hourlyActive]
      : Array.from({ length: 24 }, () => 0);
    nextHourly[hour] = Math.min(3600, nextHourly[hour] + activeDelta);

    const updated = {
      ...existing,
      activeSeconds: existing.activeSeconds + activeDelta,
      idleSeconds: existing.idleSeconds + idleDelta,
      keystrokes: existing.keystrokes + keystrokesDelta,
      mouseClicks: existing.mouseClicks + mouseClicksDelta,
      mouseMoves: existing.mouseMoves + mouseMovesDelta,
      hourlyActive: nextHourly,
      lastUpdated: new Date().toISOString(),
    };

    activityCache = {
      ...activityCache,
      [dateKey]: updated,
    };

    try {
      writeJsonAtomic(ACTIVITY_FILE, activityCache);
      res.json({ day: updated });
    } catch {
      res.status(500).json({ error: 'Không thể lưu dữ liệu hoạt động cục bộ.' });
    }
  });

  app.get('/api/notes', (_req, res) => {
    res.json({ notes: listNoteSummaries() });
  });

  app.get('/api/notes/:id', (req, res) => {
    const noteId = req.params.id;
    const notePath = resolveSafeNotePath(noteId);
    if (!notePath) {
      res.status(400).json({ error: 'Tên tệp ghi chú không hợp lệ.' });
      return;
    }

    const dateKey = extractDateFromNoteId(noteId);
    if (!fs.existsSync(notePath)) {
      res.json({
        id: noteId,
        date: dateKey,
        filename: `${noteId}.txt`,
        content: '',
        exists: false,
        updatedAt: null,
      });
      return;
    }

    try {
      const content = fs.readFileSync(notePath, 'utf-8');
      const stat = fs.statSync(notePath);
      res.json({
        id: noteId,
        date: dateKey,
        filename: `${noteId}.txt`,
        content,
        exists: true,
        updatedAt: stat.mtime.toISOString(),
      });
    } catch {
      res.status(500).json({ error: 'Không thể đọc tệp ghi chú .txt.' });
    }
  });

  app.put('/api/notes/:id', (req, res) => {
    const noteId = req.params.id;
    const notePath = resolveSafeNotePath(noteId);
    if (!notePath) {
      res.status(400).json({ error: 'Tên tệp ghi chú không hợp lệ.' });
      return;
    }

    const content = typeof req.body?.content === 'string' ? req.body.content : null;
    if (content === null) {
      res.status(400).json({ error: 'Nội dung ghi chú không hợp lệ.' });
      return;
    }

    const dateKey = extractDateFromNoteId(noteId);
    try {
      ensureStorageDirs();
      fs.writeFileSync(notePath, content, 'utf-8');
      const stat = fs.statSync(notePath);
      res.json({
        note: {
          id: noteId,
          date: dateKey,
          filename: `${noteId}.txt`,
          content,
          exists: true,
          updatedAt: stat.mtime.toISOString(),
        },
        notes: listNoteSummaries(),
      });
    } catch {
      res.status(500).json({ error: 'Không thể ghi tệp ghi chú .txt.' });
    }
  });

  app.delete('/api/notes/:id', (req, res) => {
    const noteId = req.params.id;
    const notePath = resolveSafeNotePath(noteId);
    if (!notePath) {
      res.status(400).json({ error: 'Tên tệp ghi chú không hợp lệ.' });
      return;
    }

    try {
      if (fs.existsSync(notePath)) {
        fs.unlinkSync(notePath);
      }
      res.json({ deleted: true, notes: listNoteSummaries() });
    } catch {
      res.status(500).json({ error: 'Không thể xóa tệp ghi chú .txt.' });
    }
  });

  app.put('/api/settings', (req, res) => {
    const body = req.body ?? {};
    const nextLanguage =
      body.language === 'en' || body.language === 'vi'
        ? body.language
        : settingsCache.language;
    const nextSettings: AppSettings = {
      language: nextLanguage,
      idleThresholdSeconds: Math.max(
        10,
        Math.min(3600, clampNonNegativeInt(body.idleThresholdSeconds ?? settingsCache.idleThresholdSeconds, 3600))
      ),
      dailyGoalMinutes: Math.max(
        30,
        Math.min(960, clampNonNegativeInt(body.dailyGoalMinutes ?? settingsCache.dailyGoalMinutes, 960))
      ),
      launchAtStartup:
        typeof body.launchAtStartup === 'boolean'
          ? body.launchAtStartup
          : settingsCache.launchAtStartup,
      minimizeToTray:
        typeof body.minimizeToTray === 'boolean'
          ? body.minimizeToTray
          : settingsCache.minimizeToTray,
      pauseOnScreenLock:
        typeof body.pauseOnScreenLock === 'boolean'
          ? body.pauseOnScreenLock
          : settingsCache.pauseOnScreenLock,
      trackWindowFocus:
        typeof body.trackWindowFocus === 'boolean'
          ? body.trackWindowFocus
          : settingsCache.trackWindowFocus,
    };

    settingsCache = nextSettings;
    try {
      writeJsonAtomic(SETTINGS_FILE, settingsCache);
      res.json({ settings: settingsCache });
    } catch {
      res.status(500).json({ error: 'Không thể lưu cấu hình cục bộ.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8's default /@vite/client still attempts a WebSocket connection on port 24678
    // even when hmr: false and ws: false. Serve a lightweight WebSocket-free ESM shim
    // that preserves dev CSS injection (updateStyle/removeStyle) and hot context APIs.
    const NO_WS_VITE_CLIENT = `
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
export class ErrorOverlay extends HTMLElement {}
`.trimStart();

    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(NO_WS_VITE_CLIENT);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PulseDesk local server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PulseDesk server:', err);
  process.exit(1);
});
