import { StyleSheet, Text, View } from 'react-native';

interface IconProps {
  size?: number;
  color?: string;
}

export function RecordingsIcon({ size = 18, color = '#969ba5' }: IconProps) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.72,
          height: size * 0.62,
          borderRadius: 3,
          borderWidth: 1.7,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 0,
            height: 0,
            marginLeft: 1.5,
            borderTopWidth: size * 0.14,
            borderBottomWidth: size * 0.14,
            borderLeftWidth: size * 0.22,
            borderTopColor: 'transparent',
            borderBottomColor: 'transparent',
            borderLeftColor: color,
          }}
        />
      </View>
    </View>
  );
}

export function RecordTabIcon({ size = 18, color = '#4ade80' }: IconProps) {
  return (
    <View
      style={[
        styles.center,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1.8,
          borderColor: color,
        },
      ]}
    >
      <View
        style={{
          width: size * 0.44,
          height: size * 0.44,
          borderRadius: (size * 0.44) / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function SettingsIcon({ size = 18, color = '#969ba5' }: IconProps) {
  const barW = size * 0.78;
  const barH = 1.6;
  const knob = 4.5;
  return (
    <View style={[styles.slidersWrap, { width: size, height: size }]}>
      <View style={[styles.sliderRow, { width: barW }]}>
        <View style={[styles.sliderLine, { height: barH, backgroundColor: color }]} />
        <View style={[styles.sliderKnob, { width: knob, height: knob, left: '22%', backgroundColor: color }]} />
      </View>
      <View style={[styles.sliderRow, { width: barW }]}>
        <View style={[styles.sliderLine, { height: barH, backgroundColor: color }]} />
        <View style={[styles.sliderKnob, { width: knob, height: knob, left: '62%', backgroundColor: color }]} />
      </View>
      <View style={[styles.sliderRow, { width: barW }]}>
        <View style={[styles.sliderLine, { height: barH, backgroundColor: color }]} />
        <View style={[styles.sliderKnob, { width: knob, height: knob, left: '35%', backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function CheckIcon({ size = 16, color = '#4ade80' }: IconProps) {
  return (
    <Text style={{ fontSize: size, color, fontWeight: '700', lineHeight: size + 2 }}>✓</Text>
  );
}

export function MicIcon({ size = 16, color = '#4ade80' }: IconProps) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.38,
          height: size * 0.54,
          borderRadius: size * 0.2,
          borderWidth: 1.6,
          borderColor: color,
        }}
      />
      <View
        style={{
          width: size * 0.62,
          height: size * 0.2,
          borderBottomLeftRadius: size * 0.3,
          borderBottomRightRadius: size * 0.3,
          borderLeftWidth: 1.6,
          borderRightWidth: 1.6,
          borderBottomWidth: 1.6,
          borderColor: color,
          marginTop: -2,
        }}
      />
      <View style={{ width: 1.6, height: size * 0.16, backgroundColor: color }} />
    </View>
  );
}

export function MicOffIcon({ size = 16, color = '#969ba5' }: IconProps) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <MicIcon size={size} color={color} />
      <View
        style={{
          position: 'absolute',
          width: size * 0.95,
          height: 1.8,
          backgroundColor: color,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );
}

export function PlayIcon({ size = 16, color = '#4ade80' }: IconProps) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: 0,
          height: 0,
          marginLeft: 2,
          borderTopWidth: size * 0.34,
          borderBottomWidth: size * 0.34,
          borderLeftWidth: size * 0.56,
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          borderLeftColor: color,
        }}
      />
    </View>
  );
}

export function PauseIcon({ size = 16, color = '#eab308' }: IconProps) {
  const barW = Math.max(3, size * 0.22);
  const barH = size * 0.68;
  return (
    <View style={[styles.pauseWrap, { width: size, height: size }]}>
      <View style={{ width: barW, height: barH, borderRadius: 1, backgroundColor: color }} />
      <View style={{ width: barW, height: barH, borderRadius: 1, backgroundColor: color }} />
    </View>
  );
}

export function StopIcon({ size = 16, color = '#f87171' }: IconProps) {
  const box = size * 0.62;
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View style={{ width: box, height: box, borderRadius: 2, backgroundColor: color }} />
    </View>
  );
}

export function ShareIcon({ size = 16, color = '#969ba5' }: IconProps) {
  const dot = size * 0.28;
  const r = dot / 2;
  const lineLen = size * 0.63;
  const lineH = Math.max(1.6, size * 0.11);

  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      {/* Top connecting bar */}
      <View
        style={{
          position: 'absolute',
          width: lineLen,
          height: lineH,
          backgroundColor: color,
          left: size * 0.5 - lineLen / 2,
          top: size * 0.35 - lineH / 2,
          transform: [{ rotate: '-28deg' }],
        }}
      />
      {/* Bottom connecting bar */}
      <View
        style={{
          position: 'absolute',
          width: lineLen,
          height: lineH,
          backgroundColor: color,
          left: size * 0.5 - lineLen / 2,
          top: size * 0.65 - lineH / 2,
          transform: [{ rotate: '28deg' }],
        }}
      />
      {/* Left node */}
      <View
        style={{
          position: 'absolute',
          width: dot,
          height: dot,
          borderRadius: r,
          backgroundColor: color,
          left: size * 0.22 - r,
          top: size * 0.5 - r,
        }}
      />
      {/* Top-right node */}
      <View
        style={{
          position: 'absolute',
          width: dot,
          height: dot,
          borderRadius: r,
          backgroundColor: color,
          left: size * 0.78 - r,
          top: size * 0.2 - r,
        }}
      />
      {/* Bottom-right node */}
      <View
        style={{
          position: 'absolute',
          width: dot,
          height: dot,
          borderRadius: r,
          backgroundColor: color,
          left: size * 0.78 - r,
          top: size * 0.8 - r,
        }}
      />
    </View>
  );
}

export function TrashIcon({ size = 16, color = '#969ba5' }: IconProps) {
  return (
    <Text style={{ fontSize: size * 0.95, color, fontWeight: '600', lineHeight: size + 2 }}>✕</Text>
  );
}

export function HomeIcon({ size = 16, color = '#f2f3f5' }: IconProps) {
  return (
    <Text style={{ fontSize: size * 0.95, color, fontWeight: '600', lineHeight: size + 2 }}>⌂</Text>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  slidersWrap: {
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingVertical: 2,
  },
  sliderRow: {
    height: 4,
    justifyContent: 'center',
  },
  sliderLine: {
    width: '100%',
    borderRadius: 1,
  },
  sliderKnob: {
    position: 'absolute',
    borderRadius: 3,
  },
  pauseWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
});
