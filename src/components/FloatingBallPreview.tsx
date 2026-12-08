import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SPRING_SNAPPY, USE_NATIVE_DRIVER } from '../lib/anim';
import { useI18n } from '../lib/i18n';
import type { RecordingState } from '../lib/recorderBridge';
import { formatDuration } from '../lib/recordingsStore';
import type { ThemePalette } from '../lib/themes';
import { AnimatedButton } from './AnimatedButton';
import { HomeIcon, PauseIcon, PlayIcon, RecordTabIcon, StopIcon } from './Icons';

interface FloatingBallPreviewProps {
  recordingState: RecordingState;
  elapsedSec: number;
  ballOpacity: number;
  showBall: boolean;
  showNotification: boolean;
  theme: ThemePalette;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onOpenApp: () => void;
}

const BALL_SIZE = 52;
const EDGE_MARGIN = 10;

export function FloatingBallPreview({
  recordingState,
  elapsedSec,
  ballOpacity,
  showBall,
  showNotification,
  theme,
  onPause,
  onResume,
  onStop,
  onOpenApp,
}: FloatingBallPreviewProps) {
  const { t } = useI18n();
  const { width, height } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const [menuRendered, setMenuRendered] = useState(false);
  const [dockedLeft, setDockedLeft] = useState(false);

  const notifY = useRef(new Animated.Value(-20)).current;
  const notifOpacity = useRef(new Animated.Value(0)).current;
  const expandAnim = useRef(new Animated.Value(0)).current;

  const defaultX = Math.max(EDGE_MARGIN, width - BALL_SIZE - EDGE_MARGIN);
  const defaultY = Math.max(72, Math.round(height * 0.42));
  const ballPos = useRef(new Animated.ValueXY({ x: defaultX, y: defaultY })).current;
  const currentPosRef = useRef({ x: defaultX, y: defaultY });

  useEffect(() => {
    const id = ballPos.addListener((val) => {
      currentPosRef.current = val;
    });
    return () => ballPos.removeListener(id);
  }, [ballPos]);

  useEffect(() => {
    if (recordingState !== 'idle') {
      notifY.setValue(-20);
      notifOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(notifY, { toValue: 0, ...SPRING_SNAPPY }),
        Animated.timing(notifOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start();
    } else {
      setExpanded(false);
      setMenuRendered(false);
      expandAnim.setValue(0);
    }
  }, [recordingState, notifY, notifOpacity, expandAnim]);

  useEffect(() => {
    if (expanded) {
      setMenuRendered(true);
      Animated.spring(expandAnim, {
        toValue: 1,
        ...SPRING_SNAPPY,
      }).start();
    } else if (menuRendered) {
      Animated.timing(expandAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(({ finished }) => {
        if (finished) setMenuRendered(false);
      });
    }
  }, [expanded, menuRendered, expandAnim]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          ballPos.setOffset({
            x: currentPosRef.current.x,
            y: currentPosRef.current.y,
          });
          ballPos.setValue({ x: 0, y: 0 });
        },
        onPanResponderMove: Animated.event([null, { dx: ballPos.x, dy: ballPos.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: (_, gs) => {
          ballPos.flattenOffset();
          if (Math.abs(gs.dx) < 5 && Math.abs(gs.dy) < 5) {
            setExpanded((prev) => !prev);
            return;
          }
          const maxX = Math.max(EDGE_MARGIN, width - BALL_SIZE - EDGE_MARGIN);
          const minY = 64;
          const maxY = Math.max(minY, height - 130);
          const snapLeft = currentPosRef.current.x + BALL_SIZE / 2 < width / 2;
          const targetX = snapLeft ? EDGE_MARGIN : maxX;
          const targetY = Math.max(minY, Math.min(maxY, currentPosRef.current.y));
          setDockedLeft(snapLeft);

          Animated.spring(ballPos, {
            toValue: { x: targetX, y: targetY },
            damping: 22,
            stiffness: 260,
            useNativeDriver: false,
          }).start();
        },
      }),
    [ballPos, height, width],
  );

  if (recordingState === 'idle') return null;

  const isPaused = recordingState === 'paused';
  const elapsedMin = Math.floor(elapsedSec / 60);
  const formattedTime = formatDuration(elapsedSec);

  const menuScale = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1],
  });
  const menuTranslateY = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  return (
    <>
      {showNotification && (
        <Animated.View
          style={[
            styles.notifBar,
            {
              backgroundColor: theme.surface2,
              borderColor: theme.borderStrong,
              opacity: notifOpacity,
              transform: [{ translateY: notifY }],
            },
          ]}
        >
          <View style={styles.notifLeft}>
            <View
              style={[
                styles.notifDot,
                { backgroundColor: isPaused ? theme.warn : theme.danger },
              ]}
            />
            <View style={styles.notifText}>
              <Text style={[styles.notifTitle, { color: theme.text }]} numberOfLines={1}>
                {isPaused ? t('notif.pausedTitle') : t('notif.recordingTitle')}
              </Text>
              <Text style={[styles.notifBody, { color: theme.textMuted }]} numberOfLines={1}>
                {t('notif.body', { time: formattedTime, min: elapsedMin })}
              </Text>
            </View>
          </View>

          <View style={styles.notifActions}>
            <AnimatedButton
              onPress={isPaused ? onResume : onPause}
              style={[
                styles.notifBtn,
                { backgroundColor: theme.surface, borderColor: theme.borderStrong },
              ]}
            >
              <Text style={[styles.notifBtnText, { color: theme.text }]}>
                {isPaused ? t('record.resume') : t('record.pause')}
              </Text>
            </AnimatedButton>
            <AnimatedButton
              onPress={onStop}
              style={[
                styles.notifBtn,
                { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
              ]}
            >
              <Text style={[styles.notifBtnText, { color: theme.danger }]}>
                {t('bubble.stop')}
              </Text>
            </AnimatedButton>
          </View>
        </Animated.View>
      )}

      {showBall && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.ballAnchor,
            {
              alignItems: dockedLeft ? 'flex-start' : 'flex-end',
              transform: [{ translateX: ballPos.x }, { translateY: ballPos.y }],
            },
          ]}
        >
          {menuRendered && (
            <Animated.View
              style={[
                styles.bubbleColumn,
                dockedLeft ? styles.bubbleLeft : styles.bubbleRight,
                {
                  alignItems: dockedLeft ? 'flex-start' : 'flex-end',
                  opacity: expandAnim,
                  transform: [{ scale: menuScale }, { translateY: menuTranslateY }],
                },
              ]}
            >
              <AnimatedButton
                onPress={() => {
                  setExpanded(false);
                  if (isPaused) onResume();
                  else onPause();
                }}
                style={[
                  styles.bubble,
                  {
                    backgroundColor: theme.surface2,
                    borderColor: theme.borderStrong,
                  },
                ]}
              >
                {isPaused ? (
                  <PlayIcon size={14} color={theme.accentText} />
                ) : (
                  <PauseIcon size={14} color={theme.warn} />
                )}
                <Text style={[styles.bubbleLabel, { color: theme.text }]}>
                  {isPaused ? t('bubble.resume') : t('bubble.pause')}
                </Text>
              </AnimatedButton>

              <AnimatedButton
                onPress={() => {
                  setExpanded(false);
                  onStop();
                }}
                style={[
                  styles.bubble,
                  {
                    backgroundColor: theme.surface2,
                    borderColor: theme.dangerBorder,
                  },
                ]}
              >
                <StopIcon size={14} color={theme.danger} />
                <Text style={[styles.bubbleLabel, { color: theme.danger }]}>
                  {t('bubble.stop')}
                </Text>
              </AnimatedButton>

              <AnimatedButton
                onPress={() => {
                  setExpanded(false);
                  onOpenApp();
                }}
                style={[
                  styles.bubble,
                  {
                    backgroundColor: theme.surface2,
                    borderColor: theme.borderStrong,
                  },
                ]}
              >
                <HomeIcon size={14} color={theme.text} />
                <Text style={[styles.bubbleLabel, { color: theme.text }]}>
                  {t('bubble.app')}
                </Text>
              </AnimatedButton>
            </Animated.View>
          )}

          <View
            {...panResponder.panHandlers}
            accessibilityLabel="Recorder"
            style={[
              styles.sideBall,
              {
                opacity: expanded ? 0.96 : ballOpacity / 100,
                backgroundColor: theme.surface2,
                borderColor: isPaused ? theme.warn : theme.accent,
              },
            ]}
          >
            <RecordTabIcon size={20} color={isPaused ? theme.warn : theme.accentText} />
          </View>
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  notifBar: {
    marginHorizontal: 14,
    marginTop: 8,
    marginBottom: 2,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  notifDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  notifText: {
    flex: 1,
  },
  notifTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  notifBody: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  notifActions: {
    flexDirection: 'row',
    gap: 6,
  },
  notifBtn: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  notifBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  ballAnchor: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: BALL_SIZE,
    height: BALL_SIZE,
    zIndex: 50,
  },
  bubbleColumn: {
    position: 'absolute',
    bottom: BALL_SIZE + 8,
    gap: 6,
  },
  bubbleLeft: {
    left: 0,
  },
  bubbleRight: {
    right: 0,
  },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 8,
  },
  bubbleLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  sideBall: {
    width: BALL_SIZE,
    height: BALL_SIZE,
    borderRadius: BALL_SIZE / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 10,
  },
});
