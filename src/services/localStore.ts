import type {
  ActivityMap,
  AppSettings,
  DailyNoteSummary,
  DayActivity,
  NoteDocument,
  UpdateCheckResult,
} from '../types/activity';
import {
  createEmptyDayActivity,
  DEFAULT_SETTINGS,
  extractDateFromNoteId,
  generateInitialSeedData,
  getTodayDateKey,
} from '../utils/activityStats';

export interface BootstrapPayload {
  activityMap: ActivityMap;
  settings: AppSettings;
  notes: DailyNoteSummary[];
  dataDir: string;
  notesDir: string;
  runtimeMode: 'electron' | 'local-server' | 'browser-local';
}

export interface ActivityTickPayload {
  date: string;
  hour: number;
  activeSecondsDelta: number;
  idleSecondsDelta: number;
  keystrokesDelta: number;
  mouseClicksDelta: number;
  mouseMovesDelta: number;
}

declare global {
  interface Window {
    pulseDeskDesktop?: {
      platform: string;
      getBootstrap: () => Promise<Omit<BootstrapPayload, 'runtimeMode'>>;
      recordTick: (payload: ActivityTickPayload) => Promise<{ day: DayActivity }>;
      getNote: (date: string) => Promise<NoteDocument>;
      saveNote: (date: string, content: string) => Promise<{ note: NoteDocument; notes: DailyNoteSummary[] }>;
      deleteNote: (date: string) => Promise<{ deleted: boolean; notes: DailyNoteSummary[] }>;
      saveSettings: (settings: Partial<AppSettings>) => Promise<{ settings: AppSettings }>;
      getSystemIdleSeconds: () => Promise<number>;
      openNotesFolder: () => Promise<void>;
      checkForUpdates?: () => Promise<UpdateCheckResult>;
      openExternal?: (url: string) => Promise<void>;
    };
  }
}

export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
const RELEASES_FALLBACK_URL = 'https://github.com/MoTruong/PulseDesk/releases';

const LS_ACTIVITY_KEY = 'pulsedesk_activity_v1';
const LS_SETTINGS_KEY = 'pulsedesk_settings_v1';
const LS_NOTES_KEY = 'pulsedesk_notes_v1';

let activeRuntimeMode: BootstrapPayload['runtimeMode'] | null = null;

function readLocalFallback(): BootstrapPayload {
  const todayKey = getTodayDateKey();
  let activityMap: ActivityMap | null = null;
  let notesRecord: Record<string, string> | null = null;
  let settings: AppSettings = { ...DEFAULT_SETTINGS };

  try {
    const rawAct = localStorage.getItem(LS_ACTIVITY_KEY);
    if (rawAct) activityMap = JSON.parse(rawAct) as ActivityMap;
    const rawNotes = localStorage.getItem(LS_NOTES_KEY);
    if (rawNotes) notesRecord = JSON.parse(rawNotes) as Record<string, string>;
    const rawSettings = localStorage.getItem(LS_SETTINGS_KEY);
    if (rawSettings) settings = { ...DEFAULT_SETTINGS, ...(JSON.parse(rawSettings) as Partial<AppSettings>) };
  } catch {
    // Ignore storage read errors
  }

  if (!activityMap || Object.keys(activityMap).length === 0) {
    const seeded = generateInitialSeedData(todayKey);
    activityMap = seeded.activityMap;
    notesRecord = notesRecord ?? seeded.notes;
    try {
      localStorage.setItem(LS_ACTIVITY_KEY, JSON.stringify(activityMap));
      localStorage.setItem(LS_NOTES_KEY, JSON.stringify(notesRecord));
    } catch {
      // Ignore storage write errors
    }
  }

  const safeNotes = notesRecord ?? {};
  const notes: DailyNoteSummary[] = Object.entries(safeNotes)
    .map(([noteId, content]) => {
      const trimmed = content.trim();
      const date = extractDateFromNoteId(noteId);
      return {
        id: noteId,
        date,
        filename: `${noteId}.txt`,
        preview: trimmed.replace(/\s+/g, ' ').slice(0, 120) || '(Tệp ghi chú trống)',
        wordCount: trimmed ? trimmed.split(/\s+/).length : 0,
        charCount: content.length,
        sizeBytes: new TextEncoder().encode(content).length,
        updatedAt: new Date().toISOString(),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    activityMap,
    settings,
    notes,
    dataDir: './data',
    notesDir: './data/notes',
    runtimeMode: 'browser-local',
  };
}

export async function fetchBootstrap(): Promise<BootstrapPayload> {
  if (window.pulseDeskDesktop) {
    const data = await window.pulseDeskDesktop.getBootstrap();
    activeRuntimeMode = 'electron';
    return { ...data, runtimeMode: 'electron' };
  }

  try {
    const res = await fetch('/api/bootstrap');
    if (!res.ok) throw new Error('Bootstrap failed');
    const data = (await res.json()) as Omit<BootstrapPayload, 'runtimeMode'>;
    activeRuntimeMode = 'local-server';
    return { ...data, runtimeMode: 'local-server' };
  } catch {
    activeRuntimeMode = 'browser-local';
    return readLocalFallback();
  }
}

export async function persistActivityTick(payload: ActivityTickPayload): Promise<DayActivity | null> {
  if (window.pulseDeskDesktop) {
    const res = await window.pulseDeskDesktop.recordTick(payload);
    return res.day;
  }

  if (activeRuntimeMode === 'browser-local') {
    try {
      const raw = localStorage.getItem(LS_ACTIVITY_KEY);
      const map: ActivityMap = raw ? (JSON.parse(raw) as ActivityMap) : {};
      const existing = map[payload.date] ?? createEmptyDayActivity(payload.date);
      const hourlyActive = [...existing.hourlyActive];
      hourlyActive[payload.hour] = Math.min(3600, (hourlyActive[payload.hour] ?? 0) + payload.activeSecondsDelta);
      const updated: DayActivity = {
        ...existing,
        activeSeconds: existing.activeSeconds + payload.activeSecondsDelta,
        idleSeconds: existing.idleSeconds + payload.idleSecondsDelta,
        keystrokes: existing.keystrokes + payload.keystrokesDelta,
        mouseClicks: existing.mouseClicks + payload.mouseClicksDelta,
        mouseMoves: existing.mouseMoves + payload.mouseMovesDelta,
        hourlyActive,
        lastUpdated: new Date().toISOString(),
      };
      map[payload.date] = updated;
      localStorage.setItem(LS_ACTIVITY_KEY, JSON.stringify(map));
      return updated;
    } catch {
      return null;
    }
  }

  try {
    const res = await fetch('/api/activity/tick', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    if (!res.ok) throw new Error('Tick failed');
    const data = (await res.json()) as { day: DayActivity };
    return data.day;
  } catch {
    return null;
  }
}

export async function fetchNote(noteId: string): Promise<NoteDocument> {
  if (window.pulseDeskDesktop) {
    return window.pulseDeskDesktop.getNote(noteId);
  }

  if (activeRuntimeMode === 'browser-local') {
    const raw = localStorage.getItem(LS_NOTES_KEY);
    const notes: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    const exists = Object.prototype.hasOwnProperty.call(notes, noteId);
    return {
      id: noteId,
      date: extractDateFromNoteId(noteId),
      filename: `${noteId}.txt`,
      content: exists ? notes[noteId] : '',
      exists,
      updatedAt: exists ? new Date().toISOString() : null,
    };
  }

  const res = await fetch(`/api/notes/${encodeURIComponent(noteId)}`);
  if (!res.ok) throw new Error('Fetch note failed');
  return (await res.json()) as NoteDocument;
}

export async function saveNote(
  noteId: string,
  content: string
): Promise<{ note: NoteDocument; notes: DailyNoteSummary[] }> {
  if (window.pulseDeskDesktop) {
    return window.pulseDeskDesktop.saveNote(noteId, content);
  }

  if (activeRuntimeMode === 'browser-local') {
    const raw = localStorage.getItem(LS_NOTES_KEY);
    const notesMap: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    notesMap[noteId] = content;
    localStorage.setItem(LS_NOTES_KEY, JSON.stringify(notesMap));
    const fallback = readLocalFallback();
    return {
      note: {
        id: noteId,
        date: extractDateFromNoteId(noteId),
        filename: `${noteId}.txt`,
        content,
        exists: true,
        updatedAt: new Date().toISOString(),
      },
      notes: fallback.notes,
    };
  }

  const res = await fetch(`/api/notes/${encodeURIComponent(noteId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) throw new Error('Save note failed');
  return (await res.json()) as { note: NoteDocument; notes: DailyNoteSummary[] };
}

export async function deleteNote(noteId: string): Promise<{ deleted: boolean; notes: DailyNoteSummary[] }> {
  if (window.pulseDeskDesktop) {
    return window.pulseDeskDesktop.deleteNote(noteId);
  }

  if (activeRuntimeMode === 'browser-local') {
    const raw = localStorage.getItem(LS_NOTES_KEY);
    const notesMap: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    delete notesMap[noteId];
    localStorage.setItem(LS_NOTES_KEY, JSON.stringify(notesMap));
    const fallback = readLocalFallback();
    return { deleted: true, notes: fallback.notes };
  }

  const res = await fetch(`/api/notes/${encodeURIComponent(noteId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Delete note failed');
  return (await res.json()) as { deleted: boolean; notes: DailyNoteSummary[] };
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  if (window.pulseDeskDesktop) {
    const res = await window.pulseDeskDesktop.saveSettings(partial);
    return res.settings;
  }

  if (activeRuntimeMode === 'browser-local') {
    const raw = localStorage.getItem(LS_SETTINGS_KEY);
    const current = raw ? (JSON.parse(raw) as AppSettings) : { ...DEFAULT_SETTINGS };
    const next = { ...current, ...partial };
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(next));
    return next;
  }

  const res = await fetch('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(partial),
  });
  if (!res.ok) throw new Error('Save settings failed');
  const data = (await res.json()) as { settings: AppSettings };
  return data.settings;
}

export function triggerTxtDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function checkForAppUpdates(): Promise<UpdateCheckResult> {
  if (window.pulseDeskDesktop?.checkForUpdates) {
    return window.pulseDeskDesktop.checkForUpdates();
  }

  const fallbackError: UpdateCheckResult = {
    status: 'error',
    currentVersion: APP_VERSION,
    latestVersion: null,
    releaseUrl: RELEASES_FALLBACK_URL,
    downloadUrl: null,
    assetName: null,
    releaseNotes: '',
    publishedAt: null,
    errorCode: 'network',
  };

  if (activeRuntimeMode === 'browser-local') {
    return fallbackError;
  }

  try {
    const res = await fetch('/api/updates/check');
    if (!res.ok) return fallbackError;
    return (await res.json()) as UpdateCheckResult;
  } catch {
    return fallbackError;
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  if (window.pulseDeskDesktop?.openExternal) {
    await window.pulseDeskDesktop.openExternal(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
