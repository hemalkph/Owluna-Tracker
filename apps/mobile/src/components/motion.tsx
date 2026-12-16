import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, type PressableProps, type ViewStyle } from 'react-native';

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
    Animated.spring(scale, {
      toValue: down ? 0.955 : 1,
      damping: 21,
      stiffness: 350,
      mass: 0.65,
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
