import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  FileText,
  Menu,
  Monitor,
  Pause,
  Play,
  Settings,
  X,
} from 'lucide-react';
import type {
  ActivityMap,
  AppSettings,
  DailyNoteSummary,
  HeatmapPeriod,
  NavSection,
} from './types/activity';
import {
  createEmptyDayActivity,
  DEFAULT_SETTINGS,
  extractDateFromNoteId,
  formatClockTimer,
  formatDuration,
  getTodayDateKey,
} from './utils/activityStats';
import { getIntlLocale, getTranslations } from './utils/i18n';
import {
  fetchBootstrap,
  saveSettings as persistSettings,
} from './services/localStore';
import { useActivityTracker } from './hooks/useActivityTracker';
import { ActivityHeatmap } from './components/ActivityHeatmap';
import { BrandLogo } from './components/BrandLogo';
import { DayInspectorPanel } from './components/DayInspectorPanel';
import { DailyNotePanel } from './components/DailyNotePanel';
import { AnalyticsView } from './components/AnalyticsView';
import { NotesArchiveView } from './components/NotesArchiveView';
import { SettingsDesktopView } from './components/SettingsDesktopView';
import { TrayPopover } from './components/TrayPopover';

export default function App() {
  const [todayKey] = useState<string>(() => getTodayDateKey());
  const [section, setSection] = useState<NavSection>('overview');
  const [activityMap, setActivityMap] = useState<ActivityMap>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [notes, setNotes] = useState<DailyNoteSummary[]>([]);
  const [dataDir, setDataDir] = useState('./data');
  const [notesDir, setNotesDir] = useState('./data/notes');
  const [runtimeMode, setRuntimeMode] = useState<
    'electron' | 'local-server' | 'browser-local'
  >('local-server');
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayDateKey()
  );
  const [selectedNoteId, setSelectedNoteId] = useState<string>(() =>
    getTodayDateKey()
  );
  const [heatmapPeriod, setHeatmapPeriod] =
    useState<HeatmapPeriod>('rolling-12m');
  const [loading, setLoading] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);

  const language = settings.language ?? 'vi';
  const t = getTranslations(language);
  const locale = getIntlLocale(language);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t.appTitle;
  }, [language, t.appTitle]);

  useEffect(() => {
    let active = true;
    fetchBootstrap()
      .then((data) => {
        if (!active) return;
        setActivityMap(data.activityMap);
        setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
        setNotes(data.notes);
        setDataDir(data.dataDir);
        setNotesDir(data.notesDir);
        setRuntimeMode(data.runtimeMode);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLocalTick = useCallback(
    (tick: {
      date: string;
      hour: number;
      activeDelta: number;
      idleDelta: number;
      keystrokesDelta: number;
      mouseClicksDelta: number;
      mouseMovesDelta: number;
    }) => {
      setActivityMap((prev) => {
        const current = prev[tick.date] ?? createEmptyDayActivity(tick.date);
        const nextHourly =
          Array.isArray(current.hourlyActive) &&
          current.hourlyActive.length === 24
            ? [...current.hourlyActive]
            : Array.from({ length: 24 }, () => 0);
        nextHourly[tick.hour] = Math.min(
          3600,
          nextHourly[tick.hour] + tick.activeDelta
        );

        return {
          ...prev,
          [tick.date]: {
            ...current,
            activeSeconds: current.activeSeconds + tick.activeDelta,
            idleSeconds: current.idleSeconds + tick.idleDelta,
            keystrokes: current.keystrokes + tick.keystrokesDelta,
            mouseClicks: current.mouseClicks + tick.mouseClicksDelta,
            mouseMoves: current.mouseMoves + tick.mouseMovesDelta,
            hourlyActive: nextHourly,
            lastUpdated: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  const tracker = useActivityTracker({
    settings,
    enabled: !loading,
    onLocalTick: handleLocalTick,
  });

  const handleUpdateSettings = useCallback(
    async (partial: Partial<AppSettings>) => {
      setSettings((prev) => ({ ...prev, ...partial }));
      const saved = await persistSettings(partial);
      setSettings({ ...DEFAULT_SETTINGS, ...saved });
    },
    []
  );

  const navItems = useMemo(
    () => [
      {
        id: 'overview' as NavSection,
        label: t.nav.overview,
        breadcrumb: t.nav.overviewBreadcrumb,
        icon: Activity,
      },
      {
        id: 'analytics' as NavSection,
        label: t.nav.analytics,
        breadcrumb: t.nav.analyticsBreadcrumb,
        icon: BarChart3,
      },
      {
        id: 'notes' as NavSection,
        label: t.nav.notes,
        breadcrumb: t.nav.notesBreadcrumb,
        icon: FileText,
      },
      {
        id: 'settings' as NavSection,
        label: t.nav.settings,
        breadcrumb: t.nav.settingsBreadcrumb,
        icon: Settings,
      },
    ],
    [t.nav]
  );

  const noteDates = useMemo(() => new Set(notes.map((n) => n.date)), [notes]);
  const todayActivity = activityMap[todayKey];
  const selectedDayActivity = activityMap[selectedDate];

  const todayGoalPercent = Math.min(
    100,
    Math.round(
      ((todayActivity?.activeSeconds ?? 0) /
        Math.max(60, settings.dailyGoalMinutes * 60)) *
        100
    )
  );

  const activeNavMeta =
    navItems.find((item) => item.id === section) ?? navItems[0];

  const trackerStateLabel =
    tracker.trackerState === 'active'
      ? t.sensor.active
      : tracker.trackerState === 'idle'
        ? t.sensor.idle
        : t.sensor.paused;

  const trackerStateTextClass =
    tracker.trackerState === 'active'
      ? 'text-[#28c244]'
      : tracker.trackerState === 'idle'
        ? 'text-[#d97706]'
        : 'text-[#8c8c8c]';

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand mark */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[#262626] shrink-0">
        <button
          type="button"
          onClick={() => {
            setSection('overview');
            setSelectedDate(todayKey);
            setSelectedNoteId(todayKey);
            setMobileNavOpen(false);
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none cursor-pointer"
        >
          <BrandLogo size="sm" />
          <span className="text-base font-bold tracking-tight text-[#f2f2f2] whitespace-nowrap">
            PulseDesk
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label={t.nav.closeMenuAria}
          className="lg:hidden p-1.5 rounded-lg text-[#a3a3a3] hover:text-[#f2f2f2] hover:bg-[#262626] cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label={t.nav.mainNavAria} className="flex-1 p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileNavOpen(false);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={[
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer',
                isActive
                  ? 'bg-[#262626] text-[#f2f2f2]'
                  : 'text-[#9a9a9a] hover:text-[#f2f2f2] hover:bg-[#202020]',
              ].join(' ')}
            >
              <Icon
                className={[
                  'w-4 h-4 shrink-0',
                  isActive ? 'text-[#28c244]' : 'text-[#737373]',
                ].join(' ')}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Live Local Activity Sensor Module */}
      <div className="p-3.5 border-t border-[#262626]">
        <div className="rounded-lg bg-[#202020] border border-[#2d2d2d] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#8c8c8c] whitespace-nowrap">
              {t.sensor.label}
            </span>
            <span
              className={`text-[11px] font-semibold whitespace-nowrap ${trackerStateTextClass}`}
            >
              {trackerStateLabel}
            </span>
          </div>

          <p
            data-testid="live-today-timer"
            className="mt-2 text-xl font-mono font-semibold text-[#f2f2f2] tabular-nums tracking-tight"
          >
            {formatClockTimer(todayActivity?.activeSeconds ?? 0)}
          </p>

          <p className="mt-1 text-[11px] text-[#737373] font-mono tabular-nums">
            {t.sensor.noInputPrefix} {tracker.secondsSinceInput}s /{' '}
            {settings.idleThresholdSeconds}s
          </p>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={tracker.togglePause}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#2a2a2a] text-[#e5e5e5] border border-[#383838] hover:bg-[#323232] transition-colors whitespace-nowrap cursor-pointer"
            >
              {tracker.isPaused ? (
                <>
                  <Play
                    className="w-3.5 h-3.5 text-[#28c244]"
                    aria-hidden="true"
                  />
                  {t.sensor.resume}
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.sensor.pause}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#171717] text-[#f2f2f2] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[224px] lg:shrink-0 bg-[#1a1a1a] border-r border-[#262626] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] bg-[#1a1a1a] border-r border-[#262626] h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 2 focused actions on right */}
        <header className="h-14 px-4 sm:px-6 border-b border-[#262626] bg-[#171717]/95 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label={t.nav.openMenuAria}
              className="lg:hidden p-2 -ml-1.5 rounded-lg text-[#a3a3a3] hover:text-[#f2f2f2] hover:bg-[#242424] cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#737373] hidden sm:inline whitespace-nowrap">
                PulseDesk
              </span>
              <span
                className="text-[#4a4a4a] hidden sm:inline"
                aria-hidden="true"
              >
                /
              </span>
              <h1 className="font-semibold text-[#f2f2f2] truncate">
                {activeNavMeta.breadcrumb}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTrayOpen((prev) => !prev)}
              aria-expanded={trayOpen}
              aria-label={t.header.trayButton}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium bg-[#222222] text-[#d4d4d4] border border-[#333333] hover:bg-[#2a2a2a] hover:text-[#f2f2f2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Monitor
                className="w-3.5 h-3.5 text-[#28c244]"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{t.header.trayButton}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayKey);
                setSelectedNoteId(todayKey);
                setSection('notes');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#28c244] text-[#07190b] hover:bg-[#32d450] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.header.todayNoteFull}</span>
              <span className="sm:hidden">{t.header.todayNoteShort}</span>
            </button>
          </div>
        </header>

        {/* System Tray Popover */}
        <TrayPopover
          open={trayOpen}
          onClose={() => setTrayOpen(false)}
          todayActivity={todayActivity}
          trackerState={tracker.trackerState}
          secondsSinceInput={tracker.secondsSinceInput}
          idleThresholdSeconds={settings.idleThresholdSeconds}
          language={language}
          onTogglePause={tracker.togglePause}
          onMarkAwayNow={tracker.markAwayNow}
          onOpenTodayNote={() => {
            setSelectedDate(todayKey);
            setSelectedNoteId(todayKey);
            setSection('notes');
          }}
        />

        {/* Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
          {loading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-[230px] rounded-xl bg-[#212121] border border-[#2f2f2f]" />
              <div className="h-[92px] rounded-xl bg-[#212121] border border-[#2f2f2f]" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-[320px] rounded-xl bg-[#212121] border border-[#2f2f2f]" />
                <div className="h-[320px] rounded-xl bg-[#212121] border border-[#2f2f2f]" />
              </div>
            </div>
          ) : section === 'overview' ? (
            <div className="space-y-6">
              {/* Primary Focal Anchor: Activity Heatmap matching attached screenshot */}
              <ActivityHeatmap
                activityMap={activityMap}
                todayKey={todayKey}
                selectedDate={selectedDate}
                dailyGoalMinutes={settings.dailyGoalMinutes}
                noteDates={noteDates}
                period={heatmapPeriod}
                language={language}
                onPeriodChange={setHeatmapPeriod}
                onSelectDate={(date) => {
                  setSelectedDate(date);
                  setSelectedNoteId(date);
                }}
              />

              {/* Compact 4-Column Live Today Summary Strip */}
              <section
                aria-label={t.summary.regionAria}
                className="grid grid-cols-2 lg:grid-cols-4 rounded-xl bg-[#212121] border border-[#2f2f2f] overflow-hidden"
              >
                <div className="p-4 sm:p-5 border-b border-r lg:border-b-0 border-[#2b2b2b]">
                  <p className="text-xs text-[#8c8c8c]">
                    {t.summary.activeToday}
                  </p>
                  <p className="mt-1.5 text-xl font-mono font-semibold text-[#28c244] tabular-nums">
                    {formatDuration(
                      todayActivity?.activeSeconds ?? 0,
                      true,
                      language
                    )}
                  </p>
                  <p className="mt-1 text-xs text-[#737373]">
                    {trackerStateLabel}
                  </p>
                </div>

                <div className="p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-[#2b2b2b]">
                  <p className="text-xs text-[#8c8c8c]">
                    {t.summary.idleToday}
                  </p>
                  <p className="mt-1.5 text-xl font-mono font-semibold text-[#f2f2f2] tabular-nums">
                    {formatDuration(
                      todayActivity?.idleSeconds ?? 0,
                      false,
                      language
                    )}
                  </p>
                  <p className="mt-1 text-xs text-[#737373] font-mono tabular-nums">
                    {t.summary.idleThresholdPrefix}{' '}
                    {settings.idleThresholdSeconds}s
                  </p>
                </div>

                <div className="p-4 sm:p-5 border-r border-[#2b2b2b]">
                  <p className="text-xs text-[#8c8c8c]">
                    {t.summary.realInteractions}
                  </p>
                  <p
                    data-testid="today-interactions-count"
                    className="mt-1.5 text-xl font-mono font-semibold text-[#f2f2f2] tabular-nums"
                  >
                    {(
                      (todayActivity?.keystrokes ?? 0) +
                      (todayActivity?.mouseClicks ?? 0) +
                      (todayActivity?.mouseMoves ?? 0)
                    ).toLocaleString(locale)}
                  </p>
                  <p className="mt-1 text-xs text-[#737373] font-mono tabular-nums">
                    {(todayActivity?.keystrokes ?? 0).toLocaleString(locale)}{' '}
                    {t.summary.keysUnit} ·{' '}
                    {(todayActivity?.mouseClicks ?? 0).toLocaleString(locale)}{' '}
                    {t.summary.clicksUnit}
                  </p>
                </div>

                <div className="p-4 sm:p-5">
                  <p className="text-xs text-[#8c8c8c]">
                    {t.summary.dailyGoalProgress}
                  </p>
                  <p className="mt-1.5 text-xl font-mono font-semibold text-[#f2f2f2] tabular-nums">
                    {todayGoalPercent}%
                  </p>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-[#2f2f2f] overflow-hidden">
                    <div
                      style={{ width: `${todayGoalPercent}%` }}
                      className="h-full bg-[#28c244] transition-all duration-300"
                    />
                  </div>
                </div>
              </section>

              {/* Selected Day Inspector + Daily .txt Note Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-5">
                  <DayInspectorPanel
                    dateKey={selectedDate}
                    day={selectedDayActivity}
                    dailyGoalMinutes={settings.dailyGoalMinutes}
                    isToday={selectedDate === todayKey}
                    language={language}
                  />
                </div>

                <div className="lg:col-span-7">
                  <DailyNotePanel
                    noteId={selectedDate}
                    notesDir={notesDir}
                    language={language}
                    onNotesUpdated={setNotes}
                    compact
                  />
                </div>
              </div>
            </div>
          ) : section === 'analytics' ? (
            <AnalyticsView
              activityMap={activityMap}
              todayKey={todayKey}
              language={language}
            />
          ) : section === 'notes' ? (
            <NotesArchiveView
              notes={notes}
              activityMap={activityMap}
              selectedNoteId={selectedNoteId}
              todayKey={todayKey}
              notesDir={notesDir}
              language={language}
              onSelectNoteId={(noteId) => {
                setSelectedNoteId(noteId);
                setSelectedDate(extractDateFromNoteId(noteId));
              }}
              onNotesUpdated={setNotes}
            />
          ) : (
            <SettingsDesktopView
              settings={settings}
              dataDir={dataDir}
              notesDir={notesDir}
              runtimeMode={runtimeMode}
              onUpdateSettings={handleUpdateSettings}
            />
          )}
        </main>
      </div>
    </div>
  );
}
