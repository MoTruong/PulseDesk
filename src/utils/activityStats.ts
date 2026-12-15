import type {
  ActivityMap,
  AnalyticsRange,
  AppLanguage,
  AppSettings,
  DayActivity,
  FocusSummary,
  HeatmapCell,
  HeatmapMonthBlock,
  HeatmapPeriod,
  HourlyBucket,
  SeriesPoint,
  StreakStats,
  WeekdayBucket,
} from '../types/activity';

export const DEFAULT_SETTINGS: AppSettings = {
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
};

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const NOTE_ID_REGEX = /^(\d{4}-\d{2}-\d{2})(?:_([a-z0-9-]{1,40}))?$/;

const SHORT_MONTH_LABELS: Record<AppLanguage, string[]> = {
  vi: ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

const WEEKDAY_LABELS: Record<AppLanguage, string[]> = {
  vi: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};

export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_REGEX.test(value)) {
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

export function isValidNoteId(value: string): boolean {
  const match = NOTE_ID_REGEX.exec(value);
  if (!match) return false;
  return isValidDateKey(match[1]);
}

export function extractDateFromNoteId(noteId: string): string {
  const match = NOTE_ID_REGEX.exec(noteId);
  return match ? match[1] : noteId.slice(0, 10);
}

export function slugifyNoteTitle(rawTitle: string): string {
  return rawTitle
    .trim()
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}

export function buildNoteId(dateKey: string, rawTitle?: string): string | null {
  if (!isValidDateKey(dateKey)) return null;
  const slug = rawTitle ? slugifyNoteTitle(rawTitle) : '';
  return slug ? `${dateKey}_${slug}` : dateKey;
}

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateKey(now: Date = new Date()): string {
  return formatDateKey(now);
}

export function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKeyLocal(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKey(dt);
}

export function formatDisplayDate(dateKey: string, lang: AppLanguage = 'vi'): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const dt = parseDateKeyLocal(dateKey);
  if (lang === 'en') {
    const dayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthName = SHORT_MONTH_LABELS.en[dt.getMonth()];
    return `${dayNamesEn[dt.getDay()]}, ${monthName} ${dt.getDate()}, ${dt.getFullYear()}`;
  }
  const dayNamesVi = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dayName = dayNamesVi[dt.getDay()];
  const day = String(dt.getDate()).padStart(2, '0');
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  return `${dayName}, ${day}/${month}/${dt.getFullYear()}`;
}

export function formatTooltipDate(dateKey: string, lang: AppLanguage = 'vi'): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const dt = parseDateKeyLocal(dateKey);
  if (lang === 'en') {
    const monthName = SHORT_MONTH_LABELS.en[dt.getMonth()];
    return `${monthName} ${dt.getDate()}, ${dt.getFullYear()}`;
  }
  const day = String(dt.getDate()).padStart(2, '0');
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${dt.getFullYear()}`;
}

export function formatShortDate(dateKey: string, lang: AppLanguage = 'vi'): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  if (lang === 'en') {
    const dt = parseDateKeyLocal(dateKey);
    return `${SHORT_MONTH_LABELS.en[dt.getMonth()]} ${dt.getDate()}`;
  }
  const [, m, d] = dateKey.split('-');
  return `${d}/${m}`;
}

export function formatDuration(
  totalSeconds: number,
  includeSeconds = false,
  lang: AppLanguage = 'vi'
): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const hUnit = lang === 'en' ? 'h' : 'g';
  const mUnit = lang === 'en' ? 'm' : 'p';

  if (includeSeconds) {
    if (hours > 0) {
      return `${hours}${hUnit} ${String(minutes).padStart(2, '0')}${mUnit} ${String(seconds).padStart(2, '0')}s`;
    }
    if (minutes > 0) {
      return `${minutes}${mUnit} ${String(seconds).padStart(2, '0')}s`;
    }
    return `${seconds}s`;
  }

  if (hours > 0) {
    return `${hours}${hUnit} ${String(minutes).padStart(2, '0')}${mUnit}`;
  }
  if (minutes > 0) {
    return `${minutes}${mUnit}`;
  }
  if (safe > 0) {
    return `< 1${mUnit}`;
  }
  return `0${mUnit}`;
}

export function formatClockTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createEmptyDayActivity(date: string): DayActivity {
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

/**
 * Maps active seconds against the user's daily goal into 5 discrete levels (0..4)
 * matching the reference heatmap's charcoal + 4-tier emerald scale.
 */
export function getActivityLevel(
  activeSeconds: number,
  dailyGoalMinutes: number
): 0 | 1 | 2 | 3 | 4 {
  if (activeSeconds < 60) return 0;
  const goalSeconds = Math.max(1800, dailyGoalMinutes * 60);
  const ratio = activeSeconds / goalSeconds;
  if (ratio < 0.25) return 1;
  if (ratio < 0.55) return 2;
  if (ratio < 0.9) return 3;
  return 4;
}

export interface HeatmapLayoutMetrics {
  cellSize: number;
  cellGap: number;
  monthGap: number;
}

/**
 * Computes responsive square dimensions so the activity board uses full card width
 * with generous cell size on desktop while keeping all 12-13 monthly blocks unclipped.
 */
export function computeHeatmapMetrics(
  containerWidth: number,
  totalColumns: number,
  blockCount: number
): HeatmapLayoutMetrics {
  if (containerWidth < 700 || totalColumns <= 0 || blockCount <= 0) {
    return { cellSize: 12, cellGap: 3, monthGap: 10 };
  }

  const cellGap = containerWidth >= 1060 ? 3.5 : 3;
  const monthGap = containerWidth >= 1180 ? 12 : containerWidth >= 960 ? 10 : 8;
  const innerColumnGaps = Math.max(0, totalColumns - blockCount) * cellGap;
  const interMonthGaps = Math.max(0, blockCount - 1) * monthGap;
  const availableForCells = containerWidth - innerColumnGaps - interMonthGaps - 6;
  const rawCell = Math.floor((availableForCells / totalColumns) * 10) / 10;

  return {
    cellSize: Math.max(10.5, Math.min(16.5, rawCell)),
    cellGap,
    monthGap,
  };
}

/**
 * Builds monthly segmented blocks identical in structure to the reference heatmap:
 * - Rolling 12 months shows 13 month blocks starting from the same month last year
 *   up to the current month (e.g. Dec -> Jan .. Nov -> Dec), or 12 months (Jan..Dec) for a specific year.
 * - Each month block is laid out in 7-row week columns (Sun..Sat) with padding cells
 *   outside the month's exact start/end boundaries.
 */
export function buildMonthlyHeatmapBlocks(
  period: HeatmapPeriod,
  todayKey: string,
  activityMap: ActivityMap,
  dailyGoalMinutes: number,
  noteDates: Set<string>,
  lang: AppLanguage = 'vi'
): HeatmapMonthBlock[] {
  const today = parseDateKeyLocal(todayKey);
  const months: Array<{ year: number; monthIndex: number; minDay?: number; maxDay?: number }> = [];

  if (period === 'rolling-12m') {
    const startDate = new Date(today.getFullYear(), today.getMonth() - 12, today.getDate());
    let cursorYear = startDate.getFullYear();
    let cursorMonth = startDate.getMonth();
    const endYear = today.getFullYear();
    const endMonth = today.getMonth();

    while (cursorYear < endYear || (cursorYear === endYear && cursorMonth <= endMonth)) {
      const isFirst = cursorYear === startDate.getFullYear() && cursorMonth === startDate.getMonth();
      const isLast = cursorYear === endYear && cursorMonth === endMonth;
      months.push({
        year: cursorYear,
        monthIndex: cursorMonth,
        minDay: isFirst ? startDate.getDate() : undefined,
        maxDay: isLast ? today.getDate() : undefined,
      });
      cursorMonth += 1;
      if (cursorMonth > 11) {
        cursorMonth = 0;
        cursorYear += 1;
      }
    }
  } else {
    const targetYear = Number(period);
    const validYear = Number.isInteger(targetYear) && targetYear >= 2000 && targetYear <= 2100
      ? targetYear
      : today.getFullYear();
    for (let m = 0; m < 12; m += 1) {
      months.push({ year: validYear, monthIndex: m });
    }
  }

  return months.map(({ year, monthIndex, minDay, maxDay }) => {
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const firstDay = minDay ?? 1;
    const lastDay = maxDay ?? daysInMonth;

    const firstWeekday = new Date(year, monthIndex, firstDay).getDay(); // 0=Sun..6=Sat
    const columns: HeatmapCell[][] = [];
    let currentCol: HeatmapCell[] = Array.from({ length: 7 }, () => createEmptyCell());

    for (let day = firstDay; day <= lastDay; day += 1) {
      const dt = new Date(year, monthIndex, day);
      const weekday = dt.getDay();
      if (day > firstDay && weekday === 0) {
        columns.push(currentCol);
        currentCol = Array.from({ length: 7 }, () => createEmptyCell());
      }

      const dateKey = formatDateKey(dt);
      const record = activityMap[dateKey];
      const activeSeconds = record?.activeSeconds ?? 0;
      const idleSeconds = record?.idleSeconds ?? 0;
      const isFuture = dateKey > todayKey;

      currentCol[weekday] = {
        date: dateKey,
        dayOfMonth: day,
        activeSeconds,
        idleSeconds,
        level: isFuture ? 0 : getActivityLevel(activeSeconds, dailyGoalMinutes),
        hasNote: noteDates.has(dateKey),
        isFuture,
        isToday: dateKey === todayKey,
      };
    }

    // Ensure at least the populated final column is pushed (if month had >=1 day)
    if (lastDay >= firstDay) {
      // Keep firstWeekday alignment clean
      void firstWeekday;
      columns.push(currentCol);
    }

    return {
      key: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
      year,
      monthIndex,
      label: SHORT_MONTH_LABELS[lang][monthIndex],
      columns,
    };
  });
}

function createEmptyCell(): HeatmapCell {
  return {
    date: null,
    dayOfMonth: null,
    activeSeconds: 0,
    idleSeconds: 0,
    level: 0,
    hasNote: false,
    isFuture: false,
    isToday: false,
  };
}

export function calculateStreakStats(
  activityMap: ActivityMap,
  todayKey: string,
  period?: HeatmapPeriod
): StreakStats {
  const activeDates = Object.values(activityMap)
    .filter((entry) => {
      if (entry.activeSeconds < 60 || !isValidDateKey(entry.date) || entry.date > todayKey) {
        return false;
      }
      if (!period || period === 'rolling-12m') {
        const cutoff = shiftDateKey(todayKey, -365);
        return entry.date >= cutoff;
      }
      return entry.date.startsWith(`${period}-`);
    })
    .map((entry) => entry.date)
    .sort();

  const uniqueDates = Array.from(new Set(activeDates));
  const totalActiveDays = uniqueDates.length;

  // All-time max streak across entire map (matching screenshot "All-time max streak")
  const allActiveSorted = Object.values(activityMap)
    .filter((entry) => entry.activeSeconds >= 60 && isValidDateKey(entry.date) && entry.date <= todayKey)
    .map((entry) => entry.date)
    .sort();

  const uniqueAll = Array.from(new Set(allActiveSorted));
  let maxStreak = 0;
  let running = 0;
  let prev: string | null = null;

  for (const dateKey of uniqueAll) {
    if (prev && shiftDateKey(prev, 1) === dateKey) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > maxStreak) {
      maxStreak = running;
    }
    prev = dateKey;
  }

  // Current streak ending today or yesterday
  const activeSet = new Set(uniqueAll);
  let currentStreak = 0;
  let probe = activeSet.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  while (activeSet.has(probe)) {
    currentStreak += 1;
    probe = shiftDateKey(probe, -1);
  }

  return {
    totalActiveDays,
    currentStreak,
    maxStreak,
  };
}

export function computeRangeSeries(
  activityMap: ActivityMap,
  range: AnalyticsRange,
  todayKey: string,
  lang: AppLanguage = 'vi'
): SeriesPoint[] {
  const weekdayLabels = WEEKDAY_LABELS[lang];
  const monthLabels = SHORT_MONTH_LABELS[lang];

  if (range === '7d' || range === '30d') {
    const days = range === '7d' ? 7 : 30;
    const points: SeriesPoint[] = [];
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const dateKey = shiftDateKey(todayKey, -offset);
      const record = activityMap[dateKey];
      const dt = parseDateKeyLocal(dateKey);
      const weekday = weekdayLabels[(dt.getDay() + 6) % 7];
      points.push({
        key: dateKey,
        label: range === '7d' ? weekday : formatShortDate(dateKey, lang),
        sublabel: formatShortDate(dateKey, lang),
        activeSeconds: record?.activeSeconds ?? 0,
        idleSeconds: record?.idleSeconds ?? 0,
        keystrokes: record?.keystrokes ?? 0,
        mouseInteractions: (record?.mouseClicks ?? 0) + (record?.mouseMoves ?? 0),
      });
    }
    return points;
  }

  // 12 months aggregated monthly
  const today = parseDateKeyLocal(todayKey);
  const points: SeriesPoint[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const dt = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const year = dt.getFullYear();
    const monthIndex = dt.getMonth();
    const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;

    let activeSeconds = 0;
    let idleSeconds = 0;
    let keystrokes = 0;
    let mouseInteractions = 0;

    for (const record of Object.values(activityMap)) {
      if (record.date.startsWith(prefix) && record.date <= todayKey) {
        activeSeconds += record.activeSeconds;
        idleSeconds += record.idleSeconds;
        keystrokes += record.keystrokes;
        mouseInteractions += record.mouseClicks + record.mouseMoves;
      }
    }

    points.push({
      key: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
      label: monthLabels[monthIndex],
      sublabel: `${monthLabels[monthIndex]} ${year}`,
      activeSeconds,
      idleSeconds,
      keystrokes,
      mouseInteractions,
    });
  }
  return points;
}

export function getAnalyticsStartDateKey(
  range: AnalyticsRange,
  todayKey: string
): string {
  if (range === '7d') {
    return shiftDateKey(todayKey, -6);
  }
  if (range === '30d') {
    return shiftDateKey(todayKey, -29);
  }
  const today = parseDateKeyLocal(todayKey);
  return formatDateKey(new Date(today.getFullYear(), today.getMonth() - 11, 1));
}

function resolveAnalyticsCutoff(
  rangeOrStartDate: number | string,
  todayKey: string
): string {
  if (typeof rangeOrStartDate === 'string' && isValidDateKey(rangeOrStartDate)) {
    return rangeOrStartDate;
  }
  const rangeDays = typeof rangeOrStartDate === 'number' ? rangeOrStartDate : 1;
  return shiftDateKey(todayKey, -(rangeDays - 1));
}

export function computeHourlyProfile(
  activityMap: ActivityMap,
  rangeOrStartDate: number | string,
  todayKey: string
): HourlyBucket[] {
  const totals = Array.from({ length: 24 }, () => 0);
  const cutoff = resolveAnalyticsCutoff(rangeOrStartDate, todayKey);
  let contributingDays = 0;

  for (const record of Object.values(activityMap)) {
    if (record.date >= cutoff && record.date <= todayKey && record.activeSeconds >= 60) {
      contributingDays += 1;
      for (let h = 0; h < 24; h += 1) {
        totals[h] += record.hourlyActive?.[h] ?? 0;
      }
    }
  }

  const divisor = Math.max(1, contributingDays);
  return totals.map((totalActiveSeconds, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}h`,
    totalActiveSeconds,
    averageMinutes: Math.round((totalActiveSeconds / divisor / 60) * 10) / 10,
  }));
}

export function computeWeekdayProfile(
  activityMap: ActivityMap,
  rangeOrStartDate: number | string,
  todayKey: string,
  lang: AppLanguage = 'vi'
): WeekdayBucket[] {
  const cutoff = resolveAnalyticsCutoff(rangeOrStartDate, todayKey);
  const totals = Array.from({ length: 7 }, () => 0);
  const counts = Array.from({ length: 7 }, () => 0);

  for (const record of Object.values(activityMap)) {
    if (record.date >= cutoff && record.date <= todayKey && record.activeSeconds >= 60) {
      const dt = parseDateKeyLocal(record.date);
      const monBased = (dt.getDay() + 6) % 7; // 0=Mon..6=Sun
      totals[monBased] += record.activeSeconds;
      counts[monBased] += 1;
    }
  }

  return WEEKDAY_LABELS[lang].map((label, weekdayIndex) => {
    const activeDayCount = counts[weekdayIndex];
    const totalActiveSeconds = totals[weekdayIndex];
    const averageMinutes =
      activeDayCount > 0 ? Math.round(totalActiveSeconds / activeDayCount / 60) : 0;
    return {
      weekdayIndex,
      label,
      averageMinutes,
      totalActiveSeconds,
      activeDayCount,
    };
  });
}

export function computeFocusSummary(
  activityMap: ActivityMap,
  rangeOrStartDate: number | string,
  todayKey: string
): FocusSummary {
  const cutoff = resolveAnalyticsCutoff(rangeOrStartDate, todayKey);
  let totalActiveSeconds = 0;
  let totalIdleSeconds = 0;
  let activeDaysCount = 0;
  let totalKeystrokes = 0;
  let totalMouseClicks = 0;
  let totalMouseMoves = 0;
  let longestDay: { date: string; activeSeconds: number } | null = null;
  const hourlyTotals = Array.from({ length: 24 }, () => 0);

  for (const record of Object.values(activityMap)) {
    if (record.date >= cutoff && record.date <= todayKey) {
      totalActiveSeconds += record.activeSeconds;
      totalIdleSeconds += record.idleSeconds;
      totalKeystrokes += record.keystrokes;
      totalMouseClicks += record.mouseClicks;
      totalMouseMoves += record.mouseMoves;
      if (record.activeSeconds >= 60) {
        activeDaysCount += 1;
      }
      if (!longestDay || record.activeSeconds > longestDay.activeSeconds) {
        if (record.activeSeconds > 0) {
          longestDay = { date: record.date, activeSeconds: record.activeSeconds };
        }
      }
      for (let h = 0; h < 24; h += 1) {
        hourlyTotals[h] += record.hourlyActive?.[h] ?? 0;
      }
    }
  }

  const totalTracked = totalActiveSeconds + totalIdleSeconds;
  const focusPercent =
    totalTracked > 0 ? Math.round((totalActiveSeconds / totalTracked) * 100) : 0;
  const averageDailyActiveSeconds =
    activeDaysCount > 0 ? Math.round(totalActiveSeconds / activeDaysCount) : 0;

  let peakHour: number | null = null;
  let peakVal = 0;
  for (let h = 0; h < 24; h += 1) {
    if (hourlyTotals[h] > peakVal) {
      peakVal = hourlyTotals[h];
      peakHour = h;
    }
  }

  return {
    totalActiveSeconds,
    totalIdleSeconds,
    focusPercent,
    averageDailyActiveSeconds,
    activeDaysCount,
    totalKeystrokes,
    totalMouseClicks,
    totalMouseMoves,
    peakHour,
    longestDay,
  };
}

/**
 * Deterministic PRNG so first-launch offline history is stable and realistic.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function generateInitialSeedData(todayKey: string): {
  activityMap: ActivityMap;
  notes: Record<string, string>;
} {
  const rand = seededRandom(20261215);
  const activityMap: ActivityMap = {};

  // Populate realistic working history across the last 365 days
  // with strong recent streak + scattered natural gaps + realistic hourly curves
  for (let offset = 360; offset >= 0; offset -= 1) {
    const dateKey = shiftDateKey(todayKey, -offset);
    const dt = parseDateKeyLocal(dateKey);
    const dayOfWeek = dt.getDay(); // 0=Sun, 6=Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    // Recent 12 days have high continuity to show a clear streak
    const forceActive = offset <= 6 || (offset >= 18 && offset <= 27);
    const activeChance = forceActive ? 0.96 : isWeekend ? 0.32 : 0.68;

    if (rand() > activeChance) {
      continue;
    }

    // Active hours between 45 mins and 7.5 hours
    const baseMinutes =
      offset === 0
        ? 198 // Today starts with ~3h 18m already tracked today
        : isWeekend
          ? 55 + Math.floor(rand() * 195)
          : 90 + Math.floor(rand() * 340);

    const activeSeconds = baseMinutes * 60 + Math.floor(rand() * 55);
    const idleRatio = 0.12 + rand() * 0.24;
    const idleSeconds = Math.round(activeSeconds * idleRatio);

    // Distribute active seconds realistically across morning (9-12), afternoon (14-18), evening (20-23)
    const hourlyActive = Array.from({ length: 24 }, () => 0);
    const weights = [
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, // 00-05
      0.01, 0.03, 0.07, 0.12, 0.14, 0.11, // 06-11
      0.04, 0.07, 0.13, 0.15, 0.14, 0.10, // 12-17
      0.05, 0.06, 0.09, 0.10, 0.06, 0.02, // 18-23
    ];

    const jittered = weights.map((w) => (w > 0 ? w * (0.4 + rand() * 1.2) : 0));
    const weightSum = jittered.reduce((a, b) => a + b, 0) || 1;
    let remaining = activeSeconds;
    for (let h = 0; h < 24; h += 1) {
      const share = Math.min(3540, Math.round((jittered[h] / weightSum) * activeSeconds));
      const clamped = Math.min(remaining, share);
      hourlyActive[h] = clamped;
      remaining -= clamped;
    }
    if (remaining > 0) {
      hourlyActive[15] = Math.min(3590, hourlyActive[15] + remaining);
    }

    const keystrokes = Math.round(baseMinutes * (28 + rand() * 34));
    const mouseClicks = Math.round(baseMinutes * (9 + rand() * 14));
    const mouseMoves = Math.round(baseMinutes * (45 + rand() * 60));

    activityMap[dateKey] = {
      date: dateKey,
      activeSeconds,
      idleSeconds,
      keystrokes,
      mouseClicks,
      mouseMoves,
      hourlyActive,
      lastUpdated: `${dateKey}T21:15:00.000Z`,
    };
  }

  const notes: Record<string, string> = {
    [todayKey]: `Nhật ký công việc hôm nay (${formatShortDate(todayKey)})\n\n- Hoàn thiện module theo dõi hoạt động bàn phím & chuột cục bộ.\n- Kiểm tra lại ngưỡng phát hiện nhàn rỗi (3 phút) để lọc chính xác lúc rời bàn làm việc.\n- Chiều nay: Rà soát tài liệu đóng gói ứng dụng cho Linux, macOS và Windows.`,
    [shiftDateKey(todayKey, -1)]: `Ghi chú ngày ${formatShortDate(shiftDateKey(todayKey, -1))}\n\n- Tập trung cao độ khung giờ 09:00 - 11:30 và 14:30 - 17:00.\n- Đã xử lý xong phần lưu trữ offline không cần Internet.\n- Cần ngủ sớm hơn để duy trì nhịp làm việc ổn định tuần tới.`,
    [shiftDateKey(todayKey, -2)]: `Tổng kết nhanh ${formatShortDate(shiftDateKey(todayKey, -2))}\n\n- Dành 2 tiếng đọc tài liệu kỹ thuật hệ thống khay ứng dụng (System Tray).\n- Thử nghiệm tự động lưu ghi chú thành từng file .txt riêng biệt theo ngày.`,
    [shiftDateKey(todayKey, -5)]: `Ý tưởng cải tiến thống kê\n\n- Bổ sung biểu đồ phân bổ theo 24 giờ trong ngày để biết khung giờ làm việc hiệu quả nhất.\n- So sánh thời gian tương tác thực tế với thời gian máy mở nhưng không có người dùng.`,
  };

  return { activityMap, notes };
}
