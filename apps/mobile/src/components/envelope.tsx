import { Heart } from 'lucide-react-native';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useColors } from '@/lib/theme';
import { useBeat } from './motion';

export function Envelope({ open = false }: { open?: boolean }) {
  const c = useColors();
  const t = useBeat('letter', 760);
  const w = open ? 84 : 46;
  const h = w * 0.7;
  const angle = t.interpolate({ inputRange: [0, 0.48, 1], outputRange: ['0deg', '180deg', '180deg'] });
  const lift = t.interpolate({ inputRange: [0, 0.38, 0.86, 1], outputRange: [0, 0, -h * 0.51, -h * 0.45] });
  return (
    <View style={{ width: w, height: open ? w * 1.16 : w, justifyContent: open ? 'flex-end' : 'center' }}>
      <View style={[c.depth.bead, { width: w, height: h, borderRadius: w * 0.13 }]}>
        {open && (
          <Animated.View
            style={{
              position: 'absolute',
              width: w * 0.82,
              left: w * 0.09,
              height: h * 0.84,
              top: 4,
              borderRadius: 7,
              backgroundColor: c.surface,
              alignItems: 'center',
              paddingTop: 6,
              transform: [{ translateY: lift }],
            }}
          >
            <Heart size={19} color={c.accentStrong} fill={c.accent} />
          </Animated.View>
        )}
        <Svg width={w} height={h} viewBox="0 0 100 70">
          <Path d="M0 10 L50 41 L100 10 V57 Q100 70 87 70 H13 Q0 70 0 57Z" fill={c.arcPink} />
          <Path d="M2 64 L49 31 L98 64 Q95 70 86 70 H14 Q6 70 2 64" fill={c.accent} />
        </Svg>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              transform: open
                ? [{ perspective: 480 }, { translateY: -h / 2 }, { rotateX: angle }, { translateY: h / 2 }]
                : [],
              opacity: open ? t.interpolate({ inputRange: [0, 0.32, 0.48, 1], outputRange: [1, 1, 0, 0] }) : 1,
            },
          ]}
        >
          <Svg width={w} height={h} viewBox="0 0 100 70">
            <Path d="M0 11 Q0 0 12 0 H88 Q100 0 100 11 L56 42 Q50 46 44 42Z" fill={c.blush} />
          </Svg>
          <View style={{ position: 'absolute', top: h * 0.35, alignSelf: 'center' }}>
            <Heart color={c.beadInk} fill={c.beadInk} size={w * 0.27} />
          </View>
        </Animated.View>
      </View>
    </View>
  );
}
