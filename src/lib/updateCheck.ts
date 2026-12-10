import { Linking, NativeModules, Platform } from 'react-native';

export const APP_VERSION = '0.1.1-alpha.1';
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=net.reveltechnologies.revelscreenrecorder';

const DISMISSED_KEY = 'revel.rsr.updateDismissed.v1';

let sessionDismissedKey: string | null = null;

export interface PlayUpdateCheckResult {
  updateAvailable: boolean;
  availableVersionCode?: number;
}

interface PlayUpdateNativeSpec {
  checkForUpdate(): Promise<PlayUpdateCheckResult>;
  openStoreListing(): Promise<void>;
}

export interface UpdateInfo {
  dismissKey: string;
  availableVersionCode: number | null;
  storeUrl: string;
}

export function isUpdateDismissed(key: string): boolean {
  if (sessionDismissedKey === key) return true;
  if (Platform.OS === 'web') {
    try {
      return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(DISMISSED_KEY) === key;
    } catch {
      return false;
    }
  }
  return false;
}

export function dismissUpdate(key: string): void {
  sessionDismissedKey = key;
  if (Platform.OS === 'web') {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(DISMISSED_KEY, key);
      }
    } catch {
      // Ignore storage errors
    }
  }
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (Platform.OS !== 'android') return null;
  const plugin = NativeModules.PlayUpdate as PlayUpdateNativeSpec | undefined;
  if (!plugin) return null;

  try {
    const res = await plugin.checkForUpdate();
    if (!res?.updateAvailable) return null;

    const code =
      typeof res.availableVersionCode === 'number' &&
      Number.isFinite(res.availableVersionCode) &&
      res.availableVersionCode > 0
        ? res.availableVersionCode
        : null;

    return {
      dismissKey: code !== null ? String(code) : 'available',
      availableVersionCode: code,
      storeUrl: PLAY_STORE_URL,
    };
  } catch {
    return null;
  }
}

export async function openPlayStore(): Promise<void> {
  if (Platform.OS === 'android') {
    const plugin = NativeModules.PlayUpdate as PlayUpdateNativeSpec | undefined;
    if (plugin) {
      try {
        await plugin.openStoreListing();
        return;
      } catch {
        // Fall back to opening web URL below
      }
    }
  }
  try {
    await Linking.openURL(PLAY_STORE_URL);
  } catch {
    // Ignore if no browser can handle the URL
  }
}
