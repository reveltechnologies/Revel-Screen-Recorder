import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SPRING_SNAPPY, USE_NATIVE_DRIVER } from '../lib/anim';
import { useI18n } from '../lib/i18n';
import type { ThemePalette } from '../lib/themes';
import { AnimatedButton } from './AnimatedButton';

interface UpdatePromptProps {
  visible: boolean;
  theme: ThemePalette;
  onDismiss: () => void;
  onUpdate: () => void;
}

export function UpdatePrompt({ visible, theme, onDismiss, onUpdate }: UpdatePromptProps) {
  const { t } = useI18n();
  const [rendered, setRendered] = useState(visible);

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.94)).current;
  const cardTranslateY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    if (visible) {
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
  }, [visible, rendered, backdropOpacity, cardScale, cardTranslateY]);

  if (!rendered) return null;

  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={onDismiss}>
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <Pressable style={styles.backdropPress} onPress={onDismiss}>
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
              <Text style={[styles.title, { color: theme.text }]}>{t('update.title')}</Text>
              <Text style={[styles.message, { color: theme.textMuted }]}>
                {t('update.message')}
              </Text>

              <View style={styles.actions}>
                <AnimatedButton
                  onPress={onDismiss}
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
                    {t('update.notNow')}
                  </Text>
                </AnimatedButton>
                <AnimatedButton
                  onPress={onUpdate}
                  containerStyle={styles.flexBtn}
                  style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={styles.primaryBtnText}>{t('update.action')}</Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
  },
  backdropPress: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  cardWrap: {
    width: '100%',
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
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
