import { useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, type PressableProps, type ViewStyle } from 'react-native';

import { ThemeContext } from '@/lib/preferences';

const Tap = Animated.createAnimatedComponent(Pressable);
const native = Platform.OS !== 'web';

export function SoftPress({ style, onPressIn, onPressOut, ...props }: PressableProps) {
  const { reduced } = useContext(ThemeContext);
  const [pressed, setPressed] = useState(false);
  const [scale] = useState(() => new Animated.Value(1));
  const change = (down: boolean) => {
    setPressed(down);
    if (reduced) return;
    if (down) {
      Animated.timing(scale, {
        toValue: 0.96,
        duration: 75,
        easing: Easing.out(Easing.quad),
        useNativeDriver: native,
      }).start();
      return;
    }
    Animated.spring(scale, {
      toValue: 1,
      damping: 22,
      stiffness: 280,
      mass: 1,
      useNativeDriver: native,
    }).start();
  };
  return (
    <Tap
      {...props}
      onPressIn={(e) => {
        change(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        change(false);
        onPressOut?.(e);
      }}
      style={[
        typeof style === 'function' ? style({ pressed, hovered: false }) : style,
        reduced ? pressed && { opacity: 0.78 } : { transform: [{ scale }] },
      ]}
    />
  );
}

export function Reveal({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { reduced } = useContext(ThemeContext);
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) return progress.setValue(1);
    const motion = Animated.timing(progress, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    });
    motion.start();
    return () => motion.stop();
  }, [progress, reduced]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Lands from slightly above with one small rebound, like a stamp hitting paper. */
export function Stamp({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { reduced } = useContext(ThemeContext);
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) return progress.setValue(1);
    const motion = Animated.spring(progress, { toValue: 1, stiffness: 520, damping: 16, useNativeDriver: native });
    motion.start();
    return () => motion.stop();
  }, [progress, reduced]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1.4, 1] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function useMeter(value: number) {
  const { reduced } = useContext(ThemeContext);
  const [level] = useState(() => new Animated.Value(reduced ? value : 0));
  useEffect(() => {
    if (reduced) return level.setValue(value);
    const animation = Animated.timing(level, {
      toValue: value,
      duration: 330,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [level, value, reduced]);
  return level;
}

// A single, interruptible gesture. Keep text stationary while the object reacts.
export function useBeat(trigger: string | number, duration = 600) {
  const { reduced } = useContext(ThemeContext);
  const [phase] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) return phase.setValue(1);
    phase.setValue(0);
    const motion = Animated.timing(phase, {
      toValue: 1,
      duration,
      easing: Easing.inOut(Easing.sin),
      useNativeDriver: native,
    });
    motion.start();
    return () => motion.stop();
  }, [duration, phase, reduced, trigger]);
  return phase;
}

export function Pop({ children, trigger = 1 }: { children: ReactNode; trigger?: string | number }) {
  const phase = useBeat(trigger, 390);
  return (
    <Animated.View
      style={{
        transform: [
          {
            scale: phase.interpolate({
              inputRange: [0, 0.38, 0.72, 1],
              outputRange: [0.9, 1.09, 0.99, 1],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

export function useTravel(value: number, initial = value) {
  const { reduced } = useContext(ThemeContext);
  const [position] = useState(() => new Animated.Value(reduced ? value : initial));
  useEffect(() => {
    if (reduced) return position.setValue(value);
    const motion = Animated.spring(position, {
      toValue: value,
      stiffness: 260,
      damping: 24,
      mass: 1,
      useNativeDriver: native,
    });
    motion.start();
    return () => motion.stop();
  }, [position, reduced, value]);
  return position;
}

// Fade the previous background away while keeping the navigator and form state mounted.
export function ThemeFade({ background }: { background: string }) {
  const { reduced } = useContext(ThemeContext);
  const [previous, setPrevious] = useState(background);
  const [alpha] = useState(() => new Animated.Value(0));
  if (reduced && previous !== background) setPrevious(background);
  useLayoutEffect(() => {
    if (reduced || previous === background) {
      alpha.setValue(0);
      return;
    }
    alpha.setValue(0.85);
    const fade = Animated.timing(alpha, {
      toValue: 0,
      duration: 350,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: native,
    });
    fade.start(({ finished }) => {
      if (finished) setPrevious(background);
    });
    return () => fade.stop();
  }, [alpha, background, previous, reduced]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: previous, opacity: alpha }]}
    />
  );
}
