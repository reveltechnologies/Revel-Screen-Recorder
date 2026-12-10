import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SPRING_SNAPPY, USE_NATIVE_DRIVER } from '../lib/anim';
import { useI18n } from '../lib/i18n';
import type { AudioSourceOption } from '../lib/settingsStore';
import type { ThemePalette } from '../lib/themes';
import { AnimatedButton } from './AnimatedButton';
import { SegmentedControl } from './SegmentedControl';

interface StartRecordingModalProps {
  visible: boolean;
  defaultAudioSource: AudioSourceOption;
  theme: ThemePalette;
  onCancel: () => void;
  onConfirm: (choices: { audioSource: AudioSourceOption }) => void;
}

export function StartRecordingModal({
  visible,
  defaultAudioSource,
  theme,
  onCancel,
  onConfirm,
}: StartRecordingModalProps) {
  const { t } = useI18n();
  const [rendered, setRendered] = useState(visible);
  const [audioSource, setAudioSource] = useState<AudioSourceOption>(defaultAudioSource);

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.94)).current;
  const cardTranslateY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    if (visible) {
      setAudioSource(defaultAudioSource);
      setRendered(true);
      backdropOpacity.setValue(0);
      cardScale.setValue(0.94);
      cardTranslateY.setValue(16);

      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(cardScale, {
          toValue: 1,
          ...SPRING_SNAPPY,
        }),
        Animated.spring(cardTranslateY, {
          toValue: 0,
          ...SPRING_SNAPPY,
        }),
      ]).start();
    } else if (rendered) {
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 160,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(cardScale, {
          toValue: 0.95,
          duration: 160,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(cardTranslateY, {
          toValue: 12,
          duration: 160,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [visible, defaultAudioSource, rendered, backdropOpacity, cardScale, cardTranslateY]);

  if (!rendered) return null;

  const audioOptions: { id: AudioSourceOption; label: string }[] = [
    { id: 'none', label: t('audio.none') },
    { id: 'mic', label: t('audio.mic') },
    { id: 'app', label: t('audio.app') },
    { id: 'both', label: t('audio.both') },
  ];

  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={onCancel}>
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <Pressable style={styles.backdropPress} onPress={onCancel}>
          <Animated.View
            style={[
              styles.cardWrap,
              {
                transform: [{ scale: cardScale }, { translateY: cardTranslateY }],
              },
            ]}
          >
            <Pressable
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderStrong,
                },
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.block}>
                <Text style={[styles.sectionHead, { color: theme.textMuted }]}>
                  {t('audio.label')}
                </Text>
                <SegmentedControl
                  options={audioOptions}
                  value={audioSource}
                  onChange={setAudioSource}
                  theme={theme}
                  surfaceBg={theme.surface2}
                  activeBg={theme.bg}
                />
              </View>

              <View style={styles.actions}>
                <AnimatedButton
                  onPress={onCancel}
                  containerStyle={styles.flexBtn}
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: theme.bg,
                      borderColor: theme.borderStrong,
                    },
                  ]}
                >
                  <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
                    {t('common.cancel')}
                  </Text>
                </AnimatedButton>
                <AnimatedButton
                  onPress={() => onConfirm({ audioSource })}
                  containerStyle={styles.flexBtn}
                  style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={styles.primaryBtnText}>{t('modal.start')}</Text>
                </AnimatedButton>
              </View>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  },
  backdropPress: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  cardWrap: {
    width: '100%',
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 16,
  },
  block: {
    gap: 8,
  },
  sectionHead: {
    fontSize: 12,
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  flexBtn: {
    flex: 1,
  },
  primaryBtn: {
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryBtn: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
