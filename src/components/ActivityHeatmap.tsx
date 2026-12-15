import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type {
  ActivityMap,
  AppLanguage,
  HeatmapCell,
  HeatmapPeriod,
} from '../types/activity';
import {
  buildMonthlyHeatmapBlocks,
  calculateStreakStats,
  computeHeatmapMetrics,
  formatDisplayDate,
  formatDuration,
  formatTooltipDate,
} from '../utils/activityStats';
import { getTranslations } from '../utils/i18n';

interface ActivityHeatmapProps {
  activityMap: ActivityMap;
  todayKey: string;
  selectedDate: string;
  dailyGoalMinutes: number;
  noteDates: Set<string>;
  period: HeatmapPeriod;
  language: AppLanguage;
  onPeriodChange: (period: HeatmapPeriod) => void;
  onSelectDate: (dateKey: string) => void;
}

interface HoveredTooltipState {
  cell: HeatmapCell;
  anchorX: number;
  anchorY: number;
}

const LEVEL_COLORS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'var(--pd-heatmap-level-0, #333333)',
  1: '#0e5a26',
  2: '#17963a',
  3: '#28c244',
  4: '#7fe18b',
};

export const ActivityHeatmap = memo(function ActivityHeatmap({
  activityMap,
  todayKey,
  selectedDate,
  dailyGoalMinutes,
  noteDates,
  period,
  language,
  onPeriodChange,
  onSelectDate,
}: ActivityHeatmapProps) {
  const [hoveredInfo, setHoveredInfo] = useState<HoveredTooltipState | null>(null);
  const [tooltipCoords, setTooltipCoords] = useState<{
    left: number;
    top: number;
    arrowOffset: number;
  } | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(1110);

  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const t = getTranslations(language).heatmap;

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleCellActivate = useCallback(
    (cell: HeatmapCell, targetEl: HTMLElement) => {
      if (!cell.date || cell.isFuture || !sectionRef.current) return;
      const sectionRect = sectionRef.current.getBoundingClientRect();
      const cellRect = targetEl.getBoundingClientRect();
      setHoveredInfo({
        cell,
        anchorX: cellRect.left - sectionRect.left + cellRect.width / 2,
        anchorY: cellRect.top - sectionRect.top,
      });
    },
    []
  );

  const clearHover = useCallback(() => {
    setHoveredInfo(null);
    setTooltipCoords(null);
  }, []);

  // Clamp tooltip horizontally inside the heatmap card while keeping the arrow pointing directly at the cell
  useLayoutEffect(() => {
    if (!hoveredInfo || !sectionRef.current || !tooltipRef.current) return;
    const sectionWidth = sectionRef.current.clientWidth;
    const tooltipWidth = tooltipRef.current.offsetWidth;
    const margin = 12;
    const halfWidth = tooltipWidth / 2;

    const clampedCenter = Math.max(
      margin + halfWidth,
      Math.min(sectionWidth - margin - halfWidth, hoveredInfo.anchorX)
    );
    const maxArrowShift = Math.max(0, halfWidth - 14);
    const arrowOffset = Math.max(
      -maxArrowShift,
      Math.min(maxArrowShift, hoveredInfo.anchorX - clampedCenter)
    );

    setTooltipCoords({
      left: clampedCenter,
      top: hoveredInfo.anchorY - 10,
      arrowOffset,
    });
  }, [hoveredInfo, language]);

  const currentYear = Number(todayKey.slice(0, 4));
  const periodOptions: Array<{ value: HeatmapPeriod; label: string }> = useMemo(
    () => [
      { value: 'rolling-12m', label: t.rolling12m },
      { value: String(currentYear), label: `${t.yearPrefix} ${currentYear}` },
      { value: String(currentYear - 1), label: `${t.yearPrefix} ${currentYear - 1}` },
    ],
    [currentYear, t.rolling12m, t.yearPrefix]
  );

  const blocks = useMemo(
    () =>
      buildMonthlyHeatmapBlocks(
        period,
        todayKey,
        activityMap,
        dailyGoalMinutes,
        noteDates,
        language
      ),
    [period, todayKey, activityMap, dailyGoalMinutes, noteDates, language]
  );

  const totalColumns = useMemo(
    () => blocks.reduce((sum, block) => sum + block.columns.length, 0),
    [blocks]
  );

  const metrics = useMemo(
    () => computeHeatmapMetrics(containerWidth, totalColumns, blocks.length),
    [containerWidth, totalColumns, blocks.length]
  );

  const streakStats = useMemo(
    () => calculateStreakStats(activityMap, todayKey, period),
    [activityMap, todayKey, period]
  );

  const periodTotalSeconds = useMemo(() => {
    let total = 0;
    for (const block of blocks) {
      for (const col of block.columns) {
        for (const cell of col) {
          if (cell.date && !cell.isFuture) {
            total += cell.activeSeconds;
          }
        }
      }
    }
    return total;
  }, [blocks]);

  const hoveredCell = hoveredInfo?.cell ?? null;

  return (
    <section
      ref={sectionRef}
      aria-label={t.sectionAria}
      className="relative"
    >
      {/* Floating dark tooltip bubble rendered as a sibling of .pd-card so its backdrop-filter blurs the heatmap & wallpaper */}
      {hoveredCell && hoveredCell.date && (
        <div
          ref={tooltipRef}
          role="tooltip"
          data-testid="heatmap-floating-tooltip"
          style={{
            left: `${tooltipCoords ? tooltipCoords.left : hoveredInfo!.anchorX}px`,
            top: `${tooltipCoords ? tooltipCoords.top : hoveredInfo!.anchorY - 10}px`,
            opacity: tooltipCoords ? 1 : 0,
          }}
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-lg pd-popover border px-3.5 py-2 text-xs text-[#f2f2f2] whitespace-nowrap shadow-[0_10px_28px_rgba(0,0,0,0.55)] transition-[left,top,opacity] duration-120 ease-out"
        >
          <span className="inline-flex items-center gap-1.5">
            {hoveredCell.activeSeconds >= 60 ? (
              <>
                <span className="font-semibold text-[#f2f2f2] tabular-nums">
                  {formatDuration(hoveredCell.activeSeconds, false, language)}
                </span>
                <span className="text-[#d4d4d4]">{t.tooltipActiveVerb}</span>
              </>
            ) : (
              <span className="text-[#d4d4d4]">{t.tooltipNoActivity}</span>
            )}
            <span className="text-[#a3a3a3]">{t.tooltipOnPrep}</span>
            <span className="font-medium text-[#f2f2f2]">
              {formatTooltipDate(hoveredCell.date, language)}
            </span>
            {hoveredCell.hasNote && (
              <>
                <span className="text-[#666666]" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono text-[11px] text-[#7fe18b]">.txt</span>
              </>
            )}
          </span>
          {/* Downward caret pointing directly to hovered cell center (clipped to avoid double-alpha overlap inside tooltip) */}
          <span
            aria-hidden="true"
            style={{
              left: `calc(50% + ${tooltipCoords ? tooltipCoords.arrowOffset : 0}px)`,
              backgroundColor: 'var(--pd-popover-bg, #2e2e2e)',
              borderColor: 'var(--pd-border-control, #4a4a4a)',
              clipPath: 'polygon(100% 0, 100% 100%, 0 100%)',
            }}
            className="absolute -bottom-[5px] -translate-x-1/2 w-2.5 h-2.5 rotate-45 border-r border-b"
          />
        </div>
      )}

      <div className="rounded-xl pd-card border p-5 sm:p-7">
        {/* Top summary row matching reference screenshot layout */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-baseline gap-x-7 gap-y-1.5 text-[15px]">
          <p className="text-[#a3a3a3]">
            {t.totalActiveDays}{' '}
            <span className="font-medium text-[#f2f2f2] tabular-nums">
              {streakStats.totalActiveDays}
            </span>
          </p>
          <p className="text-[#a3a3a3]">
            {t.maxStreak}{' '}
            <span className="font-medium text-[#f2f2f2] tabular-nums">
              {streakStats.maxStreak}
            </span>
          </p>
          <p className="text-[#a3a3a3]">
            {t.currentStreak}{' '}
            <span className="font-medium text-[#28c244] tabular-nums">
              {streakStats.currentStreak}
            </span>
          </p>
          <p className="text-[#737373] hidden lg:inline text-sm">
            {t.totalTime}{' '}
            <span className="font-medium text-[#d4d4d4] tabular-nums">
              {formatDuration(periodTotalSeconds, false, language)}
            </span>
          </p>
        </div>

        <div className="relative shrink-0">
          <label htmlFor="heatmap-period-select" className="sr-only">
            {t.periodSelectAria}
          </label>
          <select
            id="heatmap-period-select"
            value={period}
            onChange={(e) => {
              clearHover();
              onPeriodChange(e.target.value);
            }}
            className="appearance-none rounded-lg pd-control border pl-3.5 pr-9 py-2 text-xs font-medium text-[#e5e5e5] hover:border-[#4d4d4d] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#28c244] transition-colors cursor-pointer"
          >
            {periodOptions.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#212121] text-[#f2f2f2]">
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="w-3.5 h-3.5 text-[#a3a3a3] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Segmented monthly blocks — dynamically scaled for bigger, edge-to-edge clarity */}
      <div
        ref={scrollContainerRef}
        onScroll={clearHover}
        onMouseLeave={clearHover}
        className="overflow-x-auto pb-2 px-[2px]"
      >
        <div
          style={{ gap: `${metrics.monthGap}px` }}
          className="inline-flex items-start min-w-full justify-between"
          data-testid="activity-heatmap-grid"
        >
          {blocks.map((block) => (
            <div key={block.key} className="flex flex-col items-center shrink-0">
              <div style={{ gap: `${metrics.cellGap}px` }} className="flex">
                {block.columns.map((col, colIdx) => (
                  <div
                    key={`${block.key}-c${colIdx}`}
                    style={{ gap: `${metrics.cellGap}px` }}
                    className="flex flex-col"
                  >
                    {col.map((cell, rowIdx) => {
                      if (!cell.date) {
                        return (
                          <div
                            key={`${block.key}-e-${colIdx}-${rowIdx}`}
                            style={{
                              width: `${metrics.cellSize}px`,
                              height: `${metrics.cellSize}px`,
                            }}
                            aria-hidden="true"
                          />
                        );
                      }

                      const isSelected = cell.date === selectedDate;
                      const isHovered = hoveredCell?.date === cell.date;
                      const bgColor = LEVEL_COLORS[cell.level];

                      return (
                        <button
                          key={cell.date}
                          type="button"
                          disabled={cell.isFuture}
                          onClick={() => onSelectDate(cell.date!)}
                          onMouseEnter={(e) => handleCellActivate(cell, e.currentTarget)}
                          onFocus={(e) => handleCellActivate(cell, e.currentTarget)}
                          onBlur={clearHover}
                          aria-label={`${formatDisplayDate(cell.date, language)} — ${t.cellAriaActive} ${formatDuration(cell.activeSeconds, false, language)}${cell.hasNote ? ` — ${t.cellAriaHasNote}` : ''}`}
                          aria-pressed={isSelected}
                          style={{
                            width: `${metrics.cellSize}px`,
                            height: `${metrics.cellSize}px`,
                            backgroundColor: bgColor,
                          }}
                          className={[
                            'relative rounded-[3px] transition-[transform,filter,box-shadow] duration-150 focus:outline-none',
                            cell.isFuture
                              ? 'opacity-30 cursor-default'
                              : 'cursor-pointer hover:brightness-125 hover:scale-115 hover:z-10',
                            isHovered && !isSelected
                              ? 'ring-1 ring-[#f2f2f2]/75 z-10'
                              : '',
                            isSelected
                              ? 'ring-2 ring-[#f2f2f2] ring-offset-1 ring-offset-[var(--pd-heatmap-ring-offset,#212121)] z-10'
                              : '',
                            cell.isToday && !isSelected && !isHovered
                              ? 'ring-1 ring-[#7fe18b]/80'
                              : '',
                          ].join(' ')}
                        >
                          {cell.hasNote && !cell.isFuture && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-[1px] -right-[1px] w-[3.5px] h-[3.5px] rounded-full bg-[#f2f2f2]/90"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
              <span className="mt-3 text-xs font-medium text-[#9a9a9a] select-none">
                {block.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Static footer hint & intensity legend (hover details live exclusively in the floating tooltip) */}
      <div className="mt-4 pt-3.5 border-t pd-divider flex flex-wrap items-center justify-between gap-3 text-xs">
        <p className="text-[#8c8c8c]">
          {t.hoverHintPrefix}{' '}
          <span className="font-mono text-[#c4c4c4]">.txt</span>{' '}
          {t.hoverHintSuffix}
        </p>

        <div className="flex items-center gap-4 text-[#8c8c8c] shrink-0">
          <div className="flex items-center gap-1.5">
            <span>{t.less}</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                aria-hidden="true"
                style={{ backgroundColor: LEVEL_COLORS[lvl] }}
                className="w-[12px] h-[12px] rounded-[2.5px] inline-block"
              />
            ))}
            <span>{t.more}</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-[#f2f2f2]/90 inline-block"
            />
            <span>{t.hasNoteLegend}</span>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
});
