import AsyncStorage from '@react-native-async-storage/async-storage';
import { AVAILABLE_LOCALES, detectDeviceLanguage } from './i18n';
import { THEMES, type ThemeId } from './themes';

export type ResolutionOption = 'original' | '1080' | '720' | '480';
export type FpsOption = 60 | 30 | 24;
export type BitrateOption = 0 | 16 | 12 | 8 | 4; // 0 = Auto
export type CaptureScope = 'whole' | 'single';
export type AudioSourceOption = 'none' | 'mic' | 'app' | 'both';
export type CountdownOption = 0 | 3 | 5;
export type BallOpacityOption = 35 | 55 | 75;

export interface AppSettings {
  language: string;
  theme: ThemeId;
  resolution: ResolutionOption;
  fps: FpsOption;
  bitrateMbps: BitrateOption;
  countdownSec: CountdownOption;
  defaultAudioSource: AudioSourceOption;
  defaultScope: CaptureScope;
  showFloatingBall: boolean;
  hideBallInRecording: boolean;
  ballOpacity: BallOpacityOption;
  showNotifications: boolean;
  filePrefix: string;
  fileSuffix: string;
  rememberHistory: boolean;
}

const STORAGE_KEY = 'rsr.settings.v1';

export function createDefaultSettings(): AppSettings {
  return {
    language: detectDeviceLanguage(),
    theme: 'dark-slate',
    resolution: '1080',
    fps: 60,
    bitrateMbps: 0,
    countdownSec: 3,
    defaultAudioSource: 'both',
    defaultScope: 'whole',
    showFloatingBall: true,
    hideBallInRecording: false,
    ballOpacity: 55,
    showNotifications: true,
    filePrefix: 'revel_',
    fileSuffix: '',
    rememberHistory: true,
  };
}

export function formatOutputFileName(prefix: string, suffix: string, now = new Date()): string {
  const cleanPrefix = prefix.replace(/[\\/:*?"<>|]/g, '');
  const cleanSuffix = suffix.replace(/[\\/:*?"<>|]/g, '');
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${cleanPrefix}${stamp}${cleanSuffix}.mp4`;
}

export async function loadSettings(): Promise<AppSettings> {
  const defaults = createDefaultSettings();
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;

    const validLanguage =
      typeof parsed.language === 'string' &&
      AVAILABLE_LOCALES.some((l) => l.code === parsed.language)
        ? parsed.language
        : defaults.language;

    const validTheme = THEMES.some((t) => t.id === parsed.theme)
      ? (parsed.theme as ThemeId)
      : defaults.theme;

    const validRes: ResolutionOption =
      parsed.resolution === 'original' ||
      parsed.resolution === '1080' ||
      parsed.resolution === '720' ||
      parsed.resolution === '480'
        ? parsed.resolution
        : defaults.resolution;

    const validFps: FpsOption =
      parsed.fps === 60 || parsed.fps === 30 || parsed.fps === 24 ? parsed.fps : defaults.fps;

    const validBitrate: BitrateOption =
      parsed.bitrateMbps === 0 ||
      parsed.bitrateMbps === 16 ||
      parsed.bitrateMbps === 12 ||
      parsed.bitrateMbps === 8 ||
      parsed.bitrateMbps === 4
        ? parsed.bitrateMbps
        : defaults.bitrateMbps;

    const validCountdown: CountdownOption =
      parsed.countdownSec === 0 || parsed.countdownSec === 3 || parsed.countdownSec === 5
        ? parsed.countdownSec
        : defaults.countdownSec;

    const validAudioSource: AudioSourceOption =
      parsed.defaultAudioSource === 'none' ||
      parsed.defaultAudioSource === 'mic' ||
      parsed.defaultAudioSource === 'app' ||
      parsed.defaultAudioSource === 'both'
        ? parsed.defaultAudioSource
        : typeof (parsed as { defaultMic?: unknown }).defaultMic === 'boolean'
          ? (parsed as { defaultMic: boolean }).defaultMic
            ? 'mic'
            : 'none'
          : defaults.defaultAudioSource;

    const validScope: CaptureScope =
      parsed.defaultScope === 'whole' || parsed.defaultScope === 'single'
        ? parsed.defaultScope
        : defaults.defaultScope;

    const validOpacity: BallOpacityOption =
      parsed.ballOpacity === 35 || parsed.ballOpacity === 55 || parsed.ballOpacity === 75
        ? parsed.ballOpacity
        : defaults.ballOpacity;

    return {
      language: validLanguage,
      theme: validTheme,
      resolution: validRes,
      fps: validFps,
      bitrateMbps: validBitrate,
      countdownSec: validCountdown,
      defaultAudioSource: validAudioSource,
      defaultScope: validScope,
      showFloatingBall:
        typeof parsed.showFloatingBall === 'boolean'
          ? parsed.showFloatingBall
          : defaults.showFloatingBall,
      hideBallInRecording:
        typeof parsed.hideBallInRecording === 'boolean'
          ? parsed.hideBallInRecording
          : defaults.hideBallInRecording,
      ballOpacity: validOpacity,
      showNotifications:
        typeof parsed.showNotifications === 'boolean'
          ? parsed.showNotifications
          : defaults.showNotifications,
      filePrefix: typeof parsed.filePrefix === 'string' ? parsed.filePrefix : defaults.filePrefix,
      fileSuffix: typeof parsed.fileSuffix === 'string' ? parsed.fileSuffix : defaults.fileSuffix,
      rememberHistory:
        typeof parsed.rememberHistory === 'boolean'
          ? parsed.rememberHistory
          : defaults.rememberHistory,
    };
  } catch {
    return defaults;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}
