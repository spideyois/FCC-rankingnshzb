import { RankingBoxTheme, SiteTheme } from '../types/fcc';
import type { PlayerRankingTheme } from '../types/players';

export const SITE_THEME_KEY = 'fcc_site_theme_v1';
export const RANKING_BOX_THEME_KEY = 'fcc_ranking_box_theme_v1';
export const PLAYER_RANKING_THEME_KEY = 'fcc_player_ranking_theme_v1';

export const SITE_THEME_OPTIONS: {
  id: SiteTheme;
  label: string;
  shortLabel: string;
  swatchPrimary: string;
  swatchBg: string;
}[] = [
  { id: 'golden_luxury', label: 'Team Theme (Golden Royal)', shortLabel: 'Team', swatchPrimary: '#D4AF37', swatchBg: '#090806' },
  { id: 'general', label: 'General (Blue & Gold)', shortLabel: 'General', swatchPrimary: '#3B82F6', swatchBg: '#071126' },
  { id: 'cyber_grid', label: 'Sharp Cyber Grid', shortLabel: 'Cyber Grid', swatchPrimary: '#38BDF8', swatchBg: '#060B16' },
  { id: 'brutalist_carbon', label: 'Brutalist Carbon', shortLabel: 'Brutalist', swatchPrimary: '#E11D48', swatchBg: '#111011' },
  { id: 'frosted_glass', label: 'Frosted Glass Club', shortLabel: 'Glass Club', swatchPrimary: '#10B981', swatchBg: '#061813' },
  { id: 'editorial_light', label: 'Editorial Broadcast Light', shortLabel: 'Editorial', swatchPrimary: '#1D4ED8', swatchBg: '#F4F5F7' },
  { id: 'pure_solid', label: 'Pure Solid Broadcast', shortLabel: 'Pure Solid', swatchPrimary: '#F59E0B', swatchBg: '#0D1117' },
];

const LEGACY_THEME_MAP: Record<string, SiteTheme> = {
  golden_black: 'golden_luxury',
  royal_blue: 'cyber_grid',
  crimson_red: 'brutalist_carbon',
  emerald_gold: 'frosted_glass',
};

export function loadSiteTheme(): SiteTheme {
  try {
    const val = localStorage.getItem(SITE_THEME_KEY);
    if (
      val === 'general' ||
      val === 'golden_luxury' ||
      val === 'cyber_grid' ||
      val === 'brutalist_carbon' ||
      val === 'frosted_glass' ||
      val === 'editorial_light' ||
      val === 'pure_solid'
    ) {
      return val;
    }
    if (val && LEGACY_THEME_MAP[val]) {
      return LEGACY_THEME_MAP[val];
    }
  } catch {
    // Ignore storage access errors
  }
  return 'golden_luxury';
}

export function saveSiteTheme(theme: SiteTheme): void {
  try {
    localStorage.setItem(SITE_THEME_KEY, theme);
  } catch {
    // Ignore storage access errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-site-theme', theme);
    document.documentElement.style.colorScheme = theme === 'editorial_light' ? 'light' : 'dark';
  }
}

export function loadRankingBoxTheme(): RankingBoxTheme {
  try {
    const val = localStorage.getItem(RANKING_BOX_THEME_KEY);
    if (val === 'split' || val === 'team') return val;
  } catch {
    // Ignore storage access errors
  }
  return 'team';
}

export function saveRankingBoxTheme(theme: RankingBoxTheme): void {
  try {
    localStorage.setItem(RANKING_BOX_THEME_KEY, theme);
  } catch {
    // Ignore storage access errors
  }
}

export function loadPlayerRankingTheme(): PlayerRankingTheme {
  try {
    const val = localStorage.getItem(PLAYER_RANKING_THEME_KEY);
    if (val === 'default' || val === 'team') return val;
  } catch {
    // Ignore storage access errors
  }
  return 'team';
}

export function savePlayerRankingTheme(theme: PlayerRankingTheme): void {
  try {
    localStorage.setItem(PLAYER_RANKING_THEME_KEY, theme);
  } catch {
    // Ignore storage access errors
  }
}

function parseHexRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return [
      Number.parseInt(cleaned[0] + cleaned[0], 16),
      Number.parseInt(cleaned[1] + cleaned[1], 16),
      Number.parseInt(cleaned[2] + cleaned[2], 16),
    ];
  }
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return [212, 175, 55];
  }
  return [
    Number.parseInt(cleaned.slice(0, 2), 16),
    Number.parseInt(cleaned.slice(2, 4), 16),
    Number.parseInt(cleaned.slice(4, 6), 16),
  ];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(lumA: number, lumB: number): number {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Picks high-contrast #FFFFFF or #0B0B0D text for a team color tinted over the active surface. */
export function getBestContrastTextColor(
  teamHex: string,
  tintAlpha: number,
  surfaceHex: string
): '#FFFFFF' | '#0B0B0D' {
  const [tr, tg, tb] = parseHexRgb(teamHex);
  const [sr, sg, sb] = parseHexRgb(surfaceHex);
  const r = tr * tintAlpha + sr * (1 - tintAlpha);
  const g = tg * tintAlpha + sg * (1 - tintAlpha);
  const b = tb * tintAlpha + sb * (1 - tintAlpha);
  const bgLum = relativeLuminance(r, g, b);
  const whiteContrast = contrastRatio(1, bgLum);
  const darkContrast = contrastRatio(relativeLuminance(11, 11, 13), bgLum);
  return whiteContrast >= darkContrast ? '#FFFFFF' : '#0B0B0D';
}

/** Converts a #RRGGBB hex color to rgba() safely for row highlights and tint bars. */
export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
