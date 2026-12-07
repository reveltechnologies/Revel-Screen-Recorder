import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { SPRING_SNAPPY, USE_NATIVE_DRIVER } from '../lib/anim';
import type { ThemePalette } from '../lib/themes';

interface ToastProps {
  message: string | null;
  theme: ThemePalette;
}

export function Toast({ message, theme }: ToastProps) {
  const [displayed, setDisplayed] = useState<string | null>(message);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    if (message) {
      setDisplayed(message);
      opacity.setValue(0);
      translateY.setValue(12);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 160,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          ...SPRING_SNAPPY,
        }),
      ]).start();
    } else if (displayed) {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(translateY, {
          toValue: 10,
          duration: 180,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start(({ finished }) => {
        if (finished) setDisplayed(null);
      });
    }
  }, [message, displayed, opacity, translateY]);

  if (!displayed) return null;

  return (
    <View pointerEvents="none" style={styles.wrapper}>
      <Animated.View
        style={[
          styles.pill,
          {
            backgroundColor: theme.surface2,
            borderColor: theme.borderStrong,
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <Text style={[styles.text, { color: theme.text }]} numberOfLines={2}>
          {displayed}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 70,
    alignItems: 'center',
    zIndex: 40,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  text: {
    fontSize: 12,
    fontWeight: '500',
  },
});
