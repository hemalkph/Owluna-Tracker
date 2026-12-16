import { SoftPress, useTravel } from '@/components/motion';
import { Plus } from 'lucide-react-native';
import { useId, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { type, useColors } from '@/lib/theme';

type DialProps = {
  size: number;
  day: number;
  length: number;
  periodDays: number;
  onPress: () => void;
};

export function CycleDial({ size, day, length, periodDays, onPress }: DialProps) {
  const c = useColors();
  const progress = Math.min(day / length, 1);
  const position = useTravel(progress, Math.max(0, progress - 0.075));
  const rotate = position.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const reverse = position.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-360deg'] });
  const radius = size * 0.445;
  const knob = Math.max(44, size * 0.19);
  return (
    <SoftPress
      role="button"
      accessibilityLabel={`Cycle day ${day}. Log today`}
      onPress={onPress}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <CycleTrack size={size} period={Math.min(periodDays / length, progress)} progress={progress}>
        <Text maxFontSizeMultiplier={1.3} style={[type.callout, { color: c.muted }]}>
          Cycle day
        </Text>
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          maxFontSizeMultiplier={1.15}
          style={[type.hero, { color: c.text, fontSize: size * 0.25, lineHeight: size * 0.28 }]}
        >
          {day}
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={[type.callout, styles.log, { color: c.accentStrong }]}>
          Log today
        </Text>
      </CycleTrack>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <Animated.View
          style={[
            styles.knob,
            c.depth.bead,
            {
              width: knob,
              height: knob,
              top: (size - knob) / 2 - radius,
              left: (size - knob) / 2,
              transform: [{ rotate: reverse }],
            },
          ]}
        >
          <View style={[styles.plus, c.depth.pearl]}>
            <Plus color={c.accentStrong} size={knob * 0.52} strokeWidth={3} />
          </View>
        </Animated.View>
      </Animated.View>
    </SoftPress>
  );
}

// Fractions of a cycle, measured clockwise from midnight. Round caps extend
// beyond each segment, so reserve their width at the break between colors.
export function CycleTrack({
  size,
  period,
  progress,
  children,
}: {
  size: number;
  period: number;
  progress: number;
  children: ReactNode;
}) {
  const c = useColors();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const center = size / 2;
  const stroke = size * 0.098;
  const radius = size * 0.445;
  const circumference = 2 * Math.PI * radius;
  const gap = (stroke * 0.78) / circumference;
  const arc = (start: number, end: number, name: string) =>
    end > start && (
      <Circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={`url(#${id}${name})`}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={[(end - start) * circumference, circumference]}
        transform={`rotate(${360 * start - 90} ${center} ${center})`}
      />
    );

  return (
    <View style={[styles.circle, c.depth.well, { width: size, height: size }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id + 'period'} x1="100%" y1="50%" x2="76%" y2="92%">
            <Stop offset="0%" stopColor={c.coral} />
            <Stop offset="100%" stopColor={c.arcEnd} />
          </LinearGradient>
          <LinearGradient id={id + 'cycle'} x1="0%" y1="50%" x2="88%" y2="70%">
            <Stop offset="0%" stopColor={c.blush} />
            <Stop offset="65%" stopColor={c.accent} />
            <Stop offset="100%" stopColor={c.arcPink} />
          </LinearGradient>
        </Defs>
        {arc(0, Math.max(0.001, period - gap), 'period')}
        {arc(period + gap, progress, 'cycle')}
      </Svg>
      <View style={[styles.circle, styles.face, c.depth.raised]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  face: { width: '74%', height: '74%', paddingHorizontal: '5%' },
  log: { fontFamily: 'NunitoSans_700Bold' },
  knob: { position: 'absolute', borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  plus: {
    width: '73%',
    height: '73%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ scale: 0.98 }] },
});
