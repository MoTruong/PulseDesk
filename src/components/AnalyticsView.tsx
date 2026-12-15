import { memo, useMemo, useState } from 'react';
import type {
  ActivityMap,
  AnalyticsRange,
  AppLanguage,
} from '../types/activity';
import {
  computeFocusSummary,
  computeHourlyProfile,
  computeRangeSeries,
  computeWeekdayProfile,
  formatDuration,
  formatShortDate,
  getAnalyticsStartDateKey,
} from '../utils/activityStats';
import { getIntlLocale, getTranslations } from '../utils/i18n';

interface AnalyticsViewProps {
  activityMap: ActivityMap;
  todayKey: string;
  language: AppLanguage;
}

export const AnalyticsView = memo(function AnalyticsView({
  activityMap,
  todayKey,
  language,
}: AnalyticsViewProps) {
  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const t = getTranslations(language).analytics;
  const locale = getIntlLocale(language);

  const rangeOptions: Array<{
    value: AnalyticsRange;
    label: string;
    days: number;
  }> = useMemo(
    () => [
      { value: '7d', label: t.range7d, days: 7 },
      { value: '30d', label: t.range30d, days: 30 },
      { value: '12m', label: t.range12m, days: 365 },
    ],
    [t.range7d, t.range30d, t.range12m]
  );

  const rangeMeta =
    rangeOptions.find((r) => r.value === range) ?? rangeOptions[0];

  const startDateKey = useMemo(
    () => getAnalyticsStartDateKey(range, todayKey),
    [range, todayKey]
  );

  const series = useMemo(
    () => computeRangeSeries(activityMap, range, todayKey, language),
    [activityMap, range, todayKey, language]
  );

  const summary = useMemo(
    () => computeFocusSummary(activityMap, startDateKey, todayKey),
    [activityMap, startDateKey, todayKey]
  );

  const hourlyProfile = useMemo(
    () => computeHourlyProfile(activityMap, startDateKey, todayKey),
    [activityMap, startDateKey, todayKey]
  );

  const weekdayProfile = useMemo(
    () => computeWeekdayProfile(activityMap, startDateKey, todayKey, language),
    [activityMap, startDateKey, todayKey, language]
  );

  const maxBarTotal = useMemo(
    () =>
      Math.max(
        3600,
        ...series.map((p) => p.activeSeconds + p.idleSeconds)
      ),
    [series]
  );

  const maxHourlyAvg = useMemo(
    () => Math.max(10, ...hourlyProfile.map((h) => h.averageMinutes)),
    [hourlyProfile]
  );

  const maxWeekdayAvg = useMemo(
    () => Math.max(30, ...weekdayProfile.map((w) => w.averageMinutes)),
    [weekdayProfile]
  );

  const totalInputs =
    summary.totalKeystrokes + summary.totalMouseClicks + summary.totalMouseMoves;
  const keyboardShare =
    totalInputs > 0 ? Math.round((summary.totalKeystrokes / totalInputs) * 100) : 0;
  const mouseShare = totalInputs > 0 ? 100 - keyboardShare : 0;

  const activeHoverPoint =
    hoveredIdx !== null && series[hoveredIdx] ? series[hoveredIdx] : null;

  return (
    <div className="space-y-6">
      {/* Header & Range Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#f2f2f2] tracking-tight">
            {t.heading}
          </h2>
          <p className="mt-1 text-sm text-[#8c8c8c]">{t.subtitle}</p>
        </div>

        <div
          role="tablist"
          aria-label={t.rangeTablistAria}
          className="inline-flex items-center gap-1 p-1 rounded-lg pd-card border"
        >
          {rangeOptions.map((opt) => {
            const active = opt.value === range;
            return (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setRange(opt.value);
                  setHoveredIdx(null);
                }}
                className={[
                  'px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  active
                    ? 'bg-[#28c244] text-[#07190b] font-semibold'
                    : 'text-[#a3a3a3] hover:text-[#f2f2f2]',
                ].join(' ')}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-column summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-xl pd-card border divide-y sm:divide-y-0 sm:divide-x pd-divide-y pd-sm-divide-x">
        <div className="p-5">
          <p className="text-xs text-[#8c8c8c]">{t.totalActive}</p>
          <p className="mt-2 text-2xl font-semibold font-mono text-[#f2f2f2] tabular-nums">
            {formatDuration(summary.totalActiveSeconds, false, language)}
          </p>
          <p className="mt-1 text-xs text-[#737373] tabular-nums">
            {t.activeDaysSub(summary.activeDaysCount)}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-[#8c8c8c]">{t.avgDaily}</p>
          <p className="mt-2 text-2xl font-semibold font-mono text-[#28c244] tabular-nums">
            {formatDuration(summary.averageDailyActiveSeconds, false, language)}
          </p>
          <p className="mt-1 text-xs text-[#737373] tabular-nums">
            {summary.longestDay
              ? t.highestSub(
                  formatDuration(summary.longestDay.activeSeconds, false, language),
                  formatShortDate(summary.longestDay.date, language)
                )
              : t.noDataSub}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-[#8c8c8c]">{t.focusRate}</p>
          <p className="mt-2 text-2xl font-semibold font-mono text-[#f2f2f2] tabular-nums">
            {summary.focusPercent}%
          </p>
          <p className="mt-1 text-xs text-[#737373] tabular-nums">
            {t.idleSub(formatDuration(summary.totalIdleSeconds, false, language))}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-[#8c8c8c]">{t.peakHourTitle}</p>
          <p className="mt-2 text-2xl font-semibold font-mono text-[#f2f2f2] tabular-nums">
            {summary.peakHour !== null
              ? `${String(summary.peakHour).padStart(2, '0')}:00 – ${String((summary.peakHour + 1) % 24).padStart(2, '0')}:00`
              : '--:--'}
          </p>
          <p className="mt-1 text-xs text-[#737373]">
            {t.basedOnSub(rangeMeta.label)}
          </p>
        </div>
      </div>

      {/* Primary Stacked Bar Chart: Active vs Idle */}
      <section className="rounded-xl pd-card border p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-sm font-semibold text-[#f2f2f2]">
              {t.barChartTitle(rangeMeta.label)}
            </h3>
            <p className="mt-0.5 text-xs text-[#8c8c8c] min-h-[18px]">
              {activeHoverPoint ? (
                <span className="font-mono text-[#d4d4d4] tabular-nums">
                  {activeHoverPoint.sublabel}: {t.hoverBarActive}{' '}
                  <span className="text-[#28c244]">
                    {formatDuration(activeHoverPoint.activeSeconds, false, language)}
                  </span>{' '}
                  · {t.hoverBarIdle}{' '}
                  {formatDuration(activeHoverPoint.idleSeconds, false, language)} ·{' '}
                  {t.hoverBarKeys}{' '}
                  {activeHoverPoint.keystrokes.toLocaleString(locale)}
                </span>
              ) : (
                t.barChartHint
              )}
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs text-[#a3a3a3]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#28c244]" aria-hidden="true" />
              {t.legendActive}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#525252]" aria-hidden="true" />
              {t.legendIdle}
            </span>
          </div>
        </div>

        <div className="h-[220px] flex items-end gap-1.5 sm:gap-2.5 pt-4 border-b pd-divider pb-2">
          {series.map((pt, idx) => {
            const activePct = Math.round((pt.activeSeconds / maxBarTotal) * 100);
            const idlePct = Math.round((pt.idleSeconds / maxBarTotal) * 100);
            const isHovered = hoveredIdx === idx;
            const showLabel =
              range !== '30d' || idx % 5 === 0 || idx === series.length - 1;

            return (
              <div
                key={pt.key}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer min-w-0"
              >
                <div className="w-full max-w-[38px] h-full flex flex-col justify-end gap-[2px]">
                  {pt.idleSeconds > 0 && (
                    <div
                      style={{ height: `${Math.max(2, idlePct)}%` }}
                      className={[
                        'w-full rounded-t-[3px] transition-colors',
                        isHovered ? 'bg-[#737373]' : 'bg-[#454545]',
                      ].join(' ')}
                    />
                  )}
                  <div
                    style={{
                      height: `${pt.activeSeconds > 0 ? Math.max(4, activePct) : 2}%`,
                      backgroundColor:
                        pt.activeSeconds > 0 ? undefined : 'var(--pd-chart-empty, #2b2b2b)',
                    }}
                    className={[
                      'w-full rounded-t-[3px] transition-colors',
                      pt.activeSeconds > 0
                        ? isHovered
                          ? 'bg-[#7fe18b]'
                          : 'bg-[#28c244]'
                        : '',
                    ].join(' ')}
                  />
                </div>
                <span
                  className={[
                    'mt-2 text-[10px] font-mono tabular-nums truncate max-w-full',
                    showLabel ? 'text-[#8c8c8c]' : 'text-transparent select-none',
                  ].join(' ')}
                >
                  {pt.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Secondary 2-Column Analytics: 24-Hour Circadian + Weekday & Input Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* 24-Hour Circadian Profile */}
        <section className="rounded-xl pd-card border p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#f2f2f2]">
              {t.circadianTitle}
            </h3>
            <p className="mt-1 text-xs text-[#8c8c8c]">{t.circadianSub}</p>
          </div>

          <div className="mt-5">
            <div className="h-[150px] flex items-end gap-[4px]">
              {hourlyProfile.map((bucket) => {
                const pct =
                  bucket.averageMinutes > 0
                    ? Math.max(
                        6,
                        Math.round((bucket.averageMinutes / maxHourlyAvg) * 100)
                      )
                    : 3;
                const isPeak = summary.peakHour === bucket.hour;
                return (
                  <div
                    key={bucket.hour}
                    title={t.circadianTooltip(bucket.label, bucket.averageMinutes)}
                    className="flex-1 h-full flex items-end group"
                  >
                    <div
                      style={{
                        height: `${pct}%`,
                        backgroundColor:
                          isPeak || bucket.averageMinutes > 0
                            ? undefined
                            : 'var(--pd-chart-empty, #2c2c2c)',
                      }}
                      className={[
                        'w-full rounded-t-[2px] transition-colors',
                        isPeak
                          ? 'bg-[#7fe18b]'
                          : bucket.averageMinutes > 0
                            ? 'bg-[#17963a] group-hover:bg-[#28c244]'
                            : '',
                      ].join(' ')}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between mt-2 text-[11px] font-mono text-[#737373] tabular-nums">
              <span>00h</span>
              <span>06h</span>
              <span>12h</span>
              <span>18h</span>
              <span>23h</span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t pd-divider flex items-center justify-between text-xs text-[#8c8c8c]">
            <span>{t.circadianPeriods}</span>
            <span className="font-mono text-[#d4d4d4] tabular-nums">
              {t.peakLabel} {summary.peakHour !== null ? `${summary.peakHour}h` : '--'}
            </span>
          </div>
        </section>

        {/* Weekday Profile + Input Hardware Ratio */}
        <section className="rounded-xl pd-card border p-5 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-sm font-semibold text-[#f2f2f2]">
              {t.weekdayTitle}
            </h3>
            <p className="mt-1 text-xs text-[#8c8c8c]">{t.weekdaySub}</p>

            <div className="mt-4 space-y-2.5">
              {weekdayProfile.map((w) => {
                const widthPct =
                  w.averageMinutes > 0
                    ? Math.max(4, Math.round((w.averageMinutes / maxWeekdayAvg) * 100))
                    : 0;
                return (
                  <div key={w.label} className="flex items-center gap-3 text-xs">
                    <span className="w-8 font-mono text-[#a3a3a3] shrink-0">
                      {w.label}
                    </span>
                    <div
                      style={{ backgroundColor: 'var(--pd-chart-empty, #2b2b2b)' }}
                      className="flex-1 h-2.5 rounded-sm overflow-hidden"
                    >
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full bg-[#28c244] rounded-sm"
                      />
                    </div>
                    <span className="w-16 text-right font-mono text-[#d4d4d4] tabular-nums shrink-0">
                      {formatDuration(w.averageMinutes * 60, false, language)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t pd-divider">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-[#d4d4d4]">
                {t.inputRatioTitle}
              </span>
              <span className="font-mono text-[#8c8c8c] tabular-nums">
                {t.keyboardLabel} {keyboardShare}% · {t.mouseLabel} {mouseShare}%
              </span>
            </div>
            <div
              style={{ backgroundColor: 'var(--pd-chart-empty, #2b2b2b)' }}
              className="h-2.5 w-full rounded-sm overflow-hidden flex"
            >
              <div
                style={{ width: `${keyboardShare}%` }}
                className="h-full bg-[#28c244]"
              />
              <div
                style={{ width: `${mouseShare}%` }}
                className="h-full bg-[#17963a]"
              />
            </div>
            <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs text-[#8c8c8c] font-mono tabular-nums">
              <span>
                {t.keysStat} {summary.totalKeystrokes.toLocaleString(locale)}
              </span>
              <span>
                {t.clicksStat} {summary.totalMouseClicks.toLocaleString(locale)}
              </span>
              <span>
                {t.movesStat} {summary.totalMouseMoves.toLocaleString(locale)}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
});
