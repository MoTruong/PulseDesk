import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  FileText,
  Menu,
  Palette,
  Pause,
  Play,
  Settings,
  X,
} from 'lucide-react';
import type {
  ActivityMap,
  AppSettings,
  DailyNoteSummary,
  DayActivity,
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
  deleteCustomWallpaper,
  fetchBootstrap,
  fetchWallpaperUrl,
  saveSettings as persistSettings,
  uploadCustomWallpaper,
} from './services/localStore';
import {
  computeThemeCssVars,
  getWallpaperPreset,
  isGlassActive,
} from './utils/appearance';
import { useActivityTracker } from './hooks/useActivityTracker';
import { ActivityHeatmap } from './components/ActivityHeatmap';
import { AppearanceControls } from './components/AppearanceControls';
import { BrandLogo } from './components/BrandLogo';
import { DayInspectorPanel } from './components/DayInspectorPanel';
import { DailyNotePanel } from './components/DailyNotePanel';
import { AnalyticsView } from './components/AnalyticsView';
import { NotesArchiveView } from './components/NotesArchiveView';
import { SettingsDesktopView } from './components/SettingsDesktopView';

export default function App() {
  const [todayKey, setTodayKey] = useState<string>(() => getTodayDateKey());
  const todayKeyRef = useRef(todayKey);
  const [section, setSection] = useState<NavSection>('overview');
  const [activityMap, setActivityMap] = useState<ActivityMap>({});
  const [liveToday, setLiveToday] = useState<DayActivity | null>(null);
  const liveTodayRef = useRef<DayActivity | null>(null);
  const ticksSinceMapSyncRef = useRef(0);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [notes, setNotes] = useState<DailyNoteSummary[]>([]);
  const [dataDir, setDataDir] = useState('./data');
  const [notesDir, setNotesDir] = useState('./data/notes');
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
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(null);
  const customWallpaperUrlRef = useRef<string | null>(null);
  const appearancePopoverRef = useRef<HTMLDivElement | null>(null);
  const appearanceTriggerRef = useRef<HTMLButtonElement | null>(null);

  const language = settings.language ?? 'vi';
  const t = getTranslations(language);
  const locale = getIntlLocale(language);

  const replaceWallpaperObjectUrl = useCallback((nextUrl: string | null) => {
    const prev = customWallpaperUrlRef.current;
    if (prev && prev !== nextUrl) {
      URL.revokeObjectURL(prev);
    }
    customWallpaperUrlRef.current = nextUrl;
    setCustomWallpaperUrl(nextUrl);
  }, []);

  useEffect(() => {
    return () => {
      if (customWallpaperUrlRef.current) {
        URL.revokeObjectURL(customWallpaperUrlRef.current);
        customWallpaperUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t.appTitle;
  }, [language, t.appTitle]);

  useEffect(() => {
    let active = true;
    fetchBootstrap()
      .then(async (data) => {
        if (!active) return;
        const initialToday =
          data.activityMap[todayKeyRef.current] ??
          createEmptyDayActivity(todayKeyRef.current);
        liveTodayRef.current = initialToday;
        ticksSinceMapSyncRef.current = 0;
        setLiveToday(initialToday);
        setActivityMap(data.activityMap);
        setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
        setNotes(data.notes);
        setDataDir(data.dataDir);
        setNotesDir(data.notesDir);

        const wallUrl = await fetchWallpaperUrl();
        if (!active) {
          if (wallUrl) URL.revokeObjectURL(wallUrl);
          return;
        }
        replaceWallpaperObjectUrl(wallUrl);
      })
      .catch((err) => {
        console.error('Failed to bootstrap PulseDesk:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [replaceWallpaperObjectUrl]);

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
      const didRollOver = tick.date !== todayKeyRef.current;
      let rolledOutDay: DayActivity | null = null;
      if (didRollOver) {
        const prevTodayKey = todayKeyRef.current;
        rolledOutDay = liveTodayRef.current;
        todayKeyRef.current = tick.date;
        setTodayKey(tick.date);
        setSelectedDate((prev) => (prev === prevTodayKey ? tick.date : prev));
        setSelectedNoteId((prev) => (prev === prevTodayKey ? tick.date : prev));
        liveTodayRef.current = createEmptyDayActivity(tick.date);
      }

      const prevToday =
        liveTodayRef.current ?? createEmptyDayActivity(tick.date);
      const nextHourly =
        Array.isArray(prevToday.hourlyActive) &&
        prevToday.hourlyActive.length === 24
          ? [...prevToday.hourlyActive]
          : Array.from({ length: 24 }, () => 0);
      nextHourly[tick.hour] = Math.min(
        3600,
        nextHourly[tick.hour] + tick.activeDelta
      );

      const nextToday: DayActivity = {
        ...prevToday,
        activeSeconds: prevToday.activeSeconds + tick.activeDelta,
        idleSeconds: prevToday.idleSeconds + tick.idleDelta,
        keystrokes: prevToday.keystrokes + tick.keystrokesDelta,
        mouseClicks: prevToday.mouseClicks + tick.mouseClicksDelta,
        mouseMoves: prevToday.mouseMoves + tick.mouseMovesDelta,
        hourlyActive: nextHourly,
        lastUpdated: new Date().toISOString(),
      };

      liveTodayRef.current = nextToday;
      setLiveToday(nextToday);

      ticksSinceMapSyncRef.current += 1;
      const crossedActiveMinute =
        Math.floor(nextToday.activeSeconds / 60) !==
        Math.floor(prevToday.activeSeconds / 60);
      const crossedIdleMinute =
        Math.floor(nextToday.idleSeconds / 60) !==
        Math.floor(prevToday.idleSeconds / 60);

      if (
        didRollOver ||
        crossedActiveMinute ||
        crossedIdleMinute ||
        ticksSinceMapSyncRef.current >= 30
      ) {
        ticksSinceMapSyncRef.current = 0;
        setActivityMap((prev) => ({
          ...prev,
          ...(rolledOutDay ? { [rolledOutDay.date]: rolledOutDay } : {}),
          [tick.date]: nextToday,
        }));
      }
    },
    []
  );

  const tracker = useActivityTracker({
    settings,
    enabled: !loading,
    onLocalTick: handleLocalTick,
  });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const handlePreviewSettings = useCallback((partial: Partial<AppSettings>) => {
    const next = { ...settingsRef.current, ...partial };
    settingsRef.current = next;
    setSettings(next);
  }, []);

  const handleUpdateSettings = useCallback(
    async (partial: Partial<AppSettings>) => {
      const previous = settingsRef.current;
      const optimistic = { ...previous, ...partial };
      settingsRef.current = optimistic;
      setSettings(optimistic);
      try {
        const saved = await persistSettings(partial);
        const next = { ...DEFAULT_SETTINGS, ...saved };
        settingsRef.current = next;
        setSettings(next);
      } catch (err) {
        console.error('Failed to persist settings:', err);
        settingsRef.current = previous;
        setSettings(previous);
      }
    },
    []
  );

  const handleUploadWallpaper = useCallback(
    async (file: File) => {
      const nextUrl = await uploadCustomWallpaper(file);
      replaceWallpaperObjectUrl(nextUrl);
      await handleUpdateSettings({ backgroundMode: 'custom' });
    },
    [handleUpdateSettings, replaceWallpaperObjectUrl]
  );

  const handleRemoveWallpaper = useCallback(async () => {
    await deleteCustomWallpaper();
    replaceWallpaperObjectUrl(null);
    if (settingsRef.current.backgroundMode === 'custom') {
      await handleUpdateSettings({ backgroundMode: 'none' });
    }
  }, [handleUpdateSettings, replaceWallpaperObjectUrl]);

  useEffect(() => {
    if (!appearanceOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        appearancePopoverRef.current?.contains(target) ||
        appearanceTriggerRef.current?.contains(target)
      ) {
        return;
      }
      setAppearanceOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAppearanceOpen(false);
        appearanceTriggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [appearanceOpen]);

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
  const resolveNoteIdForDate = useCallback(
    (date: string) => {
      if (notes.some((n) => n.id === date)) return date;
      return notes.find((n) => n.date === date)?.id ?? date;
    },
    [notes]
  );
  const handleSelectDate = useCallback(
    (date: string) => {
      setSelectedDate(date);
      setSelectedNoteId(resolveNoteIdForDate(date));
    },
    [resolveNoteIdForDate]
  );
  const todayActivity =
    liveToday && liveToday.date === todayKey ? liveToday : activityMap[todayKey];
  const selectedDayActivity =
    selectedDate === todayKey ? todayActivity : activityMap[selectedDate];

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

  const glassActive = isGlassActive(settings, customWallpaperUrl);
  const themeCssVars = useMemo(
    () => computeThemeCssVars(settings, glassActive),
    [settings, glassActive]
  );
  const activePreset = useMemo(
    () => getWallpaperPreset(settings.backgroundPreset),
    [settings.backgroundPreset]
  );

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand mark */}
      <div className="h-14 px-4 flex items-center justify-between border-b pd-divider shrink-0">
        <button
          type="button"
          onClick={() => {
            setSection('overview');
            setSelectedDate(todayKey);
            setSelectedNoteId(resolveNoteIdForDate(todayKey));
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
          className="lg:hidden p-1.5 rounded-lg text-[#a3a3a3] hover:text-[#f2f2f2] hover:bg-white/10 cursor-pointer"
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
              data-active={isActive ? 'true' : 'false'}
              className="pd-nav-btn w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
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
      <div className="p-3.5 border-t pd-divider">
        <div className="rounded-lg pd-well border p-3.5">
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
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium pd-control text-[#e5e5e5] border transition-colors whitespace-nowrap cursor-pointer"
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
    <div
      data-glass={glassActive ? 'true' : 'false'}
      style={themeCssVars}
      className={[
        'relative isolate min-h-screen text-[#f2f2f2] flex',
        glassActive ? '' : 'bg-[#171717]',
      ].join(' ')}
    >
      {/* Full-viewport Wallpaper & Adjustable Scrim */}
      {glassActive && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 -z-20 pointer-events-none overflow-hidden"
          >
            {settings.backgroundMode === 'custom' && customWallpaperUrl ? (
              <img
                src={customWallpaperUrl}
                alt=""
                className="w-full h-full object-cover select-none"
              />
            ) : (
              <div
                style={{ background: activePreset.background }}
                className="w-full h-full"
              />
            )}
          </div>
          <div
            aria-hidden="true"
            style={{
              backgroundColor: `rgba(10, 11, 14, ${(settings.backgroundDim / 100).toFixed(2)})`,
            }}
            className="fixed inset-0 -z-10 pointer-events-none transition-colors duration-150"
          />
        </>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[224px] lg:shrink-0 pd-chrome-sidebar border-r sticky top-0 h-screen">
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
          <aside className="relative z-10 w-[264px] max-w-[82vw] pd-chrome-sidebar border-r h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, focused actions on right.
            Popover sits outside <header> so .pd-chrome-topbar's backdrop-filter does not block .pd-popover's blur. */}
        <div className="sticky top-0 z-30">
          <header className="h-14 px-4 sm:px-6 border-b pd-chrome-topbar flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label={t.nav.openMenuAria}
                className="lg:hidden p-2 -ml-1.5 rounded-lg text-[#a3a3a3] hover:text-[#f2f2f2] hover:bg-white/10 cursor-pointer"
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
                ref={appearanceTriggerRef}
                type="button"
                onClick={() => setAppearanceOpen((prev) => !prev)}
                aria-expanded={appearanceOpen}
                aria-label={t.header.appearanceAria}
                className={[
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  appearanceOpen || glassActive
                    ? 'pd-control text-[#f2f2f2] border-[#28c244]/50'
                    : 'pd-control text-[#d4d4d4] hover:text-[#f2f2f2]',
                ].join(' ')}
              >
                <Palette
                  className={`w-3.5 h-3.5 ${glassActive ? 'text-[#28c244]' : 'text-[#a3a3a3]'}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{t.header.appearanceBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedDate(todayKey);
                  setSelectedNoteId(resolveNoteIdForDate(todayKey));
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

          {appearanceOpen && (
            <div
              ref={appearancePopoverRef}
              role="dialog"
              aria-label={t.appearance.popoverTitle}
              className="pd-popover absolute right-4 sm:right-6 top-[calc(100%+8px)] z-50 w-[340px] sm:w-[390px] max-w-[calc(100vw-2rem)] rounded-xl border p-4 shadow-[0_20px_50px_rgba(0,0,0,0.6)]"
            >
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b pd-divider">
                <div className="flex items-center gap-2 min-w-0">
                  <Palette className="w-4 h-4 text-[#28c244] shrink-0" aria-hidden="true" />
                  <h2 className="text-xs font-semibold text-[#f2f2f2] truncate">
                    {t.appearance.popoverTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setAppearanceOpen(false)}
                  aria-label={t.appearance.closePopoverAria}
                  className="p-1 rounded-md text-[#a3a3a3] hover:text-[#f2f2f2] hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <AppearanceControls
                settings={settings}
                customWallpaperUrl={customWallpaperUrl}
                language={language}
                compact
                onPreviewSettings={handlePreviewSettings}
                onCommitSettings={handleUpdateSettings}
                onUploadWallpaper={handleUploadWallpaper}
                onRemoveWallpaper={handleRemoveWallpaper}
              />
            </div>
          )}
        </div>

        {/* Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
          {loading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-[230px] rounded-xl pd-card border" />
              <div className="h-[92px] rounded-xl pd-card border" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-[320px] rounded-xl pd-card border" />
                <div className="h-[320px] rounded-xl pd-card border" />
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
                onSelectDate={handleSelectDate}
              />

              {/* Compact 4-Column Live Today Summary Strip */}
              <section
                aria-label={t.summary.regionAria}
                className="grid grid-cols-2 lg:grid-cols-4 rounded-xl pd-card border overflow-hidden"
              >
                <div className="p-4 sm:p-5 border-b border-r lg:border-b-0 pd-divider">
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

                <div className="p-4 sm:p-5 border-b lg:border-b-0 lg:border-r pd-divider">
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

                <div className="p-4 sm:p-5 border-r pd-divider">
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
                  <div
                    style={{ backgroundColor: 'var(--pd-chart-empty, #2f2f2f)' }}
                    className="mt-2 h-1.5 w-full rounded-full overflow-hidden"
                  >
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
                    noteId={selectedNoteId}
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
              customWallpaperUrl={customWallpaperUrl}
              onPreviewSettings={handlePreviewSettings}
              onUpdateSettings={handleUpdateSettings}
              onUploadWallpaper={handleUploadWallpaper}
              onRemoveWallpaper={handleRemoveWallpaper}
            />
          )}
        </main>
      </div>
    </div>
  );
}
