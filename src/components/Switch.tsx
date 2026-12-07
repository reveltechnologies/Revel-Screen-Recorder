import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { SPRING_SNAPPY, USE_NATIVE_DRIVER } from '../lib/anim';
import type { ThemePalette } from '../lib/themes';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  theme: ThemePalette;
  accessibilityLabel?: string;
}

export function Switch({ checked, onChange, theme, accessibilityLabel }: SwitchProps) {
  const thumbX = useRef(new Animated.Value(checked ? 16 : 0)).current;
  const thumbScale = useRef(new Animated.Value(1)).current;
  const trackProgress = useRef(new Animated.Value(checked ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(thumbX, {
      toValue: checked ? 16 : 0,
      ...SPRING_SNAPPY,
    }).start();

    Animated.timing(trackProgress, {
      toValue: checked ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [checked, thumbX, trackProgress]);

  const trackColor = trackProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.borderStrong, theme.accent],
  });

  const handlePressIn = () => {
    Animated.spring(thumbScale, {
      toValue: 0.92,
      stiffness: 400,
      damping: 25,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(thumbScale, {
      toValue: 1,
      stiffness: 320,
      damping: 22,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <Animated.View style={[styles.track, { backgroundColor: trackColor }]}>
        <Animated.View
          style={[
            styles.thumb,
            {
              transform: [{ translateX: thumbX }, { scale: thumbScale }],
            },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 36,
    height: 20,
    borderRadius: 10,
    padding: 2,
    justifyContent: 'center',
  },
  thumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
});
