import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import type { CaptureScope, ResolutionOption } from './settingsStore';

export type RecordingState = 'idle' | 'recording' | 'paused';

export interface StartRecordingConfig {
  recordMic: boolean;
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
  startRecording(config: StartRecordingConfig): Promise<boolean>;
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

export async function nativeStartRecording(config: StartRecordingConfig): Promise<boolean> {
  if (!nativeModule) return true;
  return nativeModule.startRecording(config);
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
