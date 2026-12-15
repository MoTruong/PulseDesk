import type {
  ActivityMap,
  AppSettings,
  DailyNoteSummary,
  DayActivity,
  NoteDocument,
} from '../src/types/activity';

export interface ActivityTickInput {
  date?: unknown;
  hour?: unknown;
  activeSecondsDelta?: unknown;
  idleSecondsDelta?: unknown;
  keystrokesDelta?: unknown;
  mouseClicksDelta?: unknown;
  mouseMovesDelta?: unknown;
}

export declare const DEFAULT_SETTINGS: Readonly<AppSettings>;
export declare const MAX_WALLPAPER_BYTES: number;

export interface WallpaperFileInfo {
  filePath: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface SavedWallpaperMeta {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  updatedAt: string;
}

export declare function getLocalDateKey(date?: Date): string;
export declare function isValidDateKey(value: unknown): value is string;
export declare function isValidNoteId(value: unknown): value is string;
export declare function extractDateFromNoteId(noteId: string): string;
export declare function resolveSafeNotePath(notesDir: string, noteId: string): string | null;
export declare function clampNonNegativeInt(val: unknown, max: number): number;
export declare function createEmptyDayActivity(date: string): DayActivity;

export declare function sanitizeSettings(
  partial: Partial<AppSettings> | Record<string, unknown> | null | undefined,
  base?: AppSettings
): AppSettings;

export declare function applyActivityTick(
  activityMap: ActivityMap | null | undefined,
  payload: ActivityTickInput | null | undefined,
  now?: Date
): { activityMap: ActivityMap; day: DayActivity };

export declare function readJsonFile<T = unknown>(filePath: string): T | null;
export declare function readJsonFile<T>(filePath: string, fallback: T): T;
export declare function writeJsonAtomic(filePath: string, data: unknown): void;

export declare function listNoteSummaries(notesDir: string): DailyNoteSummary[];
export declare function readNote(notesDir: string, noteId: string): NoteDocument;
export declare function writeNote(
  notesDir: string,
  noteId: string,
  content: string
): { note: NoteDocument; notes: DailyNoteSummary[] };
export declare function removeNote(
  notesDir: string,
  noteId: string
): { deleted: boolean; notes: DailyNoteSummary[] };

export declare function findWallpaperFile(dataDir: string): WallpaperFileInfo | null;
export declare function saveWallpaperFile(
  dataDir: string,
  buffer: Buffer,
  mimeType: string
): SavedWallpaperMeta;
export declare function removeWallpaperFile(dataDir: string): { deleted: boolean };
