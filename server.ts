import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type { ActivityMap, AppSettings } from './src/types/activity';
import {
  applyActivityTick,
  DEFAULT_SETTINGS,
  getLocalDateKey,
  listNoteSummaries,
  readJsonFile,
  readNote,
  removeNote,
  resolveSafeNotePath,
  sanitizeSettings,
  writeJsonAtomic,
  writeNote,
  findWallpaperFile,
  saveWallpaperFile,
  removeWallpaperFile,
} from './electron/storage.cjs';
import { checkForUpdates } from './electron/updater.cjs';
import { generateInitialSeedData } from './src/utils/activityStats';

const PORT = 3000;
const HOST = process.env.HOST || '127.0.0.1';
const ROOT_DIR = process.cwd();
const APP_VERSION: string = (() => {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, 'package.json'), 'utf-8'));
    return typeof pkg?.version === 'string' ? pkg.version : '1.0.0';
  } catch {
    return '1.0.0';
  }
})();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const NOTES_DIR = path.resolve(DATA_DIR, 'notes');
const ACTIVITY_FILE = path.resolve(DATA_DIR, 'activity-log.json');
const SETTINGS_FILE = path.resolve(DATA_DIR, 'settings.json');

function ensureStorageDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(NOTES_DIR, { recursive: true });
}

function ensureSeededStorage(): { activityMap: ActivityMap; settings: AppSettings } {
  ensureStorageDirs();

  const rawSettings = readJsonFile<Partial<AppSettings>>(SETTINGS_FILE);
  const finalSettings = sanitizeSettings(rawSettings, DEFAULT_SETTINGS);
  if (!rawSettings || JSON.stringify(rawSettings) !== JSON.stringify(finalSettings)) {
    writeJsonAtomic(SETTINGS_FILE, finalSettings);
  }

  let activityMap = readJsonFile<ActivityMap>(ACTIVITY_FILE);
  if (!activityMap || typeof activityMap !== 'object' || Array.isArray(activityMap) || Object.keys(activityMap).length === 0) {
    const todayKey = getLocalDateKey();
    const seeded = generateInitialSeedData(todayKey);
    activityMap = seeded.activityMap;
    writeJsonAtomic(ACTIVITY_FILE, activityMap);

    for (const [dateKey, content] of Object.entries(seeded.notes)) {
      const notePath = resolveSafeNotePath(NOTES_DIR, dateKey);
      if (notePath && !fs.existsSync(notePath)) {
        fs.writeFileSync(notePath, content, 'utf-8');
      }
    }
  }

  return { activityMap, settings: finalSettings };
}

async function startServer(): Promise<void> {
  const { activityMap: initialMap, settings: initialSettings } = ensureSeededStorage();
  let activityCache: ActivityMap = initialMap;
  let settingsCache: AppSettings = initialSettings;

  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/bootstrap', (_req, res) => {
    const notes = listNoteSummaries(NOTES_DIR);
    res.json({
      activityMap: activityCache,
      settings: settingsCache,
      notes,
      dataDir: './data',
      notesDir: './data/notes',
    });
  });

  app.post('/api/activity/tick', (req, res) => {
    const { activityMap: nextMap, day } = applyActivityTick(activityCache, req.body);
    activityCache = nextMap;

    try {
      writeJsonAtomic(ACTIVITY_FILE, activityCache);
      res.json({ day });
    } catch {
      res.status(500).json({ error: 'Không thể lưu dữ liệu hoạt động cục bộ.' });
    }
  });

  app.get('/api/notes', (_req, res) => {
    res.json({ notes: listNoteSummaries(NOTES_DIR) });
  });

  app.get('/api/notes/:id', (req, res) => {
    const noteId = req.params.id;
    if (!resolveSafeNotePath(NOTES_DIR, noteId)) {
      res.status(400).json({ error: 'Tên tệp ghi chú không hợp lệ.' });
      return;
    }

    try {
      res.json(readNote(NOTES_DIR, noteId));
    } catch {
      res.status(500).json({ error: 'Không thể đọc tệp ghi chú .txt.' });
    }
  });

  app.put('/api/notes/:id', (req, res) => {
    const noteId = req.params.id;
    if (!resolveSafeNotePath(NOTES_DIR, noteId)) {
      res.status(400).json({ error: 'Tên tệp ghi chú không hợp lệ.' });
      return;
    }

    const content = typeof req.body?.content === 'string' ? req.body.content : null;
    if (content === null) {
      res.status(400).json({ error: 'Nội dung ghi chú không hợp lệ.' });
      return;
    }

    try {
      res.json(writeNote(NOTES_DIR, noteId, content));
    } catch {
      res.status(500).json({ error: 'Không thể ghi tệp ghi chú .txt.' });
    }
  });

  app.delete('/api/notes/:id', (req, res) => {
    const noteId = req.params.id;
    if (!resolveSafeNotePath(NOTES_DIR, noteId)) {
      res.status(400).json({ error: 'Tên tệp ghi chú không hợp lệ.' });
      return;
    }

    try {
      res.json(removeNote(NOTES_DIR, noteId));
    } catch {
      res.status(500).json({ error: 'Không thể xóa tệp ghi chú .txt.' });
    }
  });

  app.put('/api/settings', (req, res) => {
    const nextSettings = sanitizeSettings(req.body, settingsCache);
    settingsCache = nextSettings;
    try {
      writeJsonAtomic(SETTINGS_FILE, settingsCache);
      res.json({ settings: settingsCache });
    } catch {
      res.status(500).json({ error: 'Không thể lưu cấu hình cục bộ.' });
    }
  });

  app.get('/api/wallpaper', (_req, res) => {
    const info = findWallpaperFile(DATA_DIR);
    if (!info) {
      res.status(204).end();
      return;
    }
    res.setHeader('Content-Type', info.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(info.filePath);
  });

  app.put(
    '/api/wallpaper',
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      limit: '12mb',
    }),
    (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Invalid or unsupported wallpaper image.' });
        return;
      }
      const mimeType = req.get('content-type') || '';
      try {
        const meta = saveWallpaperFile(DATA_DIR, req.body, mimeType);
        res.json(meta);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save wallpaper.' });
      }
    }
  );

  app.delete('/api/wallpaper', (_req, res) => {
    try {
      res.json(removeWallpaperFile(DATA_DIR));
    } catch {
      res.status(500).json({ error: 'Unable to remove wallpaper.' });
    }
  });

  app.get('/api/updates/check', async (_req, res) => {
    const result = await checkForUpdates({ currentVersion: APP_VERSION });
    res.json(result);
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

  app.listen(PORT, HOST, () => {
    console.log(`PulseDesk local server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PulseDesk server:', err);
  process.exit(1);
});
