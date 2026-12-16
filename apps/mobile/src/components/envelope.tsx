import * as Haptics from 'expo-haptics';
import { Heart } from 'lucide-react-native';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemeContext } from '@/lib/preferences';
import { useColors } from '@/lib/theme';

const native = Platform.OS !== 'web';
const W = 132;
const H = 88;
const FLAP = 56;

/**
 * An envelope that opens once, then lets the letter (children) rise out of it.
 * `fresh` is read on mount only: an unread note gets the opening, a read one shows open.
 */
export function Envelope({ fresh, header, children }: { fresh: boolean; header: ReactNode; children: ReactNode }) {
  const c = useColors();
  const { reduced } = useContext(ThemeContext);
  const [play] = useState(fresh && !reduced);
  const [flap] = useState(() => new Animated.Value(play ? 0 : 1));
  const [paper] = useState(() => new Animated.Value(play ? 0 : 1));

  useEffect(() => {
    if (!play) return;
    const opening = Animated.sequence([
      Animated.delay(250),
      Animated.timing(flap, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
    ]);
    opening.start(({ finished }) => {
      if (!finished) return;
      if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Animated.spring(paper, { toValue: 1, stiffness: 280, damping: 22, useNativeDriver: native }).start();
    });
    return () => opening.stop();
  }, [play, flap, paper]);

  return (
    <>
      <View style={styles.head}>
        <View style={styles.envelope} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[styles.body, c.depth.raised]}>
            <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
              <Path d={`M8 ${H - 6} L${W / 2} ${H * 0.45} L${W - 8} ${H - 6}`} stroke={c.border} strokeWidth={2} fill="none" />
            </Svg>
          </View>
          <Animated.View
            style={[
              styles.flap,
              {
                transform: [
                  { perspective: 800 },
                  { rotateX: flap.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) },
                ],
              },
            ]}
          >
            <Svg width={W} height={FLAP}>
              <Path
                d={`M2 2 L${W / 2} ${FLAP - 4} L${W - 2} 2 Z`}
                fill={c.accentTint}
                stroke={c.border}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            </Svg>
          </Animated.View>
          <Animated.View
            style={[styles.seal, { opacity: flap.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }) }]}
          >
            <Heart size={22} color={c.accentStrong} fill={c.accentStrong} />
          </Animated.View>
        </View>
        {header}
      </View>
      <Animated.View
        style={{
          opacity: paper,
          transform: [{ translateY: paper.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
        }}
      >
        {children}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 8, paddingTop: FLAP, paddingBottom: 16 },
  envelope: { width: W, height: H, marginBottom: 8 },
  body: { position: 'absolute', inset: 0, borderRadius: 14 },
  flap: { position: 'absolute', top: 0, left: 0, transformOrigin: 'top' },
  seal: { position: 'absolute', top: FLAP - 24, left: W / 2 - 11 },
});
