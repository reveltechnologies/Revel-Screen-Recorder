import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  PanResponder,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { AnimatedButton } from './components/AnimatedButton';
import { FloatingBallPreview } from './components/FloatingBallPreview';
import {
  PauseIcon,
  PlayIcon,
  RecordingsIcon,
  RecordTabIcon,
  SettingsIcon,
  StopIcon,
} from './components/Icons';
import { RecordingsPanel } from './components/RecordingsPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { StartRecordingModal } from './components/StartRecordingModal';
import { Toast } from './components/Toast';
import { UpdatePrompt } from './components/UpdatePrompt';
import { SPRING_GENTLE, USE_NATIVE_DRIVER } from './lib/anim';
import { I18nContext, translate, type TranslationKey } from './lib/i18n';
import {
  isNativeRecorderAvailable,
  nativeBeginRecording,
  nativeCancelPendingCapture,
  nativeCheckPermissions,
  nativeDeleteRecording,
  nativeOpenRecording,
  nativePauseRecording,
  nativeRequestPermissions,
  nativeRequestScreenCapture,
  nativeResumeRecording,
  nativeSetSystemBars,
  nativeShareRecording,
  nativeStopRecording,
  subscribeRecorderEvents,
  type RecordingState,
} from './lib/recorderBridge';
import {
  addRecording,
  clearRecordings,
  formatDuration,
  listRecordings,
  removeRecording,
  type RecordingEntry,
} from './lib/recordingsStore';
import {
  createDefaultSettings,
  formatOutputFileName,
  loadSettings,
  saveSettings,
  type AppSettings,
  type AudioSourceOption,
  type CaptureScope,
} from './lib/settingsStore';
import {
  clampProgressWithRubberBand,
  detectSwipeAxis,
  resolveSwipeTargetIndex,
} from './lib/swipeGesture';
import { getThemePalette } from './lib/themes';
import {
  checkForUpdate,
  dismissUpdate,
  isUpdateDismissed,
  openPlayStore,
  type UpdateInfo,
} from './lib/updateCheck';

type Scene = 'recordings' | 'record' | 'settings';

const SCENES: { id: Scene; labelKey: TranslationKey }[] = [
  { id: 'recordings', labelKey: 'scene.recordings' },
  { id: 'record', labelKey: 'scene.record' },
  { id: 'settings', labelKey: 'scene.settings' },
];

export default function App() {
  const { width: windowWidth } = useWindowDimensions();
  const [viewportWidth, setViewportWidth] = useState(windowWidth || 412);
  const [scene, setScene] = useState<Scene>('record');
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings());
  const [recordings, setRecordings] = useState<RecordingEntry[]>([]);
  const [setupOpen, setSetupOpen] = useState(false);
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [activeAudioSource, setActiveAudioSource] = useState<AudioSourceOption>('mic');
  const [activeScope] = useState<CaptureScope>('whole');
  const [activeFileName, setActiveFileName] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateInfo | null>(null);
  const [allPermissionsGranted, setAllPermissionsGranted] = useState(!isNativeRecorderAvailable);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const simTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const progressAnim = useRef(new Animated.Value(1)).current;
  const currentProgressRef = useRef(1);
  const dragStartIndexRef = useRef(1);
  const navStartProgressRef = useRef(1);

  const stageOpacity = useRef(new Animated.Value(1)).current;
  const stageScale = useRef(new Animated.Value(1)).current;
  const countdownPop = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const theme = useMemo(() => getThemePalette(settings.theme), [settings.theme]);

  useEffect(() => {
    nativeSetSystemBars(theme.bg, theme.isDark);
  }, [theme.bg, theme.isDark]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(settings.language, key, vars),
    [settings.language],
  );

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    const id = progressAnim.addListener(({ value }) => {
      currentProgressRef.current = value;
    });
    return () => progressAnim.removeListener(id);
  }, [progressAnim]);

  useEffect(() => {
    void loadSettings().then(setSettings);
    void listRecordings().then(setRecordings);
  }, []);

  // Check Google Play for app updates and sync Android permissions on open / foreground resume
  useEffect(() => {
    let active = true;
    const refreshPermissions = () => {
      void nativeCheckPermissions().then((status) => {
        if (active) setAllPermissionsGranted(status.allGranted);
      });
    };
    const runCheck = () => {
      refreshPermissions();
      void checkForUpdate().then((info) => {
        if (!active || !info) return;
        if (isUpdateDismissed(info.dismissKey)) return;
        setAvailableUpdate(info);
      });
    };

    runCheck();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        runCheck();
      }
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const handleChangeSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    void saveSettings(next);
  }, []);

  const animateToIndex = useCallback(
    (idx: number) => {
      Animated.spring(progressAnim, {
        toValue: idx,
        ...SPRING_GENTLE,
      }).start();
    },
    [progressAnim],
  );

  const goToScene = useCallback(
    (nextScene: Scene) => {
      const idx = SCENES.findIndex((s) => s.id === nextScene);
      setScene(nextScene);
      if (idx >= 0) {
        animateToIndex(idx);
      }
    },
    [animateToIndex],
  );

  // Smooth stage entrance on idle <-> countdown <-> recording transitions
  const stageMode = countdown !== null ? 'countdown' : recordingState === 'idle' ? 'idle' : 'active';
  useEffect(() => {
    stageOpacity.setValue(0);
    stageScale.setValue(0.96);
    Animated.parallel([
      Animated.timing(stageOpacity, {
        toValue: 1,
        duration: 170,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(stageScale, {
        toValue: 1,
        damping: 24,
        stiffness: 260,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [stageMode, stageOpacity, stageScale]);

  // Pop animation on each countdown tick
  useEffect(() => {
    if (countdown === null) return;
    countdownPop.setValue(1.22);
    Animated.spring(countdownPop, {
      toValue: 1,
      damping: 18,
      stiffness: 260,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [countdown, countdownPop]);

  // Gentle pulse on live recording dot
  useEffect(() => {
    if (recordingState === 'recording') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.3,
            duration: 750,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 750,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    }
    pulseAnim.setValue(1);
    return undefined;
  }, [recordingState, pulseAnim]);

  useEffect(() => {
    const unsub = subscribeRecorderEvents((evt) => {
      if (evt.state === 'countdown') {
        setCountdown(evt.elapsedSec > 0 ? evt.elapsedSec : null);
        setRecordingState('idle');
        return;
      }
      setCountdown(null);
      setRecordingState(evt.state);
      setElapsedSec(evt.elapsedSec);
      if (evt.state === 'idle' && evt.fileName && evt.filePath) {
        if (settings.rememberHistory) {
          const entry: RecordingEntry = {
            id: `${Date.now()}`,
            fileName: evt.fileName,
            filePath: evt.filePath,
            durationSec: evt.elapsedSec,
            sizeBytes: evt.sizeBytes ?? 0,
            resolution:
              settings.resolution === 'original' ? 'Orig' : `${settings.resolution}p`,
            fps: settings.fps,
            hasMic: activeAudioSource === 'mic' || activeAudioSource === 'both',
            scope: activeScope,
            createdAt: Date.now(),
          };
          void addRecording(entry).then(setRecordings);
        }
        notify(t('common.saved'));
      }
    });
    return unsub;
  }, [activeAudioSource, activeScope, notify, settings.fps, settings.rememberHistory, settings.resolution, t]);

  useEffect(() => {
    if (isNativeRecorderAvailable) return;
    if (recordingState === 'recording') {
      simTimerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (simTimerRef.current) {
        clearInterval(simTimerRef.current);
        simTimerRef.current = null;
      }
    };
  }, [recordingState]);

  const beginCapture = useCallback(
    async (audioSource: AudioSourceOption) => {
      const fileName = formatOutputFileName(settings.filePrefix, settings.fileSuffix);
      setActiveAudioSource(audioSource);
      setActiveFileName(fileName);
      setElapsedSec(0);

      if (isNativeRecorderAvailable) {
        try {
          const started = await nativeBeginRecording({
            audioSource,
            countdownSec: settings.countdownSec,
            scope: 'whole',
            resolution: settings.resolution,
            fps: settings.fps,
            bitrateMbps: settings.bitrateMbps,
            showFloatingBall: settings.showFloatingBall,
            hideBallInRecording: settings.hideBallInRecording,
            ballOpacity: settings.ballOpacity,
            showNotifications: settings.showNotifications,
            fileName,
            labels: {
              recordingTitle: t('notif.recordingTitle'),
              pausedTitle: t('notif.pausedTitle'),
              pause: t('bubble.pause'),
              resume: t('bubble.resume'),
              stop: t('bubble.stop'),
              openApp: t('bubble.app'),
              minUnit: settings.language === 'tr_tr' ? 'dk' : 'min',
            },
          });
          if (!started) {
            notify(t('record.permissionDenied'));
            return;
          }
          if (settings.countdownSec > 0) {
            setCountdown(settings.countdownSec);
          } else {
            setRecordingState('recording');
          }
        } catch {
          notify(t('record.permissionDenied'));
        }
      } else {
        setRecordingState('recording');
      }
    },
    [notify, settings, t],
  );

  const handleConfirmSetup = useCallback(
    async (choices: { audioSource: AudioSourceOption }) => {
      setSetupOpen(false);

      if (isNativeRecorderAvailable) {
        try {
          const consented = await nativeRequestScreenCapture();
          if (!consented) {
            notify(t('record.permissionDenied'));
            return;
          }
          // Countdown runs natively inside ScreenRecorderService so it keeps ticking
          // even if Android immediately switches to another app.
          await beginCapture(choices.audioSource);
          return;
        } catch {
          notify(t('record.permissionDenied'));
          return;
        }
      }

      if (settings.countdownSec <= 0) {
        void beginCapture(choices.audioSource);
        return;
      }

      let remaining = settings.countdownSec;
      setCountdown(remaining);
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          if (countdownTimerRef.current) {
            clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          setCountdown(null);
          void beginCapture(choices.audioSource);
        } else {
          setCountdown(remaining);
        }
      }, 1000);
    },
    [beginCapture, notify, settings.countdownSec, t],
  );

  const cancelCountdown = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
    nativeCancelPendingCapture();
    if (isNativeRecorderAvailable) {
      void nativeStopRecording();
    }
  }, []);

  // Android hardware back button QoL
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (availableUpdate !== null) {
        dismissUpdate(availableUpdate.dismissKey);
        setAvailableUpdate(null);
        return true;
      }
      if (setupOpen) {
        setSetupOpen(false);
        return true;
      }
      if (countdown !== null) {
        cancelCountdown();
        return true;
      }
      if (scene !== 'record') {
        goToScene('record');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [availableUpdate, setupOpen, countdown, cancelCountdown, scene, goToScene]);

  // PC/Web keyboard shortcuts QoL (ArrowLeft/ArrowRight to switch tabs, Escape to close)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (event.key === 'Escape') {
        if (availableUpdate !== null) {
          dismissUpdate(availableUpdate.dismissKey);
          setAvailableUpdate(null);
        } else if (setupOpen) {
          setSetupOpen(false);
        } else if (countdown !== null) {
          cancelCountdown();
        }
        return;
      }
      if (setupOpen || availableUpdate !== null) return;

      const idx = SCENES.findIndex((s) => s.id === scene);
      if (event.key === 'ArrowLeft' && idx > 0) {
        goToScene(SCENES[idx - 1].id);
      } else if (event.key === 'ArrowRight' && idx < SCENES.length - 1) {
        goToScene(SCENES[idx + 1].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [availableUpdate, setupOpen, countdown, cancelCountdown, scene, goToScene]);

  const handlePause = useCallback(async () => {
    await nativePauseRecording();
    setRecordingState('paused');
  }, []);

  const handleResume = useCallback(async () => {
    await nativeResumeRecording();
    setRecordingState('recording');
  }, []);

  const handleStop = useCallback(async () => {
    const duration = elapsedSec;
    const saved = await nativeStopRecording();
    setRecordingState('idle');
    setElapsedSec(0);

    if (!isNativeRecorderAvailable) {
      const fileName = activeFileName || formatOutputFileName(settings.filePrefix, settings.fileSuffix);
      if (settings.rememberHistory) {
        const entry: RecordingEntry = {
          id: `${Date.now()}`,
          fileName,
          filePath: `Movies/RevelScreenRecorder/${fileName}`,
          durationSec: Math.max(1, duration),
          sizeBytes: Math.max(1, duration) * (settings.bitrateMbps || 8) * 125_000,
          resolution: settings.resolution === 'original' ? 'Orig' : `${settings.resolution}p`,
          fps: settings.fps,
          hasMic: activeAudioSource === 'mic' || activeAudioSource === 'both',
          scope: activeScope,
          createdAt: Date.now(),
        };
        const updated = await addRecording(entry);
        setRecordings(updated);
      }
      notify(t('common.saved'));
    } else if (saved && settings.rememberHistory) {
      const entry: RecordingEntry = {
        id: `${Date.now()}`,
        fileName: saved.fileName,
        filePath: saved.filePath,
        durationSec: saved.durationSec,
        sizeBytes: saved.sizeBytes,
        resolution: settings.resolution === 'original' ? 'Orig' : `${settings.resolution}p`,
        fps: settings.fps,
        hasMic: activeAudioSource === 'mic' || activeAudioSource === 'both',
        scope: activeScope,
        createdAt: Date.now(),
      };
      const updated = await addRecording(entry);
      setRecordings(updated);
      notify(t('common.saved'));
    }
  }, [activeFileName, activeAudioSource, activeScope, elapsedSec, notify, settings, t]);

  const handlePlayEntry = useCallback(async (entry: RecordingEntry) => {
    if (isNativeRecorderAvailable) {
      await nativeOpenRecording(entry.filePath);
    }
  }, []);

  const handleShareEntry = useCallback(async (entry: RecordingEntry) => {
    if (isNativeRecorderAvailable) {
      await nativeShareRecording(entry.filePath);
    }
  }, []);

  const handleDeleteEntry = useCallback(async (entry: RecordingEntry) => {
    if (isNativeRecorderAvailable) {
      await nativeDeleteRecording(entry.filePath);
    }
    const next = await removeRecording(entry.id);
    setRecordings(next);
  }, []);

  const handleClearRecordings = useCallback(async () => {
    await clearRecordings();
    setRecordings([]);
  }, []);

  // Horizontal swipe pager PanResponder
  const pagerPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) => {
          if (setupOpen || availableUpdate !== null || viewportWidth <= 0) return false;
          return detectSwipeAxis(gs.dx, gs.dy) === 'x';
        },
        onPanResponderGrant: () => {
          progressAnim.stopAnimation((val) => {
            dragStartIndexRef.current = Math.max(
              0,
              Math.min(SCENES.length - 1, Math.round(val)),
            );
          });
        },
        onPanResponderMove: (_, gs) => {
          const raw = dragStartIndexRef.current - gs.dx / viewportWidth;
          progressAnim.setValue(clampProgressWithRubberBand(raw, SCENES.length));
        },
        onPanResponderRelease: (_, gs) => {
          const targetIdx = resolveSwipeTargetIndex({
            startIndex: dragStartIndexRef.current,
            currentProgress: currentProgressRef.current,
            vx: gs.vx,
            sceneCount: SCENES.length,
          });
          setScene(SCENES[targetIdx].id);
          animateToIndex(targetIdx);
        },
        onPanResponderTerminate: () => {
          const targetIdx = Math.max(
            0,
            Math.min(SCENES.length - 1, Math.round(currentProgressRef.current)),
          );
          setScene(SCENES[targetIdx].id);
          animateToIndex(targetIdx);
        },
      }),
    [setupOpen, availableUpdate, viewportWidth, progressAnim, animateToIndex],
  );

  // Scrubbable bottom nav PanResponder
  const navPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) =>
          viewportWidth > 0 && Math.abs(gs.dx) > 6 && Math.abs(gs.dx) > Math.abs(gs.dy),
        onPanResponderGrant: () => {
          navStartProgressRef.current = currentProgressRef.current;
        },
        onPanResponderMove: (_, gs) => {
          const tabWidth = viewportWidth / SCENES.length;
          if (tabWidth <= 0) return;
          const next = Math.max(
            0,
            Math.min(SCENES.length - 1, navStartProgressRef.current + gs.dx / tabWidth),
          );
          progressAnim.setValue(next);
        },
        onPanResponderRelease: () => {
          const targetIdx = Math.max(
            0,
            Math.min(SCENES.length - 1, Math.round(currentProgressRef.current)),
          );
          setScene(SCENES[targetIdx].id);
          animateToIndex(targetIdx);
        },
        onPanResponderTerminate: () => {
          const targetIdx = Math.max(
            0,
            Math.min(SCENES.length - 1, Math.round(currentProgressRef.current)),
          );
          setScene(SCENES[targetIdx].id);
          animateToIndex(targetIdx);
        },
      }),
    [viewportWidth, progressAnim, animateToIndex],
  );

  const trackTranslateX = Animated.multiply(progressAnim, -viewportWidth);
  const indicatorTranslateX = progressAnim.interpolate({
    inputRange: [0, SCENES.length - 1],
    outputRange: [0, (viewportWidth * (SCENES.length - 1)) / SCENES.length],
    extrapolate: 'clamp',
  });

  const resSummary =
    settings.resolution === 'original' ? t('settings.resolution.original') : `${settings.resolution}p`;

  return (
    <I18nContext.Provider value={{ locale: settings.language, t }}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} />

        {!isNativeRecorderAvailable && (
          <FloatingBallPreview
            recordingState={recordingState}
            elapsedSec={elapsedSec}
            ballOpacity={settings.ballOpacity}
            showBall={settings.showFloatingBall}
            showNotification={settings.showNotifications}
            theme={theme}
            onPause={() => void handlePause()}
            onResume={() => void handleResume()}
            onStop={() => void handleStop()}
            onOpenApp={() => goToScene('record')}
          />
        )}

        <View
          style={styles.viewport}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && w !== viewportWidth) {
              setViewportWidth(w);
            }
          }}
          {...pagerPanResponder.panHandlers}
        >
          <Animated.View
            style={[
              styles.track,
              {
                width: viewportWidth * SCENES.length,
                transform: [{ translateX: trackTranslateX }],
              },
            ]}
          >
            {/* Pane 0: Recordings */}
            <View style={[styles.pane, { width: viewportWidth }]}>
              <RecordingsPanel
                entries={recordings}
                theme={theme}
                onPlay={(e) => void handlePlayEntry(e)}
                onShare={(e) => void handleShareEntry(e)}
                onDelete={(e) => void handleDeleteEntry(e)}
                onClear={() => void handleClearRecordings()}
              />
            </View>

            {/* Pane 1: Record */}
            <View style={[styles.pane, { width: viewportWidth }]}>
              <View style={styles.recordContainer}>
                <Animated.View
                  style={[
                    styles.recordStage,
                    {
                      opacity: stageOpacity,
                      transform: [{ scale: stageScale }],
                    },
                  ]}
                >
                  {countdown !== null ? (
                    <>
                      <Animated.Text
                        style={[
                          styles.countdownNum,
                          {
                            color: theme.text,
                            transform: [{ scale: countdownPop }],
                          },
                        ]}
                      >
                        {countdown}
                      </Animated.Text>
                      <AnimatedButton
                        onPress={cancelCountdown}
                        style={[
                          styles.compactBtn,
                          {
                            backgroundColor: theme.surface,
                            borderColor: theme.borderStrong,
                          },
                        ]}
                      >
                        <Text style={[styles.compactBtnText, { color: theme.text }]}>
                          {t('common.cancel')}
                        </Text>
                      </AnimatedButton>
                    </>
                  ) : recordingState === 'idle' ? (
                    <>
                      <View style={[styles.circleIcon, { backgroundColor: theme.surface }]}>
                        <RecordTabIcon size={22} color={theme.textMuted} />
                      </View>
                      <AnimatedButton
                        onPress={() => {
                          if (!allPermissionsGranted) {
                            void nativeRequestPermissions().then(() =>
                              nativeCheckPermissions().then((s) =>
                                setAllPermissionsGranted(s.allGranted),
                              ),
                            );
                          } else {
                            setSetupOpen(true);
                          }
                        }}
                        style={[
                          styles.startBtn,
                          {
                            backgroundColor: allPermissionsGranted ? theme.surface : theme.accent,
                            borderColor: allPermissionsGranted ? theme.borderStrong : theme.accent,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.startBtnText,
                            { color: allPermissionsGranted ? theme.text : '#ffffff' },
                          ]}
                        >
                          {allPermissionsGranted ? t('record.start') : t('record.givePermission')}
                        </Text>
                      </AnimatedButton>
                      <Text style={[styles.metaLine, { color: theme.textMuted }]}>
                        {resSummary} · {settings.fps} fps
                      </Text>
                    </>
                  ) : (
                    <>
                      <View style={styles.statusRow}>
                        <Animated.View
                          style={[
                            styles.liveDot,
                            {
                              opacity: recordingState === 'recording' ? pulseAnim : 1,
                              backgroundColor:
                                recordingState === 'paused' ? theme.warn : theme.danger,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusLabel,
                            {
                              color: recordingState === 'paused' ? theme.warn : theme.danger,
                            },
                          ]}
                        >
                          {recordingState === 'paused'
                            ? t('record.paused')
                            : t('record.recording')}
                        </Text>
                      </View>

                      <Text style={[styles.timerText, { color: theme.text }]}>
                        {formatDuration(elapsedSec)}
                      </Text>

                      <Text style={[styles.metaLine, { color: theme.textMuted }]}>
                        {t(`audio.${activeAudioSource}`)}
                      </Text>

                      <View style={styles.liveActionRow}>
                        <AnimatedButton
                          onPress={() =>
                            void (recordingState === 'paused' ? handleResume() : handlePause())
                          }
                          style={[
                            styles.actionBtn,
                            {
                              backgroundColor: theme.surface,
                              borderColor: theme.borderStrong,
                            },
                          ]}
                        >
                          {recordingState === 'paused' ? (
                            <PlayIcon size={14} color={theme.accentText} />
                          ) : (
                            <PauseIcon size={14} color={theme.warn} />
                          )}
                          <Text style={[styles.compactBtnText, { color: theme.text }]}>
                            {recordingState === 'paused'
                              ? t('record.resume')
                              : t('record.pause')}
                          </Text>
                        </AnimatedButton>

                        <AnimatedButton
                          onPress={() => void handleStop()}
                          style={[
                            styles.actionBtn,
                            {
                              backgroundColor: theme.dangerSoft,
                              borderColor: theme.dangerBorder,
                            },
                          ]}
                        >
                          <StopIcon size={14} color={theme.danger} />
                          <Text style={[styles.stopBtnText, { color: theme.danger }]}>
                            {t('record.stop')}
                          </Text>
                        </AnimatedButton>
                      </View>
                    </>
                  )}
                </Animated.View>

                {settings.rememberHistory && recordings.length > 0 && (
                  <RecordingsPanel
                    entries={recordings.slice(0, 4)}
                    theme={theme}
                    compact
                    title={t('common.recent')}
                    onPlay={(e) => void handlePlayEntry(e)}
                    onShare={(e) => void handleShareEntry(e)}
                    onDelete={(e) => void handleDeleteEntry(e)}
                    onClear={() => void handleClearRecordings()}
                  />
                )}
              </View>
            </View>

            {/* Pane 2: Settings */}
            <View style={[styles.pane, { width: viewportWidth }]}>
              <SettingsPanel
                settings={settings}
                theme={theme}
                recordingsCount={recordings.length}
                onChangeSettings={handleChangeSettings}
                onClearHistory={() => void handleClearRecordings()}
              />
            </View>
          </Animated.View>
        </View>

        <Toast message={toast} theme={theme} />

        <View
          {...navPanResponder.panHandlers}
          style={[
            styles.bottomNav,
            {
              backgroundColor: theme.surface,
              borderTopColor: theme.border,
            },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              styles.tabIndicator,
              {
                width: viewportWidth / SCENES.length,
                backgroundColor: theme.accent,
                transform: [{ translateX: indicatorTranslateX }],
              },
            ]}
          />
          {SCENES.map((item) => {
            const active = scene === item.id;
            const color = active ? theme.accentText : theme.textMuted;
            return (
              <Pressable
                key={item.id}
                onPress={() => goToScene(item.id)}
                style={styles.tabBtn}
              >
                {item.id === 'recordings' && <RecordingsIcon size={18} color={color} />}
                {item.id === 'record' && <RecordTabIcon size={18} color={color} />}
                {item.id === 'settings' && <SettingsIcon size={18} color={color} />}
                <Text style={[styles.tabLabel, { color }]}>{t(item.labelKey)}</Text>
              </Pressable>
            );
          })}
        </View>

        <StartRecordingModal
          visible={setupOpen}
          defaultAudioSource={settings.defaultAudioSource}
          theme={theme}
          onCancel={() => setSetupOpen(false)}
          onConfirm={(choices) => void handleConfirmSetup(choices)}
        />

        <UpdatePrompt
          visible={availableUpdate !== null}
          theme={theme}
          onDismiss={() => {
            if (availableUpdate) dismissUpdate(availableUpdate.dismissKey);
            setAvailableUpdate(null);
          }}
          onUpdate={() => {
            if (availableUpdate) dismissUpdate(availableUpdate.dismissKey);
            setAvailableUpdate(null);
            void openPlayStore();
          }}
        />
      </SafeAreaView>
    </I18nContext.Provider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  viewport: {
    flex: 1,
    overflow: 'hidden',
  },
  track: {
    flex: 1,
    flexDirection: 'row',
  },
  pane: {
    height: '100%',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  recordContainer: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 16,
  },
  recordStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  circleIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtn: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  startBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
  metaLine: {
    fontSize: 12,
  },
  countdownNum: {
    fontSize: 48,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  compactBtn: {
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  timerText: {
    fontSize: 42,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  liveActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  actionBtn: {
    minWidth: 110,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  stopBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    position: 'relative',
    paddingBottom: 4,
  },
  tabIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: 2,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 9,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
});
