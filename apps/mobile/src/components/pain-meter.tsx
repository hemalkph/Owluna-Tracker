import { SoftPress, useMeter } from '@/components/motion';
import { painWord } from '@owluna/shared';
import { Angry, Frown, Meh, Plus, Smile } from 'lucide-react-native';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { type, useColors } from '@/lib/theme';

const faces = [Angry, Frown, Meh, Smile];

export function PainMeter({ pain, size, onPress }: { pain: number | null; size: number; onPress: () => void }) {
  const c = useColors();
  const level = (pain ?? 0) / 10;
  const height = size - 32;
  const fill = useMeter(level * (height - 40));
  const active = pain === null ? -1 : Math.round((1 - level) * (faces.length - 1));
  return (
    <SoftPress
      role="button"
      accessibilityLabel={pain === null ? 'Log pain' : `Edit pain, ${pain} out of 10, ${painWord(pain)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.meter, pressed && { opacity: 0.7 }]}
    >
      <View style={[styles.row, { height }]}>
        <View style={[styles.track, c.depth.well]}>
          {pain !== null && <Animated.View style={[styles.fill, c.depth.fill, { height: Animated.add(fill, 10) }]} />}
          <Animated.View style={[styles.thumb, c.depth.bead, { bottom: Animated.add(fill, 3) }]}>
            {pain === null ? (
              <Plus color={c.beadInk} size={18} />
            ) : (
              <Text maxFontSizeMultiplier={1.25} style={[type.headline, { color: c.beadInk }]}>
                {pain}
              </Text>
            )}
          </Animated.View>
        </View>
        <View style={styles.faces}>
          {faces.map((Face, i) => (
            <Face
              key={i}
              size={19}
              color={active === i ? c.accentStrong : c.muted}
              opacity={active === i ? 1 : 0.55}
              strokeWidth={1.75}
            />
          ))}
        </View>
      </View>
      <Text style={[type.footnote, { color: c.muted }]}>Pain log</Text>
    </SoftPress>
  );
}

const styles = StyleSheet.create({
  meter: { alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', gap: 7 },
  track: { width: 42, borderRadius: 22, alignItems: 'center' },
  fill: { position: 'absolute', bottom: 10, width: 20, borderRadius: 12 },
  thumb: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faces: { justifyContent: 'space-between', paddingVertical: 10 },
});
