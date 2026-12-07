import type { TranslationKey } from './i18n';

export type ThemeId = 'dark-slate' | 'dark-green' | 'oled' | 'light' | 'light-green';

export interface ThemePalette {
  id: ThemeId;
  labelKey: TranslationKey;
  isDark: boolean;
  swatch: string;
  outer: string;
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentText: string;
  warn: string;
  warnSoft: string;
  warnBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
}

export const THEMES: ThemePalette[] = [
  {
    id: 'dark-slate',
    labelKey: 'settings.theme.dark-slate',
    isDark: true,
    swatch: '#222428',
    outer: '#111214',
    bg: '#18191c',
    surface: '#222428',
    surface2: '#2b2e34',
    border: '#2e3138',
    borderStrong: '#3f434c',
    text: '#f2f3f5',
    textMuted: '#969ba5',
    accent: '#16a34a',
    accentHover: '#15803d',
    accentSoft: 'rgba(34, 197, 94, 0.12)',
    accentText: '#4ade80',
    warn: '#eab308',
    warnSoft: 'rgba(234, 179, 8, 0.12)',
    warnBorder: 'rgba(234, 179, 8, 0.3)',
    danger: '#f87171',
    dangerSoft: 'rgba(248, 113, 113, 0.12)',
    dangerBorder: 'rgba(248, 113, 113, 0.3)',
  },
  {
    id: 'dark-green',
    labelKey: 'settings.theme.dark-green',
    isDark: true,
    swatch: '#1a231f',
    outer: '#0d1310',
    bg: '#121916',
    surface: '#1a231f',
    surface2: '#222e28',
    border: '#283730',
    borderStrong: '#374b42',
    text: '#eef3f0',
    textMuted: '#92a39a',
    accent: '#16a34a',
    accentHover: '#15803d',
    accentSoft: 'rgba(34, 197, 94, 0.14)',
    accentText: '#4ade80',
    warn: '#eab308',
    warnSoft: 'rgba(234, 179, 8, 0.12)',
    warnBorder: 'rgba(234, 179, 8, 0.3)',
    danger: '#f87171',
    dangerSoft: 'rgba(248, 113, 113, 0.12)',
    dangerBorder: 'rgba(248, 113, 113, 0.3)',
  },
  {
    id: 'oled',
    labelKey: 'settings.theme.oled',
    isDark: true,
    swatch: '#000000',
    outer: '#000000',
    bg: '#000000',
    surface: '#121315',
    surface2: '#1c1e22',
    border: '#24262b',
    borderStrong: '#363940',
    text: '#f5f5f5',
    textMuted: '#9499a3',
    accent: '#16a34a',
    accentHover: '#15803d',
    accentSoft: 'rgba(34, 197, 94, 0.15)',
    accentText: '#4ade80',
    warn: '#eab308',
    warnSoft: 'rgba(234, 179, 8, 0.12)',
    warnBorder: 'rgba(234, 179, 8, 0.3)',
    danger: '#f87171',
    dangerSoft: 'rgba(248, 113, 113, 0.12)',
    dangerBorder: 'rgba(248, 113, 113, 0.3)',
  },
  {
    id: 'light',
    labelKey: 'settings.theme.light',
    isDark: false,
    swatch: '#ffffff',
    outer: '#f0f1f3',
    bg: '#ffffff',
    surface: '#f6f7f9',
    surface2: '#ebedf0',
    border: '#e3e5e8',
    borderStrong: '#cfd3da',
    text: '#181a1f',
    textMuted: '#606672',
    accent: '#15803d',
    accentHover: '#166534',
    accentSoft: 'rgba(21, 128, 61, 0.08)',
    accentText: '#15803d',
    warn: '#a16207',
    warnSoft: '#fef9c3',
    warnBorder: '#fde047',
    danger: '#dc2626',
    dangerSoft: '#fef2f2',
    dangerBorder: '#fecaca',
  },
  {
    id: 'light-green',
    labelKey: 'settings.theme.light-green',
    isDark: false,
    swatch: '#e8efe9',
    outer: '#e8efe9',
    bg: '#f7faf8',
    surface: '#eef4f0',
    surface2: '#e2ece5',
    border: '#d3e0d7',
    borderStrong: '#b9ccbf',
    text: '#16201a',
    textMuted: '#58695e',
    accent: '#15803d',
    accentHover: '#166534',
    accentSoft: 'rgba(21, 128, 61, 0.09)',
    accentText: '#15803d',
    warn: '#a16207',
    warnSoft: '#fef9c3',
    warnBorder: '#fde047',
    danger: '#dc2626',
    dangerSoft: '#fef2f2',
    dangerBorder: '#fecaca',
  },
];

export function getThemePalette(id: ThemeId): ThemePalette {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
