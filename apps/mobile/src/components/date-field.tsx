import { SoftPress } from '@/components/motion';
import { formatDateKey, isDateKey, radius, spacing, type DateKey } from '@owluna/shared';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { type, useColors } from '@/lib/theme';

const pad = (n: number) => String(n).padStart(2, '0');
// The picker works in local device time, so convert by local calendar fields, never via UTC.
const toKey = (d: Date): DateKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate = (key: DateKey) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

type Props = {
  label: string;
  value: DateKey | null;
  onChange: (value: DateKey) => void;
  /** Latest selectable date, usually today. */
  max: DateKey;
  placeholder?: string;
};

export function DateField({ label, value, onChange, max, placeholder = 'Choose a date' }: Props) {
  const c = useColors();
  const field = [styles.field, { ...c.depth.inset, borderColor: c.border }];

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.row}>
        <Text style={[type.footnote, { color: c.text }]}>{label}</Text>
        <DateTimePicker
          mode="date"
          display="compact"
          value={toDate(value ?? max)}
          maximumDate={toDate(max)}
          onChange={(event, d) => event.type === 'set' && d && onChange(toKey(d))}
        />
      </View>
    );
  }

  if (Platform.OS === 'web') return <WebDateField label={label} value={value} onChange={onChange} max={max} />;

  const open = () =>
    DateTimePickerAndroid.open({
      mode: 'date',
      value: toDate(value ?? max),
      maximumDate: toDate(max),
      onChange: (event, d) => event.type === 'set' && d && onChange(toKey(d)),
    });

  return (
    <View style={styles.group}>
      <Text style={[type.footnote, { color: c.text }]}>{label}</Text>
      <SoftPress role="button" accessibilityLabel={`${label}, ${value ? formatDateKey(value, long) : 'not set'}`} onPress={open} style={field}>
        <Text style={[type.body, { color: value ? c.text : c.muted }]}>{value ? formatDateKey(value, long) : placeholder}</Text>
      </SoftPress>
    </View>
  );
}

const long = { day: 'numeric', month: 'long', year: 'numeric' } as const;

// The web build is only a development preview, so a typed date is enough there.
function WebDateField({ label, value, onChange, max }: Omit<Props, 'placeholder'>) {
  const c = useColors();
  const [text, setText] = useState(value ?? '');
  const valid = text === '' || (isDateKey(text) && text <= max);
  return (
    <View style={styles.group}>
      <Text style={[type.footnote, { color: c.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={text}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={c.muted}
        onChangeText={(t) => {
          setText(t);
          if (isDateKey(t) && t <= max) onChange(t);
        }}
        style={[styles.field, type.body, { color: c.text, ...c.depth.inset, borderColor: valid ? c.border : c.error }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing[2] },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  field: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.input,
    paddingHorizontal: spacing[4],
    justifyContent: 'center',
  },
});
