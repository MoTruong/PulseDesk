import { Coffee, FileText, Pause, Play, X } from 'lucide-react';
import type {
  AppLanguage,
  DayActivity,
  TrackerState,
} from '../types/activity';
import { formatClockTimer, formatDuration } from '../utils/activityStats';
import { getTranslations } from '../utils/i18n';
import { BrandLogo } from './BrandLogo';

interface TrayPopoverProps {
  open: boolean;
  onClose: () => void;
  todayActivity: DayActivity | undefined;
  trackerState: TrackerState;
  secondsSinceInput: number;
  idleThresholdSeconds: number;
  language: AppLanguage;
  onTogglePause: () => void;
  onMarkAwayNow: () => void;
  onOpenTodayNote: () => void;
}

export function TrayPopover({
  open,
  onClose,
  todayActivity,
  trackerState,
  secondsSinceInput,
  idleThresholdSeconds,
  language,
  onTogglePause,
  onMarkAwayNow,
  onOpenTodayNote,
}: TrayPopoverProps) {
  if (!open) return null;

  const t = getTranslations(language).tray;

  const stateLabel =
    trackerState === 'active'
      ? t.stateActive
      : trackerState === 'idle'
        ? t.stateIdle
        : t.statePaused;

  const stateColor =
    trackerState === 'active'
      ? 'text-[#28c244]'
      : trackerState === 'idle'
        ? 'text-[#d97706]'
        : 'text-[#a3a3a3]';

  return (
    <div
      role="dialog"
      aria-label={t.dialogAria}
      className="fixed top-14 right-4 sm:right-6 z-50 w-[328px] rounded-xl bg-[#212121] border border-[#363636] shadow-2xl p-4"
    >
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#2c2c2c]">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size="sm" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#f2f2f2] truncate">
              {t.title}
            </p>
            <p className={`text-xs mt-0.5 font-medium truncate ${stateColor}`}>
              {stateLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.closeAria}
          className="p-1.5 rounded-lg text-[#8c8c8c] hover:text-[#f2f2f2] hover:bg-[#2c2c2c] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="py-4 text-center border-b border-[#2c2c2c]">
        <p className="text-xs text-[#8c8c8c]">{t.activeToday}</p>
        <p className="mt-1 text-3xl font-mono font-semibold text-[#f2f2f2] tabular-nums tracking-tight">
          {formatClockTimer(todayActivity?.activeSeconds ?? 0)}
        </p>
        <p className="mt-1.5 text-xs text-[#8c8c8c] font-mono tabular-nums whitespace-nowrap">
          {t.idleLabel} {formatDuration(todayActivity?.idleSeconds ?? 0, false, language)} ·{' '}
          {t.waitLabel} {secondsSinceInput}s / {idleThresholdSeconds}s
        </p>
      </div>

      <div className="pt-3.5 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#2a2a2a] text-[#f2f2f2] border border-[#3a3a3a] hover:bg-[#333333] transition-colors whitespace-nowrap cursor-pointer"
          >
            {trackerState === 'paused' ? (
              <>
                <Play className="w-3.5 h-3.5 text-[#28c244]" aria-hidden="true" />
                {t.resume}
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                {t.pause}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onMarkAwayNow}
            disabled={trackerState === 'paused'}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#2a2a2a] text-[#d4d4d4] border border-[#3a3a3a] hover:bg-[#333333] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Coffee className="w-3.5 h-3.5 text-[#d97706]" aria-hidden="true" />
            {t.awayNow}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenTodayNote();
            onClose();
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#28c244] text-[#07190b] hover:bg-[#32d450] transition-colors cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
          {t.openTodayNote}
        </button>
      </div>
    </div>
  );
}
