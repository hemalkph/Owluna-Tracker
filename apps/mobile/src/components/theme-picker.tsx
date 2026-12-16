import { MonitorSmartphone, Moon, Sun } from 'lucide-react-native';
import { useContext } from 'react';
import { Text, View } from 'react-native';

import { SoftPress } from '@/components/motion';
import { ThemeContext } from '@/lib/preferences';
import { type, useColors } from '@/lib/theme';

const choices = [
  ['system', 'System', MonitorSmartphone],
  ['light', 'Light', Sun],
  ['dark', 'Dark', Moon],
] as const;

export function ThemePicker() {
  const { mode, choose, failed } = useContext(ThemeContext);
  const c = useColors();
  return (
    <View>
      <View
        role="radiogroup"
        accessibilityLabel="Appearance"
        style={[c.depth.inset, { flexDirection: 'row', padding: 6, borderRadius: 24 }]}
      >
        {choices.map(([value, label, Icon]) => {
          const active = mode === value;
          const color = active ? c.onPrimary : c.muted;
          return (
            <SoftPress
              key={value}
              role="radio"
              aria-checked={active}
              accessibilityLabel={label}
              onPress={() => choose(value)}
              style={[
                { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 19 },
                active && c.depth.action,
              ]}
            >
              <Icon color={color} size={21} />
              <Text style={[type.footnote, { color }]}>{label}</Text>
            </SoftPress>
          );
        })}
      </View>
      {failed && (
        <Text role="alert" style={[type.footnote, { color: c.error }]}>
          Couldn’t save your theme on this device.
        </Text>
      )}
    </View>
  );
}
