import { useEffect, useId, useRef, useState } from 'react';
import { Check, ImagePlus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import type { AppLanguage, AppSettings } from '../types/activity';
import { DEFAULT_SETTINGS } from '../utils/activityStats';
import { WALLPAPER_PRESETS, isGlassActive } from '../utils/appearance';
import { getTranslations } from '../utils/i18n';
import { WallpaperValidationError } from '../services/localStore';

interface AppearanceControlsProps {
  settings: AppSettings;
  customWallpaperUrl: string | null;
  language: AppLanguage;
  compact?: boolean;
  onPreviewSettings: (partial: Partial<AppSettings>) => void;
  onCommitSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onUploadWallpaper: (file: File) => Promise<void>;
  onRemoveWallpaper: () => Promise<void>;
}

export function AppearanceControls({
  settings,
  customWallpaperUrl,
  language,
  compact = false,
  onPreviewSettings,
  onCommitSettings,
  onUploadWallpaper,
  onRemoveWallpaper,
}: AppearanceControlsProps) {
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const pendingSlidersRef = useRef<Partial<AppSettings>>({});
  const onCommitSettingsRef = useRef(onCommitSettings);
  onCommitSettingsRef.current = onCommitSettings;
  const uid = useId();

  const t = getTranslations(language).appearance;
  const glassActive = isGlassActive(settings, customWallpaperUrl);

  const cancelPendingSliders = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    pendingSlidersRef.current = {};
  };

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      const pending = pendingSlidersRef.current;
      if (Object.keys(pending).length > 0) {
        pendingSlidersRef.current = {};
        void onCommitSettingsRef.current(pending);
      }
    };
  }, []);

  const handleSliderChange = (
    key: 'backgroundDim' | 'glassOpacity' | 'glassBlur',
    value: number
  ) => {
    const partial = { [key]: value } as Partial<AppSettings>;
    onPreviewSettings(partial);
    pendingSlidersRef.current = { ...pendingSlidersRef.current, ...partial };
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      const toCommit = pendingSlidersRef.current;
      pendingSlidersRef.current = {};
      if (Object.keys(toCommit).length > 0) {
        void onCommitSettingsRef.current(toCommit);
      }
    }, 200);
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      await onUploadWallpaper(file);
    } catch (err) {
      if (err instanceof WallpaperValidationError) {
        if (err.code === 'invalid-type') setErrorMsg(t.errorInvalidType);
        else if (err.code === 'too-large') setErrorMsg(t.errorTooLarge);
        else setErrorMsg(t.errorSaveFailed);
      } else {
        setErrorMsg(t.errorSaveFailed);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveCustom = async () => {
    setErrorMsg(null);
    setRemoving(true);
    try {
      await onRemoveWallpaper();
    } catch {
      setErrorMsg(t.errorSaveFailed);
    } finally {
      setRemoving(false);
    }
  };

  const sliders: Array<{
    key: 'backgroundDim' | 'glassOpacity' | 'glassBlur';
    label: string;
    min: number;
    max: number;
    unit: string;
    value: number;
  }> = [
    {
      key: 'backgroundDim',
      label: t.dimLabel,
      min: 0,
      max: 85,
      unit: '%',
      value: settings.backgroundDim,
    },
    {
      key: 'glassOpacity',
      label: t.opacityLabel,
      min: 25,
      max: 88,
      unit: '%',
      value: settings.glassOpacity,
    },
    {
      key: 'glassBlur',
      label: t.blurLabel,
      min: 0,
      max: 32,
      unit: 'px',
      value: settings.glassBlur,
    },
  ];

  const isDefaultSliders =
    settings.backgroundDim === DEFAULT_SETTINGS.backgroundDim &&
    settings.glassOpacity === DEFAULT_SETTINGS.glassOpacity &&
    settings.glassBlur === DEFAULT_SETTINGS.glassBlur;

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="sr-only"
        aria-label={t.importBtn}
        onChange={(e) => void handleFileSelected(e.target.files?.[0])}
      />

      {/* Background Source Grid */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-medium text-[#d4d4d4]">{t.sourceLabel}</span>
          {glassActive && (
            <button
              type="button"
              onClick={() => void onCommitSettings({ backgroundMode: 'none' })}
              className="text-[11px] font-medium text-[#a3a3a3] hover:text-[#f2f2f2] transition-colors cursor-pointer"
            >
              {t.backToFlatBtn}
            </button>
          )}
        </div>

        <div
          className={
            compact
              ? 'grid grid-cols-3 gap-2'
              : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5'
          }
        >
          {/* Flat Dark Default */}
          <button
            type="button"
            onClick={() => void onCommitSettings({ backgroundMode: 'none' })}
            aria-pressed={settings.backgroundMode === 'none'}
            className={[
              'group relative rounded-lg border p-1.5 text-left transition-all cursor-pointer',
              settings.backgroundMode === 'none'
                ? 'border-[#28c244] ring-1 ring-[#28c244]/50 bg-[#28c244]/10'
                : 'pd-control hover:border-white/30',
            ].join(' ')}
          >
            <div className="h-11 w-full rounded-md bg-[#171717] border border-white/10 flex items-center justify-center">
              <span className="w-5 h-3.5 rounded-sm bg-[#212121] border border-[#383838]" />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-[#e5e5e5] truncate">
                {t.flatDarkLabel}
              </span>
              {settings.backgroundMode === 'none' && (
                <Check className="w-3 h-3 text-[#28c244] shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {/* Built-in Presets */}
          {WALLPAPER_PRESETS.map((preset) => {
            const selected =
              settings.backgroundMode === 'preset' &&
              settings.backgroundPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  void onCommitSettings({
                    backgroundMode: 'preset',
                    backgroundPreset: preset.id,
                  })
                }
                aria-pressed={selected}
                className={[
                  'group relative rounded-lg border p-1.5 text-left transition-all cursor-pointer',
                  selected
                    ? 'border-[#28c244] ring-1 ring-[#28c244]/50 bg-[#28c244]/10'
                    : 'pd-control hover:border-white/30',
                ].join(' ')}
              >
                <div
                  style={{ background: preset.previewSwatch }}
                  className="h-11 w-full rounded-md border border-white/10"
                />
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-[#e5e5e5] truncate">
                    {t.presets[preset.id]}
                  </span>
                  {selected && (
                    <Check className="w-3 h-3 text-[#28c244] shrink-0" aria-hidden="true" />
                  )}
                </div>
              </button>
            );
          })}

          {/* Custom Imported Wallpaper Slot */}
          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              if (customWallpaperUrl && settings.backgroundMode !== 'custom') {
                void onCommitSettings({ backgroundMode: 'custom' });
              } else {
                fileInputRef.current?.click();
              }
            }}
            aria-pressed={settings.backgroundMode === 'custom' && Boolean(customWallpaperUrl)}
            className={[
              'group relative rounded-lg border p-1.5 text-left transition-all cursor-pointer disabled:opacity-60',
              settings.backgroundMode === 'custom' && customWallpaperUrl
                ? 'border-[#28c244] ring-1 ring-[#28c244]/50 bg-[#28c244]/10'
                : 'pd-control hover:border-white/30',
            ].join(' ')}
          >
            {customWallpaperUrl ? (
              <div className="h-11 w-full rounded-md overflow-hidden border border-white/10 bg-black/40">
                <img
                  src={customWallpaperUrl}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="h-11 w-full rounded-md border border-dashed border-white/20 flex items-center justify-center bg-black/20">
                <ImagePlus className="w-4 h-4 text-[#a3a3a3] group-hover:text-[#f2f2f2]" aria-hidden="true" />
              </div>
            )}
            <div className="mt-1.5 flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-[#e5e5e5] truncate">
                {uploading ? t.uploadingBtn : t.customTitle}
              </span>
              {settings.backgroundMode === 'custom' && customWallpaperUrl && (
                <Check className="w-3 h-3 text-[#28c244] shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>
        </div>

        {/* Custom Wallpaper Actions Row */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading || removing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium pd-control border text-[#e5e5e5] hover:text-[#f2f2f2] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#28c244]" aria-hidden="true" />
              {uploading
                ? t.uploadingBtn
                : customWallpaperUrl
                  ? t.replaceBtn
                  : t.importBtn}
            </button>

            {customWallpaperUrl && (
              <button
                type="button"
                disabled={uploading || removing}
                onClick={() => void handleRemoveCustom()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium pd-control border text-[#a3a3a3] hover:text-[#f87171] hover:border-[#7f1d1d] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                {t.removeBtn}
              </button>
            )}
          </div>

          {!compact && (
            <span className="text-[11px] text-[#8c8c8c]">{t.supportedFormatsHint}</span>
          )}
        </div>

        {errorMsg && (
          <p className="mt-2 text-xs text-[#f87171]" role="alert">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Frosted Glass Sliders or Hint */}
      {glassActive ? (
        <div className="pt-3 border-t pd-divider space-y-3">
          <div
            className={
              compact
                ? 'grid grid-cols-1 gap-3'
                : 'grid grid-cols-1 sm:grid-cols-3 gap-4'
            }
          >
            {sliders.map((slider) => {
              const sliderId = `${uid}-${slider.key}`;
              return (
                <div key={slider.key} className="flex flex-col justify-between gap-2">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <label htmlFor={sliderId} className="text-[#d4d4d4] font-medium">
                      {slider.label}
                    </label>
                    <span className="font-mono text-[11px] text-[#28c244] tabular-nums">
                      {slider.value}
                      {slider.unit}
                    </span>
                  </div>
                  <input
                    id={sliderId}
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    value={slider.value}
                    onChange={(e) =>
                      handleSliderChange(slider.key, Number(e.target.value))
                    }
                    className="pd-slider w-full"
                  />
                </div>
              );
            })}
          </div>

          {!isDefaultSliders && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  cancelPendingSliders();
                  void onCommitSettings({
                    backgroundDim: DEFAULT_SETTINGS.backgroundDim,
                    glassOpacity: DEFAULT_SETTINGS.glassOpacity,
                    glassBlur: DEFAULT_SETTINGS.glassBlur,
                  });
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#a3a3a3] hover:text-[#f2f2f2] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                {t.resetSlidersBtn}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-lg pd-well border px-3 py-2.5 flex items-center gap-2 text-xs text-[#8c8c8c]">
          <Sparkles className="w-3.5 h-3.5 text-[#28c244] shrink-0" aria-hidden="true" />
          <span>{t.flatActiveHint}</span>
        </div>
      )}
    </div>
  );
}
