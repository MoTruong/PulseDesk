import type { CSSProperties } from 'react';
import type { AppSettings, WallpaperPresetId } from '../types/activity';

export interface WallpaperPreset {
  id: WallpaperPresetId;
  background: string;
  previewSwatch: string;
}

export const WALLPAPER_PRESETS: readonly WallpaperPreset[] = [
  {
    id: 'emerald-aurora',
    background:
      'radial-gradient(ellipse 80% 60% at 18% 12%, rgba(40, 194, 68, 0.34) 0%, transparent 62%), radial-gradient(ellipse 70% 55% at 85% 82%, rgba(16, 128, 86, 0.30) 0%, transparent 60%), radial-gradient(circle at 52% 45%, rgba(22, 46, 36, 0.55) 0%, transparent 72%), linear-gradient(145deg, #09110d 0%, #0d1613 52%, #070b0a 100%)',
    previewSwatch:
      'radial-gradient(circle at 22% 25%, #28c244 0%, transparent 65%), linear-gradient(135deg, #0b1912 0%, #103224 55%, #070c0a 100%)',
  },
  {
    id: 'midnight-mesh',
    background:
      'radial-gradient(ellipse 75% 60% at 80% 18%, rgba(56, 118, 224, 0.34) 0%, transparent 60%), radial-gradient(ellipse 68% 58% at 15% 84%, rgba(34, 178, 138, 0.26) 0%, transparent 62%), radial-gradient(circle at 48% 52%, rgba(28, 36, 72, 0.50) 0%, transparent 72%), linear-gradient(145deg, #090d18 0%, #101629 50%, #070a12 100%)',
    previewSwatch:
      'radial-gradient(circle at 75% 25%, #3b82f6 0%, transparent 62%), linear-gradient(135deg, #090e1c 0%, #17274a 55%, #070a12 100%)',
  },
  {
    id: 'obsidian-dusk',
    background:
      'radial-gradient(ellipse 78% 56% at 24% 20%, rgba(190, 96, 56, 0.30) 0%, transparent 58%), radial-gradient(ellipse 72% 58% at 82% 78%, rgba(126, 68, 168, 0.28) 0%, transparent 60%), radial-gradient(circle at 50% 50%, rgba(44, 26, 38, 0.45) 0%, transparent 70%), linear-gradient(150deg, #130c10 0%, #161019 52%, #0a090d 100%)',
    previewSwatch:
      'radial-gradient(circle at 28% 28%, #d97746 0%, transparent 60%), linear-gradient(135deg, #180f14 0%, #2d1b2c 55%, #0a090d 100%)',
  },
  {
    id: 'cyber-forest',
    background:
      'radial-gradient(ellipse 85% 60% at 50% 10%, rgba(20, 184, 166, 0.28) 0%, transparent 60%), radial-gradient(ellipse 70% 55% at 16% 78%, rgba(40, 194, 68, 0.28) 0%, transparent 58%), radial-gradient(circle at 82% 76%, rgba(15, 76, 92, 0.35) 0%, transparent 62%), linear-gradient(160deg, #071212 0%, #0b1b19 52%, #060b0c 100%)',
    previewSwatch:
      'radial-gradient(circle at 50% 20%, #14b8a6 0%, transparent 62%), linear-gradient(135deg, #071414 0%, #0e2c24 55%, #060b0c 100%)',
  },
] as const;

export function getWallpaperPreset(id: WallpaperPresetId): WallpaperPreset {
  return WALLPAPER_PRESETS.find((p) => p.id === id) ?? WALLPAPER_PRESETS[0];
}

export function isGlassActive(
  settings: AppSettings,
  customWallpaperUrl: string | null
): boolean {
  if (settings.backgroundMode === 'preset') return true;
  if (settings.backgroundMode === 'custom') return Boolean(customWallpaperUrl);
  return false;
}

export function computeThemeCssVars(
  settings: AppSettings,
  glassActive: boolean
): CSSProperties {
  if (!glassActive) {
    return {
      '--pd-sidebar-bg': '#1a1a1a',
      '--pd-topbar-bg': 'rgba(23, 23, 23, 0.95)',
      '--pd-card-bg': '#212121',
      '--pd-popover-bg': 'rgba(38, 38, 38, 0.96)',
      '--pd-well-bg': '#181818',
      '--pd-well-alt-bg': '#191919',
      '--pd-control-bg': '#2a2a2a',
      '--pd-control-hover-bg': '#323232',
      '--pd-nav-active-bg': '#262626',
      '--pd-nav-hover-bg': '#202020',
      '--pd-border-chrome': '#262626',
      '--pd-border-card': '#2f2f2f',
      '--pd-border-divider': '#2b2b2b',
      '--pd-border-control': '#383838',
      '--pd-border-well': '#2f2f2f',
      '--pd-card-blur': '0px',
      '--pd-chrome-blur': '4px',
      '--pd-card-shadow': 'none',
      '--pd-heatmap-level-0': '#333333',
      '--pd-heatmap-ring-offset': '#212121',
      '--pd-chart-empty': '#2b2b2b',
    } as CSSProperties;
  }

  const cardAlpha = Math.max(0.25, Math.min(0.88, settings.glassOpacity / 100));
  const chromeAlpha = Math.min(0.92, cardAlpha + 0.14);
  const popoverAlpha = Math.min(0.94, cardAlpha + 0.24);
  const wellAlpha = Math.min(0.86, cardAlpha * 0.85 + 0.18);
  const wellAltAlpha = Math.min(0.82, cardAlpha * 0.78 + 0.14);
  const blurPx = Math.max(0, Math.min(32, settings.glassBlur));
  const chromeBlurPx = Math.min(36, blurPx + 4);

  return {
    '--pd-sidebar-bg': `rgba(18, 20, 24, ${chromeAlpha.toFixed(2)})`,
    '--pd-topbar-bg': `rgba(16, 18, 22, ${chromeAlpha.toFixed(2)})`,
    '--pd-card-bg': `rgba(20, 22, 26, ${cardAlpha.toFixed(2)})`,
    '--pd-popover-bg': `rgba(22, 24, 29, ${popoverAlpha.toFixed(2)})`,
    '--pd-well-bg': `rgba(12, 14, 17, ${wellAlpha.toFixed(2)})`,
    '--pd-well-alt-bg': `rgba(14, 16, 20, ${wellAltAlpha.toFixed(2)})`,
    '--pd-control-bg': 'rgba(255, 255, 255, 0.08)',
    '--pd-control-hover-bg': 'rgba(255, 255, 255, 0.14)',
    '--pd-nav-active-bg': 'rgba(255, 255, 255, 0.12)',
    '--pd-nav-hover-bg': 'rgba(255, 255, 255, 0.07)',
    '--pd-border-chrome': 'rgba(255, 255, 255, 0.10)',
    '--pd-border-card': 'rgba(255, 255, 255, 0.13)',
    '--pd-border-divider': 'rgba(255, 255, 255, 0.09)',
    '--pd-border-control': 'rgba(255, 255, 255, 0.16)',
    '--pd-border-well': 'rgba(255, 255, 255, 0.10)',
    '--pd-card-blur': `${blurPx}px`,
    '--pd-chrome-blur': `${chromeBlurPx}px`,
    '--pd-card-shadow':
      '0 12px 34px -10px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
    '--pd-heatmap-level-0': 'rgba(255, 255, 255, 0.10)',
    '--pd-heatmap-ring-offset': 'rgba(18, 20, 24, 0.85)',
    '--pd-chart-empty': 'rgba(255, 255, 255, 0.10)',
  } as CSSProperties;
}
