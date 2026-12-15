import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthlyHeatmapBlocks,
  buildNoteId,
  calculateStreakStats,
  computeFocusSummary,
  computeHeatmapMetrics,
  computeHourlyProfile,
  computeRangeSeries,
  computeWeekdayProfile,
  createEmptyDayActivity,
  extractDateFromNoteId,
  formatDisplayDate,
  formatDuration,
  formatTooltipDate,
  getActivityLevel,
  getAnalyticsStartDateKey,
  isValidDateKey,
  isValidNoteId,
  shiftDateKey,
} from './activityStats';
import type { ActivityMap } from '../types/activity';

test('computeHeatmapMetrics enlarges cells on wide desktop while preventing horizontal overflow', () => {
  const desktop = computeHeatmapMetrics(1120, 62, 12);
  assert.ok(desktop.cellSize >= 13 && desktop.cellSize <= 16.5);
  const totalWidth =
    62 * desktop.cellSize + (62 - 12) * desktop.cellGap + 11 * desktop.monthGap;
  assert.ok(totalWidth <= 1120);

  const compactDesktop = computeHeatmapMetrics(920, 62, 12);
  const compactWidth =
    62 * compactDesktop.cellSize +
    (62 - 12) * compactDesktop.cellGap +
    11 * compactDesktop.monthGap;
  assert.ok(compactWidth <= 920);
});

test('isValidDateKey accepts valid YYYY-MM-DD and rejects path traversal or invalid dates', () => {
  assert.equal(isValidDateKey('2026-12-15'), true);
  assert.equal(isValidDateKey('2024-02-29'), true);
  assert.equal(isValidDateKey('2025-02-29'), false);
  assert.equal(isValidDateKey('2026-13-01'), false);
  assert.equal(isValidDateKey('../etc/passwd'), false);
  assert.equal(isValidDateKey('2026-12-15.txt'), false);
});

test('isValidNoteId and buildNoteId handle daily and Vietnamese-titled .txt note IDs safely', () => {
  assert.equal(isValidNoteId('2026-12-15'), true);
  assert.equal(isValidNoteId('2026-12-15_ke-hoach-tuan'), true);
  assert.equal(isValidNoteId('2026-12-15_../secret'), false);
  assert.equal(isValidNoteId('2026-13-01_test'), false);
  assert.equal(extractDateFromNoteId('2026-12-15_hop-nhom'), '2026-12-15');
  assert.equal(buildNoteId('2026-12-15', 'Đánh giá Kế hoạch tuần mới!'), '2026-12-15_danh-gia-ke-hoach-tuan-moi');
  assert.equal(buildNoteId('2026-12-15', '   '), '2026-12-15');
  assert.equal(buildNoteId('invalid-date', 'Test'), null);
});

test('getActivityLevel maps active time cleanly into 5 tiers against daily goal', () => {
  assert.equal(getActivityLevel(0, 360), 0);
  assert.equal(getActivityLevel(59, 360), 0);
  assert.equal(getActivityLevel(30 * 60, 360), 1); // < 25% of 6h
  assert.equal(getActivityLevel(120 * 60, 360), 2); // 33% of 6h
  assert.equal(getActivityLevel(240 * 60, 360), 3); // 66% of 6h
  assert.equal(getActivityLevel(360 * 60, 360), 4); // 100% of 6h
});

test('buildMonthlyHeatmapBlocks creates 13 segmented rolling blocks ending at todayKey', () => {
  const todayKey = '2026-12-15';
  const map: ActivityMap = {
    '2026-12-15': {
      ...createEmptyDayActivity('2026-12-15'),
      activeSeconds: 4 * 3600,
    },
  };
  const blocks = buildMonthlyHeatmapBlocks(
    'rolling-12m',
    todayKey,
    map,
    360,
    new Set(['2026-12-15'])
  );

  assert.equal(blocks.length, 13);
  assert.equal(blocks[0].label, 'Th12');
  assert.equal(blocks[1].label, 'Th1');
  assert.equal(blocks[12].label, 'Th12');

  const todayCell = blocks[12].columns
    .flat()
    .find((cell) => cell.date === '2026-12-15');
  assert.ok(todayCell);
  assert.equal(todayCell.isToday, true);
  assert.equal(todayCell.hasNote, true);
  assert.equal(todayCell.level, 3);
});

test('calculateStreakStats accurately computes active days, current streak, and max streak', () => {
  const todayKey = '2026-12-15';
  const map: ActivityMap = {};
  const activeDates = [
    '2026-10-01',
    '2026-10-02',
    '2026-10-03',
    '2026-10-04',
    '2026-10-05',
    '2026-12-13',
    '2026-12-14',
    '2026-12-15',
  ];
  for (const d of activeDates) {
    map[d] = { ...createEmptyDayActivity(d), activeSeconds: 1800 };
  }
  // Sub-minute noise should not count as an active day
  map['2026-12-12'] = { ...createEmptyDayActivity('2026-12-12'), activeSeconds: 30 };

  const stats = calculateStreakStats(map, todayKey, 'rolling-12m');
  assert.equal(stats.totalActiveDays, 8);
  assert.equal(stats.maxStreak, 5);
  assert.equal(stats.currentStreak, 3);
});

test('computeRangeSeries, hourly, weekday, and focus summary aggregate accurately', () => {
  const todayKey = '2026-12-15';
  const d1 = shiftDateKey(todayKey, -1);
  const hourly = Array.from({ length: 24 }, () => 0);
  hourly[10] = 3000;
  hourly[15] = 1800;

  const map: ActivityMap = {
    [todayKey]: {
      ...createEmptyDayActivity(todayKey),
      activeSeconds: 4800,
      idleSeconds: 1200,
      keystrokes: 2200,
      mouseClicks: 410,
      mouseMoves: 1500,
      hourlyActive: hourly,
    },
    [d1]: {
      ...createEmptyDayActivity(d1),
      activeSeconds: 3600,
      idleSeconds: 600,
      keystrokes: 1400,
      mouseClicks: 300,
      mouseMoves: 900,
      hourlyActive: hourly,
    },
  };

  const series7 = computeRangeSeries(map, '7d', todayKey);
  assert.equal(series7.length, 7);
  assert.equal(series7[6].activeSeconds, 4800);

  const series12m = computeRangeSeries(map, '12m', todayKey);
  assert.equal(series12m.length, 12);
  assert.equal(series12m[11].activeSeconds, 8400);

  const hourlyProfile = computeHourlyProfile(map, 7, todayKey);
  assert.equal(hourlyProfile.length, 24);
  assert.equal(hourlyProfile[10].totalActiveSeconds, 6000);

  const weekdayProfile = computeWeekdayProfile(map, 7, todayKey);
  assert.equal(weekdayProfile.length, 7);

  const focus = computeFocusSummary(map, 7, todayKey);
  assert.equal(focus.totalActiveSeconds, 8400);
  assert.equal(focus.totalIdleSeconds, 1800);
  assert.equal(focus.focusPercent, 82);
  assert.equal(focus.peakHour, 10);
  assert.equal(focus.longestDay?.date, todayKey);
});

test('formatDuration and bilingual formatters support Vietnamese and English cleanly', () => {
  assert.equal(formatDuration(0, false, 'vi'), '0p');
  assert.equal(formatDuration(45, false, 'vi'), '< 1p');
  assert.equal(formatDuration(3665, false, 'vi'), '1g 01p');
  assert.equal(formatDuration(3665, true, 'vi'), '1g 01p 05s');

  assert.equal(formatDuration(0, false, 'en'), '0m');
  assert.equal(formatDuration(45, false, 'en'), '< 1m');
  assert.equal(formatDuration(3665, false, 'en'), '1h 01m');
  assert.equal(formatDuration(3665, true, 'en'), '1h 01m 05s');

  assert.equal(formatDisplayDate('2026-12-15', 'vi'), 'Thứ Ba, 15/12/2026');
  assert.equal(formatDisplayDate('2026-12-15', 'en'), 'Tue, Dec 15, 2026');
  assert.equal(formatTooltipDate('2026-12-14', 'vi'), '14/12/2026');
  assert.equal(formatTooltipDate('2026-12-14', 'en'), 'Dec 14, 2026');

  const enBlocks = buildMonthlyHeatmapBlocks(
    'rolling-12m',
    '2026-12-15',
    {},
    360,
    new Set(),
    'en'
  );
  assert.equal(enBlocks[0].label, 'Dec');
  assert.equal(enBlocks[1].label, 'Jan');

  const enWeekdays = computeWeekdayProfile({}, 7, '2026-12-15', 'en');
  assert.deepEqual(
    enWeekdays.map((w) => w.label),
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  );
});

test('getAnalyticsStartDateKey aligns 12m summary, hourly, and weekday profiles with computeRangeSeries', () => {
  assert.equal(getAnalyticsStartDateKey('7d', '2026-12-15'), '2026-12-09');
  assert.equal(getAnalyticsStartDateKey('30d', '2026-12-15'), '2026-11-16');

  for (const todayKey of ['2026-12-15', '2026-01-05']) {
    const startKey = getAnalyticsStartDateKey('12m', todayKey);
    const beforeWindow = shiftDateKey(startKey, -1);
    const earlierInOld365 = shiftDateKey(todayKey, -360);
    const futureDay = shiftDateKey(todayKey, 1);

    const hourlyInWindow = Array.from({ length: 24 }, () => 0);
    hourlyInWindow[9] = 1200;
    const hourlyOutsideWindow = Array.from({ length: 24 }, () => 0);
    hourlyOutsideWindow[9] = 5000;

    const map: ActivityMap = {
      [beforeWindow]: {
        ...createEmptyDayActivity(beforeWindow),
        activeSeconds: 5000,
        hourlyActive: hourlyOutsideWindow,
      },
      [earlierInOld365]: {
        ...createEmptyDayActivity(earlierInOld365),
        activeSeconds: 4000,
        hourlyActive: hourlyOutsideWindow,
      },
      [startKey]: {
        ...createEmptyDayActivity(startKey),
        activeSeconds: 1800,
        hourlyActive: hourlyInWindow,
      },
      [shiftDateKey(todayKey, -40)]: {
        ...createEmptyDayActivity(shiftDateKey(todayKey, -40)),
        activeSeconds: 3600,
        hourlyActive: hourlyInWindow,
      },
      [todayKey]: {
        ...createEmptyDayActivity(todayKey),
        activeSeconds: 2400,
        hourlyActive: hourlyInWindow,
      },
      [futureDay]: {
        ...createEmptyDayActivity(futureDay),
        activeSeconds: 9000,
        hourlyActive: hourlyOutsideWindow,
      },
    };

    const series = computeRangeSeries(map, '12m', todayKey);
    const seriesTotal = series.reduce((sum, point) => sum + point.activeSeconds, 0);
    const summary = computeFocusSummary(map, startKey, todayKey);
    const hourlyProfile = computeHourlyProfile(map, startKey, todayKey);
    const weekdayProfile = computeWeekdayProfile(map, startKey, todayKey);

    assert.equal(seriesTotal, 1800 + 3600 + 2400);
    assert.equal(summary.totalActiveSeconds, seriesTotal);
    assert.equal(hourlyProfile[9].totalActiveSeconds, 3600);
    assert.equal(
      weekdayProfile.reduce((sum, bucket) => sum + bucket.totalActiveSeconds, 0),
      seriesTotal
    );
  }
});
