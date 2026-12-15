export interface DayActivity {
  date: string; // YYYY-MM-DD
  activeSeconds: number;
  idleSeconds: number;
  keystrokes: number;
  mouseClicks: number;
  mouseMoves: number;
  hourlyActive: number[]; // 24 slots, active seconds per hour (0..23)
  lastUpdated: string; // ISO string
}

export type ActivityMap = Record<string, DayActivity>;

export type AppLanguage = 'vi' | 'en';

export type BackgroundMode = 'none' | 'preset' | 'custom';

export type WallpaperPresetId =
  | 'emerald-aurora'
  | 'midnight-mesh'
  | 'obsidian-dusk'
  | 'cyber-forest';

export interface AppSettings {
  language: AppLanguage;
  idleThresholdSeconds: number; // e.g., 15, 60, 180, 300, 600
  dailyGoalMinutes: number; // e.g., 240, 360, 480
  launchAtStartup: boolean;
  minimizeToTray: boolean;
  pauseOnScreenLock: boolean;
  trackWindowFocus: boolean;
  backgroundMode: BackgroundMode;
  backgroundPreset: WallpaperPresetId;
  backgroundDim: number; // 0..85 (%)
  glassOpacity: number; // 25..88 (%)
  glassBlur: number; // 0..32 (px)
}

export interface DailyNoteSummary {
  id: string; // YYYY-MM-DD or YYYY-MM-DD_slug
  date: string; // YYYY-MM-DD
  filename: string; // <id>.txt
  preview: string;
  wordCount: number;
  charCount: number;
  sizeBytes: number;
  updatedAt: string;
}

export interface NoteDocument {
  id: string;
  date: string;
  filename: string;
  content: string;
  exists: boolean;
  updatedAt: string | null;
}

export type TrackerState = 'active' | 'idle' | 'paused';

export type HeatmapPeriod = 'rolling-12m' | string; // 'rolling-12m' or year e.g. '2026', '2025'

export interface HeatmapCell {
  date: string | null; // null for padding cells outside month boundaries
  dayOfMonth: number | null;
  activeSeconds: number;
  idleSeconds: number;
  level: 0 | 1 | 2 | 3 | 4;
  hasNote: boolean;
  isFuture: boolean;
  isToday: boolean;
}

export interface HeatmapMonthBlock {
  key: string; // YYYY-MM
  year: number;
  monthIndex: number; // 0..11
  label: string; // Th1..Th12
  columns: HeatmapCell[][]; // columns of 7 rows (Sun=0..Sat=6)
}

export interface StreakStats {
  totalActiveDays: number;
  currentStreak: number;
  maxStreak: number;
}

export type AnalyticsRange = '7d' | '30d' | '12m';

export interface SeriesPoint {
  key: string;
  label: string;
  sublabel: string;
  activeSeconds: number;
  idleSeconds: number;
  keystrokes: number;
  mouseInteractions: number;
}

export interface HourlyBucket {
  hour: number;
  label: string;
  totalActiveSeconds: number;
  averageMinutes: number;
}

export interface WeekdayBucket {
  weekdayIndex: number; // 0=Mon .. 6=Sun
  label: string;
  averageMinutes: number;
  totalActiveSeconds: number;
  activeDayCount: number;
}

export interface FocusSummary {
  totalActiveSeconds: number;
  totalIdleSeconds: number;
  focusPercent: number;
  averageDailyActiveSeconds: number;
  activeDaysCount: number;
  totalKeystrokes: number;
  totalMouseClicks: number;
  totalMouseMoves: number;
  peakHour: number | null;
  longestDay: { date: string; activeSeconds: number } | null;
}

export type NavSection = 'overview' | 'analytics' | 'notes' | 'settings';

export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'error';
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string;
  downloadUrl: string | null;
  assetName: string | null;
  releaseNotes: string;
  publishedAt: string | null;
  errorCode?: 'rate-limited' | 'http-error' | 'network';
}
