import { SoftPress } from '@/components/motion';
import { radius, spacing } from '@owluna/shared';
import { Check } from 'lucide-react-native';
import { StyleSheet, Text } from 'react-native';

import { type, useColors } from '@/lib/theme';

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <SoftPress
      role="checkbox"
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected || pressed ? c.depth.inset : c.depth.control,
        selected && { backgroundColor: c.accentTint, borderColor: c.accent, paddingHorizontal: 8 },
      ]}>
      {selected && <Check size={12} strokeWidth={2.5} color={c.accentStrong} />}
      <Text style={[type.callout, { color: c.text }]}>{label}</Text>
    </SoftPress>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing[4],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    justifyContent: 'center',
  },
});
