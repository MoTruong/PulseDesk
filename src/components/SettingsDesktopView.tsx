import { useState } from 'react';
import { Check, Download, ExternalLink, FolderOpen, Languages, Palette, RefreshCw } from 'lucide-react';
import type { AppLanguage, AppSettings, UpdateCheckResult } from '../types/activity';
import { getTranslations } from '../utils/i18n';
import { APP_VERSION, checkForAppUpdates, openExternalUrl } from '../services/localStore';
import { AppearanceControls } from './AppearanceControls';
import { BrandLogo } from './BrandLogo';

interface SettingsDesktopViewProps {
  settings: AppSettings;
  dataDir: string;
  notesDir: string;
  customWallpaperUrl: string | null;
  onPreviewSettings: (partial: Partial<AppSettings>) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onUploadWallpaper: (file: File) => Promise<void>;
  onRemoveWallpaper: () => Promise<void>;
}

const LANGUAGE_OPTIONS: Array<{ value: AppLanguage; label: string }> = [
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'en', label: 'English' },
];

export function SettingsDesktopView({
  settings,
  dataDir,
  notesDir,
  customWallpaperUrl,
  onPreviewSettings,
  onUpdateSettings,
  onUploadWallpaper,
  onRemoveWallpaper,
}: SettingsDesktopViewProps) {
  const [savedFlag, setSavedFlag] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);

  const bundle = getTranslations(settings.language);
  const t = bundle.settings;
  const tAppearance = bundle.appearance;

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    try {
      const result = await checkForAppUpdates();
      setUpdateResult(result);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const idleThresholds = [
    { seconds: 15, label: t.idleOptions.s15 },
    { seconds: 60, label: t.idleOptions.s60 },
    { seconds: 180, label: t.idleOptions.s180 },
    { seconds: 300, label: t.idleOptions.s300 },
    { seconds: 600, label: t.idleOptions.s600 },
  ];

  const dailyGoals = [
    { minutes: 120, label: t.goalOption(2) },
    { minutes: 240, label: t.goalOption(4) },
    { minutes: 360, label: t.goalOption(6) },
    { minutes: 480, label: t.goalOption(8) },
  ];

  const handlePatch = async (partial: Partial<AppSettings>) => {
    await onUpdateSettings(partial);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2200);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-[#f2f2f2] tracking-tight">
            {t.heading}
          </h2>
          <p className="mt-1 text-sm text-[#8c8c8c]">{t.subtitle}</p>
        </div>

        {savedFlag && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#28c244]">
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            {t.savedNotice}
          </span>
        )}
      </div>

      {/* PulseDesk Brand Identity Card */}
      <section className="rounded-xl pd-card border p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <BrandLogo size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h3 className="text-base font-bold text-[#f2f2f2] tracking-tight">
                PulseDesk
              </h3>
              <span className="text-xs font-mono text-[#28c244]">
                {t.brandCardTagline}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[#d4d4d4]">
              {t.brandCardTitle(APP_VERSION)}
            </p>
            <p className="mt-0.5 text-xs text-[#8c8c8c] leading-relaxed">
              {t.brandCardDesc}
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCheckUpdates()}
              disabled={checkingUpdate}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium pd-control text-[#f2f2f2] border disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin text-[#28c244]' : ''}`}
                aria-hidden="true"
              />
              {checkingUpdate ? t.updates.checkingBtn : t.updates.checkBtn}
            </button>
            <span className="text-[11px] text-[#737373]">{t.updates.offlineNote}</span>
          </div>
        </div>

        {updateResult && updateResult.status === 'up-to-date' && (
          <div className="rounded-lg pd-well border px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#28c244]">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.updates.upToDate(updateResult.currentVersion)}</span>
          </div>
        )}

        {updateResult && updateResult.status === 'update-available' && updateResult.latestVersion && (
          <div className="rounded-lg bg-[#122618] border border-[#1f5c2e] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#7fe18b]">
                  {t.updates.availableTitle(updateResult.latestVersion)}
                </p>
                {updateResult.assetName && (
                  <p className="mt-0.5 text-[11px] font-mono text-[#a3a3a3]">
                    {updateResult.assetName}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void openExternalUrl(updateResult.downloadUrl ?? updateResult.releaseUrl)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#28c244] text-[#07190b] hover:bg-[#32d450] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.updates.downloadBtn}
                </button>
                <button
                  type="button"
                  onClick={() => void openExternalUrl(updateResult.releaseUrl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#1e2d22] text-[#d4d4d4] border border-[#2d4a35] hover:bg-[#25382a] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.updates.viewReleaseBtn}
                </button>
              </div>
            </div>
            {updateResult.releaseNotes && (
              <p className="text-xs text-[#c4c4c4] whitespace-pre-line leading-relaxed max-h-32 overflow-y-auto border-t border-[#1f5c2e]/60 pt-2">
                {updateResult.releaseNotes}
              </p>
            )}
          </div>
        )}

        {updateResult && updateResult.status === 'error' && (
          <div className="rounded-lg pd-well border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#d97706]">
              {updateResult.errorCode === 'rate-limited'
                ? t.updates.rateLimitedMessage
                : t.updates.errorMessage}
            </span>
            <button
              type="button"
              onClick={() => void openExternalUrl(updateResult.releaseUrl)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium pd-control text-[#e5e5e5] border whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
              {t.updates.openReleasesBtn}
            </button>
          </div>
        )}
      </section>

      {/* Appearance & Wallpaper (Frosted Glass) */}
      <section className="rounded-xl pd-card border p-5 space-y-4">
        <div className="pb-3.5 border-b pd-divider">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#28c244] shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#f2f2f2]">
              {tAppearance.title}
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#8c8c8c]">{tAppearance.subtitle}</p>
        </div>

        <AppearanceControls
          settings={settings}
          customWallpaperUrl={customWallpaperUrl}
          language={settings.language}
          onPreviewSettings={onPreviewSettings}
          onCommitSettings={handlePatch}
          onUploadWallpaper={onUploadWallpaper}
          onRemoveWallpaper={onRemoveWallpaper}
        />
      </section>

      {/* Language, Tracking & Idle Detection Settings */}
      <section className="rounded-xl pd-card border divide-y pd-divide-y">
        {/* Language Switcher */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-[#28c244] shrink-0" aria-hidden="true" />
              <span className="text-sm font-medium text-[#f2f2f2]">
                {t.languageTitle}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#8c8c8c]">{t.languageDesc}</p>
          </div>
          <div
            role="radiogroup"
            aria-label={t.languageAria}
            className="inline-flex items-center gap-1 p-1 rounded-lg pd-well border shrink-0 self-start sm:self-auto"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const isSelected = settings.language === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    if (!isSelected) {
                      void handlePatch({ language: opt.value });
                    }
                  }}
                  className={[
                    'px-3.5 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                    isSelected
                      ? 'bg-[#28c244] text-[#07190b] font-semibold'
                      : 'text-[#a3a3a3] hover:text-[#f2f2f2] font-medium',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <label
              htmlFor="idle-threshold-select"
              className="text-sm font-medium text-[#f2f2f2]"
            >
              {t.idleThresholdTitle}
            </label>
            <p className="mt-0.5 text-xs text-[#8c8c8c]">{t.idleThresholdDesc}</p>
          </div>
          <select
            id="idle-threshold-select"
            value={settings.idleThresholdSeconds}
            onChange={(e) =>
              void handlePatch({ idleThresholdSeconds: Number(e.target.value) })
            }
            className="rounded-lg pd-well border px-3 py-2 text-xs font-medium text-[#f2f2f2] focus:outline-none focus:border-[#28c244] shrink-0 cursor-pointer"
          >
            {idleThresholds.map((item) => (
              <option key={item.seconds} value={item.seconds} className="bg-[#212121]">
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <label
              htmlFor="daily-goal-select"
              className="text-sm font-medium text-[#f2f2f2]"
            >
              {t.dailyGoalTitle}
            </label>
            <p className="mt-0.5 text-xs text-[#8c8c8c]">{t.dailyGoalDesc}</p>
          </div>
          <select
            id="daily-goal-select"
            value={settings.dailyGoalMinutes}
            onChange={(e) =>
              void handlePatch({ dailyGoalMinutes: Number(e.target.value) })
            }
            className="rounded-lg pd-well border px-3 py-2 text-xs font-medium text-[#f2f2f2] focus:outline-none focus:border-[#28c244] shrink-0 cursor-pointer"
          >
            {dailyGoals.map((goal) => (
              <option key={goal.minutes} value={goal.minutes} className="bg-[#212121]">
                {goal.label}
              </option>
            ))}
          </select>
        </div>

        {/* Toggle rows */}
        {[
          {
            key: 'launchAtStartup' as const,
            title: t.toggles.launchAtStartupTitle,
            desc: t.toggles.launchAtStartupDesc,
          },
          {
            key: 'minimizeToTray' as const,
            title: t.toggles.minimizeToTrayTitle,
            desc: t.toggles.minimizeToTrayDesc,
          },
          {
            key: 'pauseOnScreenLock' as const,
            title: t.toggles.pauseOnScreenLockTitle,
            desc: t.toggles.pauseOnScreenLockDesc,
          },
        ].map((item) => {
          const checked = settings[item.key];
          return (
            <div
              key={item.key}
              className="p-5 flex items-center justify-between gap-4"
            >
              <div>
                <p className="text-sm font-medium text-[#f2f2f2]">{item.title}</p>
                <p className="mt-0.5 text-xs text-[#8c8c8c]">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={item.title}
                onClick={() => void handlePatch({ [item.key]: !checked })}
                className={[
                  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#28c244]',
                  checked ? 'bg-[#28c244]' : 'bg-[#383838]',
                ].join(' ')}
              >
                <span
                  className={[
                    'inline-block h-4 w-4 transform rounded-full bg-[#171717] transition-transform',
                    checked ? 'translate-x-6' : 'translate-x-1',
                  ].join(' ')}
                />
              </button>
            </div>
          );
        })}
      </section>

      {/* Local Offline Storage Path */}
      <section className="rounded-xl pd-card border p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#f2f2f2]">
              {t.storageTitle}
            </h3>
            <p className="mt-1 text-xs text-[#8c8c8c]">
              {t.storageDescPrefix} <span className="font-mono">.txt</span>{' '}
              {t.storageDescSuffix}
            </p>
          </div>
          {window.pulseDeskDesktop?.openNotesFolder && (
            <button
              type="button"
              onClick={() => void window.pulseDeskDesktop?.openNotesFolder()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium pd-control text-[#f2f2f2] border cursor-pointer whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              {t.openFolderBtn}
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
          <div className="rounded-lg pd-well border p-3">
            <p className="text-[#737373] font-sans mb-1">{t.activityDataLabel}</p>
            <p className="text-[#d4d4d4] truncate">{dataDir}/activity-log.json</p>
          </div>
          <div className="rounded-lg pd-well border p-3">
            <p className="text-[#737373] font-sans mb-1">{t.notesFolderLabel}</p>
            <p className="text-[#d4d4d4] truncate">{notesDir}/YYYY-MM-DD.txt</p>
          </div>
        </div>
      </section>
    </div>
  );
}
