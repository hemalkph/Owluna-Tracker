import { radius, spacing } from '@owluna/shared';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { type, useColors } from '@/lib/theme';

export const HOLD_MS = 900;
const native = Platform.OS !== 'web';
const tap = (style: Haptics.ImpactFeedbackStyle) => native && Haptics.impactAsync(style);

type Props = { label: string; onComplete: () => void; disabled?: boolean; busy?: boolean };

/** Sends only after a held press, so a stray tap can't send it. Screen readers send on activate. */
export function HoldButton({ label, onComplete, disabled = false, busy = false }: Props) {
  const c = useColors();
  const [fill] = useState(() => new Animated.Value(0));
  const [holding, setHolding] = useState(false);
  const beat = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inactive = disabled || busy;

  const start = () => {
    setHolding(true);
    tap(Haptics.ImpactFeedbackStyle.Soft);
    // Second half of a heartbeat partway through the hold.
    beat.current = setTimeout(() => tap(Haptics.ImpactFeedbackStyle.Soft), HOLD_MS * 0.45);
    Animated.timing(fill, {
      toValue: 1,
      duration: HOLD_MS,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: native,
    }).start(({ finished }) => {
      if (!finished) return;
      tap(Haptics.ImpactFeedbackStyle.Medium);
      onComplete();
    });
  };

  const release = () => {
    setHolding(false);
    clearTimeout(beat.current);
    fill.stopAnimation((value) => {
      if (value < 1) Animated.spring(fill, { toValue: 0, stiffness: 280, damping: 22, useNativeDriver: native }).start();
    });
  };

  return (
    <View style={{ gap: spacing[2] }}>
      <Pressable
        role="button"
        accessibilityLabel={label}
        accessibilityHint="Press and hold to send"
        accessibilityState={{ disabled: inactive, busy }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && !inactive && onComplete()}
        disabled={inactive}
        onPressIn={start}
        onPressOut={release}
        style={[styles.button, c.depth.action, disabled && { opacity: 0.55 }]}
      >
        <Animated.View
          pointerEvents="none"
          style={[styles.fill, { backgroundColor: c.accentStrong, transform: [{ scaleX: fill }] }]}
        />
        {busy ? (
          <ActivityIndicator color={c.onPrimary} />
        ) : (
          <Text style={[type.headline, { color: c.onPrimary, textAlign: 'center' }]}>{label}</Text>
        )}
      </Pressable>
      <Text style={[type.footnote, { color: c.muted, textAlign: 'center' }]}>
        {holding ? 'Keep holding…' : 'Press and hold to send'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radius.pill,
    paddingHorizontal: spacing[4],
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fill: { position: 'absolute', inset: 0, transformOrigin: 'left' },
});
