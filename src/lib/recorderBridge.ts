import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import type { AudioSourceOption, CaptureScope, ResolutionOption } from './settingsStore';

export type RecordingState = 'idle' | 'countdown' | 'recording' | 'paused';

export interface PermissionsStatus {
  microphone: boolean;
  notifications: boolean;
  overlay: boolean;
  allGranted: boolean;
}

export interface StartRecordingConfig {
  audioSource: AudioSourceOption;
  countdownSec: number;
  scope: CaptureScope;
  resolution: ResolutionOption;
  fps: number;
  bitrateMbps: number;
  showFloatingBall: boolean;
  hideBallInRecording: boolean;
  ballOpacity: number;
  showNotifications: boolean;
  fileName: string;
  labels: {
    recordingTitle: string;
    pausedTitle: string;
    pause: string;
    resume: string;
    stop: string;
    openApp: string;
    minUnit: string;
  };
}

export interface RecorderStateEvent {
  state: RecordingState;
  elapsedSec: number;
  fileName?: string;
  filePath?: string;
  sizeBytes?: number;
}

interface NativeRecorderSpec {
  checkPermissions(): Promise<PermissionsStatus>;
  requestPermissions(): Promise<boolean>;
  requestScreenCapture(): Promise<boolean>;
  cancelPendingCapture(): void;
  beginRecording(config: StartRecordingConfig): Promise<boolean>;
  pauseRecording(): Promise<void>;
  resumeRecording(): Promise<void>;
  stopRecording(): Promise<{
    fileName: string;
    filePath: string;
    sizeBytes: number;
    durationSec: number;
  } | null>;
  openRecordingFile(filePath: string): Promise<void>;
  shareRecordingFile(filePath: string): Promise<void>;
  deleteRecordingFile(filePath: string): Promise<boolean>;
  getStatus(): Promise<RecorderStateEvent>;
  setSystemBars?(bgHex: string, isDark: boolean): void;
}

const nativeModule: NativeRecorderSpec | undefined =
  Platform.OS === 'android'
    ? (NativeModules.RevelScreenRecorder as NativeRecorderSpec | undefined)
    : undefined;

export const isNativeRecorderAvailable = Boolean(nativeModule);

export function subscribeRecorderEvents(
  listener: (event: RecorderStateEvent) => void,
): () => void {
  if (!nativeModule) return () => {};
  const emitter = new NativeEventEmitter(NativeModules.RevelScreenRecorder);
  const sub = emitter.addListener('RevelRecorderState', (raw: unknown) => {
    listener(raw as RecorderStateEvent);
  });
  return () => sub.remove();
}

export async function nativeCheckPermissions(): Promise<PermissionsStatus> {
  if (!nativeModule) {
    return { microphone: true, notifications: true, overlay: true, allGranted: true };
  }
  return nativeModule.checkPermissions();
}

export async function nativeRequestPermissions(): Promise<boolean> {
  if (!nativeModule) return true;
  return nativeModule.requestPermissions();
}

export async function nativeRequestScreenCapture(): Promise<boolean> {
  if (!nativeModule) return true;
  return nativeModule.requestScreenCapture();
}

export function nativeCancelPendingCapture(): void {
  nativeModule?.cancelPendingCapture();
}

export async function nativeBeginRecording(config: StartRecordingConfig): Promise<boolean> {
  if (!nativeModule) return true;
  return nativeModule.beginRecording(config);
}

export async function nativePauseRecording(): Promise<void> {
  if (!nativeModule) return;
  await nativeModule.pauseRecording();
}

export async function nativeResumeRecording(): Promise<void> {
  if (!nativeModule) return;
  await nativeModule.resumeRecording();
}

export async function nativeStopRecording() {
  if (!nativeModule) return null;
  return nativeModule.stopRecording();
}

export async function nativeOpenRecording(filePath: string): Promise<void> {
  if (!nativeModule) return;
  await nativeModule.openRecordingFile(filePath);
}

export async function nativeShareRecording(filePath: string): Promise<void> {
  if (!nativeModule) return;
  await nativeModule.shareRecordingFile(filePath);
}

export async function nativeDeleteRecording(filePath: string): Promise<void> {
  if (!nativeModule) return;
  await nativeModule.deleteRecordingFile(filePath);
}

export function nativeSetSystemBars(bgHex: string, isDark: boolean): void {
  nativeModule?.setSystemBars?.(bgHex, isDark);
}
