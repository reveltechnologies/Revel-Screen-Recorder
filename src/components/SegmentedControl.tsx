import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { SPRING_SNAPPY } from '../lib/anim';
import type { ThemePalette } from '../lib/themes';

export interface SegmentedOption<T extends string | number> {
  id: T;
  label: string;
}

interface SegmentedControlProps<T extends string | number> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (val: T) => void;
  theme: ThemePalette;
  compact?: boolean;
  size?: 'sm' | 'md';
  surfaceBg?: string;
  activeBg?: string;
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  theme,
  compact = false,
  size = 'sm',
  surfaceBg,
  activeBg,
}: SegmentedControlProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((opt) => opt.id === value),
  );
  const [containerWidth, setContainerWidth] = useState(0);
  const thumbX = useRef(new Animated.Value(0)).current;
  const hasMeasured = useRef(false);

  const innerWidth = Math.max(0, containerWidth - 4);
  const tabWidth = options.length > 0 ? innerWidth / options.length : 0;

  useEffect(() => {
    if (tabWidth <= 0) return;
    const targetX = activeIndex * tabWidth;
    if (!hasMeasured.current) {
      hasMeasured.current = true;
      thumbX.setValue(targetX);
      return;
    }
    Animated.spring(thumbX, {
      toValue: targetX,
      ...SPRING_SNAPPY,
    }).start();
  }, [activeIndex, tabWidth, thumbX]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const w = event.nativeEvent.layout.width;
    if (w !== containerWidth) {
      setContainerWidth(w);
    }
  };

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.container,
        compact && styles.containerCompact,
        {
          backgroundColor: surfaceBg ?? theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      {tabWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              width: tabWidth,
              backgroundColor: activeBg ?? theme.bg,
              transform: [{ translateX: thumbX }],
            },
          ]}
        />
      )}

      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <Pressable
            key={String(opt.id)}
            onPress={() => onChange(opt.id)}
            style={[
              styles.tab,
              compact ? styles.tabCompact : styles.tabFlex,
              size === 'md' ? styles.tabMd : styles.tabSm,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                size === 'md' ? styles.labelMd : styles.labelSm,
                { color: active ? theme.text : theme.textMuted },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    padding: 2,
    position: 'relative',
    overflow: 'hidden',
  },
  containerCompact: {
    alignSelf: 'flex-start',
  },
  thumb: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 2,
    borderRadius: 6,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  tabFlex: {
    flex: 1,
  },
  tabCompact: {
    minWidth: 46,
    paddingHorizontal: 8,
  },
  tabSm: {
    paddingVertical: 6,
  },
  tabMd: {
    paddingVertical: 8,
  },
  labelSm: {
    fontSize: 12,
    fontWeight: '500',
  },
  labelMd: {
    fontSize: 14,
    fontWeight: '500',
  },
});
