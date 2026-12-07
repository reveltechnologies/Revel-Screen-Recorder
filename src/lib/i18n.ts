import { createContext, useContext } from 'react';
import { NativeModules, Platform } from 'react-native';
import enUsRaw from '../locales/en_us.json';
import trTrRaw from '../locales/tr_tr.json';

export interface LocaleMeta {
  code: string;
  name: string;
  nativeName: string;
}

export type TranslationKey = Exclude<keyof typeof enUsRaw, '_meta'>;

interface RawLocaleFile {
  _meta: LocaleMeta;
  [key: string]: string | LocaleMeta;
}

const RAW_LOCALES: RawLocaleFile[] = [enUsRaw as RawLocaleFile, trTrRaw as RawLocaleFile];

const CATALOG: Record<string, Record<string, string>> = {};
export const AVAILABLE_LOCALES: LocaleMeta[] = [];

for (const data of RAW_LOCALES) {
  const code = data._meta.code.toLowerCase();
  const strings: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) {
    if (k !== '_meta' && typeof v === 'string') {
      strings[k] = v;
    }
  }
  CATALOG[code] = strings;
  AVAILABLE_LOCALES.push({
    code,
    name: data._meta.name,
    nativeName: data._meta.nativeName,
  });
}

export const DEFAULT_LOCALE = 'en_us';

export function resolveLocaleCode(candidates: readonly string[]): string {
  for (const raw of candidates) {
    if (!raw) continue;
    const normalized = raw.trim().toLowerCase().replace('-', '_');
    if (CATALOG[normalized]) return normalized;

    const primary = normalized.split('_')[0];
    const prefixMatch = AVAILABLE_LOCALES.find(
      (loc) => loc.code === primary || loc.code.startsWith(`${primary}_`),
    );
    if (prefixMatch) return prefixMatch.code;
  }
  return DEFAULT_LOCALE;
}

export function detectDeviceLanguage(): string {
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
      const list =
        Array.isArray(navigator.languages) && navigator.languages.length > 0
          ? navigator.languages
          : [navigator.language];
      return resolveLocaleCode(list);
    }
    const androidLocale: string | undefined = NativeModules.I18nManager?.localeIdentifier;
    if (androidLocale) {
      return resolveLocaleCode([androidLocale]);
    }
  } catch {
    // Fallback to default locale
  }
  return DEFAULT_LOCALE;
}

export function translate(
  locale: string,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const dict = CATALOG[locale] ?? CATALOG[DEFAULT_LOCALE] ?? {};
  const fallback = CATALOG[DEFAULT_LOCALE] ?? {};
  let template = dict[key] ?? fallback[key] ?? key;

  if (vars) {
    for (const [k, val] of Object.entries(vars)) {
      template = template.split(`{${k}}`).join(String(val));
    }
  }
  return template;
}

export interface I18nContextValue {
  locale: string;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

export const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  t: (key, vars) => translate(DEFAULT_LOCALE, key, vars),
});

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
