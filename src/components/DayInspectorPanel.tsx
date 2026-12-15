import { useMemo } from 'react';
import { Keyboard, MousePointerClick, Clock } from 'lucide-react';
import type { AppLanguage, DayActivity } from '../types/activity';
import { formatDisplayDate, formatDuration } from '../utils/activityStats';
import { getIntlLocale, getTranslations } from '../utils/i18n';

interface DayInspectorPanelProps {
  dateKey: string;
  day: DayActivity | undefined;
  dailyGoalMinutes: number;
  isToday: boolean;
  language: AppLanguage;
}

export function DayInspectorPanel({
  dateKey,
  day,
  dailyGoalMinutes,
  isToday,
  language,
}: DayInspectorPanelProps) {
  const t = getTranslations(language).inspector;
  const locale = getIntlLocale(language);

  const activeSeconds = day?.activeSeconds ?? 0;
  const idleSeconds = day?.idleSeconds ?? 0;
  const totalSeconds = activeSeconds + idleSeconds;
  const focusRatio =
    totalSeconds > 0 ? Math.round((activeSeconds / totalSeconds) * 100) : 0;
  const goalProgress = Math.min(
    100,
    Math.round((activeSeconds / Math.max(60, dailyGoalMinutes * 60)) * 100)
  );
  const goalHours = Math.round((dailyGoalMinutes / 60) * 10) / 10;

  const hourlyActive = useMemo(() => {
    if (day?.hourlyActive && day.hourlyActive.length === 24) {
      return day.hourlyActive;
    }
    return Array.from({ length: 24 }, () => 0);
  }, [day]);

  const maxHourSeconds = Math.max(600, ...hourlyActive);

  return (
    <div className="flex flex-col h-full rounded-xl pd-card border p-5">
      <div className="flex items-start justify-between gap-3 pb-3.5 border-b pd-divider">
        <div>
          <h3 className="text-sm font-semibold text-[#f2f2f2]">
            {t.titlePrefix} {formatDisplayDate(dateKey, language)}
          </h3>
          <p className="mt-1 text-xs text-[#8c8c8c]">
            {isToday ? t.liveTrackingPrefix : ''}
            {t.goalReached(goalProgress, goalHours)}
          </p>
        </div>

        <span className="text-xs font-mono text-[#28c244] tabular-nums shrink-0">
          {t.focusLabel} {focusRatio}%
        </span>
      </div>

      {/* Active vs Idle clean metric row */}
      <div className="grid grid-cols-3 gap-4 py-4 border-b pd-divider">
        <div>
          <p className="text-xs text-[#8c8c8c]">{t.realActive}</p>
          <p className="mt-1 text-lg font-semibold font-mono text-[#28c244] tabular-nums">
            {formatDuration(activeSeconds, false, language)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#8c8c8c]">{t.idleScreenOn}</p>
          <p className="mt-1 text-lg font-semibold font-mono text-[#d4d4d4] tabular-nums">
            {formatDuration(idleSeconds, false, language)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#8c8c8c]">{t.totalDuration}</p>
          <p className="mt-1 text-lg font-semibold font-mono text-[#f2f2f2] tabular-nums">
            {formatDuration(totalSeconds, false, language)}
          </p>
        </div>
      </div>

      {/* 24-hour distribution mini bar chart */}
      <div className="py-4 flex-1 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#d4d4d4]">
            <Clock className="w-3.5 h-3.5 text-[#8c8c8c]" aria-hidden="true" />
            <span>{t.hourlyTitle}</span>
          </div>
          <span className="text-[11px] text-[#737373] font-mono tabular-nums">
            00h – 23h
          </span>
        </div>

        {activeSeconds === 0 ? (
          <div className="flex-1 min-h-[112px] flex items-center justify-center rounded-lg pd-well-alt border px-4 text-center">
            <p className="text-xs text-[#737373]">{t.noData}</p>
          </div>
        ) : (
          <div className="rounded-lg pd-well-alt border px-3 pt-4 pb-2.5">
            <div className="flex items-end gap-[3px] h-[96px]">
              {hourlyActive.map((sec, hour) => {
                const heightPct =
                  sec > 0 ? Math.max(8, Math.round((sec / maxHourSeconds) * 100)) : 3;
                const mins = Math.round(sec / 60);
                const hourStr = String(hour).padStart(2, '0');
                return (
                  <div
                    key={hour}
                    title={t.hourTooltip(hourStr, mins)}
                    className="flex-1 h-full flex items-end group"
                  >
                    <div
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor:
                          sec > 0 ? undefined : 'var(--pd-chart-empty, #2b2b2b)',
                      }}
                      className={[
                        'w-full rounded-t-[2px] transition-colors duration-150',
                        sec > 0
                          ? 'bg-[#28c244] group-hover:bg-[#7fe18b]'
                          : '',
                      ].join(' ')}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between mt-2 text-[10px] font-mono text-[#737373] tabular-nums">
              <span>00h</span>
              <span>06h</span>
              <span>12h</span>
              <span>18h</span>
              <span>23h</span>
            </div>
          </div>
        )}
      </div>

      {/* Real hardware interaction counts */}
      <div className="pt-3.5 border-t pd-divider grid grid-cols-2 gap-4 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[#a3a3a3]">
            <Keyboard className="w-3.5 h-3.5 text-[#737373]" aria-hidden="true" />
            {t.keystrokes}
          </span>
          <span className="font-mono font-medium text-[#f2f2f2] tabular-nums">
            {(day?.keystrokes ?? 0).toLocaleString(locale)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[#a3a3a3]">
            <MousePointerClick className="w-3.5 h-3.5 text-[#737373]" aria-hidden="true" />
            {t.clicksAndMoves}
          </span>
          <span className="font-mono font-medium text-[#f2f2f2] tabular-nums">
            {((day?.mouseClicks ?? 0) + (day?.mouseMoves ?? 0)).toLocaleString(locale)}
          </span>
        </div>
      </div>
    </div>
  );
}
