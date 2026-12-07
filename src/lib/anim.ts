import { Platform } from 'react-native';

export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export const SPRING_SNAPPY = {
  damping: 24,
  stiffness: 280,
  mass: 0.85,
  useNativeDriver: USE_NATIVE_DRIVER,
} as const;

export const SPRING_GENTLE = {
  damping: 22,
  stiffness: 210,
  mass: 0.9,
  useNativeDriver: USE_NATIVE_DRIVER,
} as const;
