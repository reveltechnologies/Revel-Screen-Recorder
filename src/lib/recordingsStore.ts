import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CaptureScope } from './settingsStore';

export interface RecordingEntry {
  id: string;
  fileName: string;
  filePath: string;
  durationSec: number;
  sizeBytes: number;
  resolution: string;
  fps: number;
  hasMic: boolean;
  scope: CaptureScope;
  createdAt: number;
}

const STORAGE_KEY = 'rsr.recordings.v1';
const MAX_ENTRIES = 50;

export function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export async function listRecordings(): Promise<RecordingEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecordingEntry[]) : [];
  } catch {
    return [];
  }
}

export async function addRecording(entry: RecordingEntry): Promise<RecordingEntry[]> {
  const existing = await listRecordings();
  const next = [
    entry,
    ...existing.filter(
      (item) =>
        item.id !== entry.id &&
        item.filePath !== entry.filePath &&
        item.fileName !== entry.fileName,
    ),
  ].slice(0, MAX_ENTRIES);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export async function removeRecording(id: string): Promise<RecordingEntry[]> {
  const existing = await listRecordings();
  const next = existing.filter((item) => item.id !== id);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export async function clearRecordings(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
