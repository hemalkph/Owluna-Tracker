import { SoftPress } from '@/components/motion';
import { addDays, formatDateKey, spacing, type DateKey } from '@owluna/shared';
import { StyleSheet, Text, View } from 'react-native';

import { type, useColors } from '@/lib/theme';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Weeks of the month starting Monday, with null for the padding days. */
function weeks(month: DateKey): (DateKey | null)[][] {
  const first = `${month.slice(0, 7)}-01`;
  const [y, m] = first.split('-').map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday = 0
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (DateKey | null)[] = [
    ...Array(lead).fill(null),
    ...Array.from({ length: days }, (_, i) => addDays(first, i)),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

type Props = {
  month: DateKey;
  recorded: Set<DateKey>;
  predicted: Set<DateKey>;
  today: DateKey;
  onSelect: (d: DateKey) => void;
};

export function MonthGrid({ month, recorded, predicted, today, onSelect }: Props) {
  const c = useColors();
  return (
    <View role="grid" style={[styles.grid, c.depth.raised]}>
      <View style={styles.week} role="row">
        {WEEKDAYS.map((d, i) => (
          <Text key={i} accessibilityLabel={WEEKDAY_NAMES[i]} style={[type.footnote, styles.weekday, { color: c.muted }]}>
            {d}
          </Text>
        ))}
      </View>
      {weeks(month).map((week, w) => (
        <View key={w} style={styles.week} role="row">
          {week.map((day, i) => {
            if (!day) return <View key={i} style={styles.cell} />;
            const isRecorded = recorded.has(day);
            const isPredicted = !isRecorded && predicted.has(day);
            const isToday = day === today;
            const future = day > today;
            const label = [
              formatDateKey(day, { day: 'numeric', month: 'long' }),
              isRecorded && 'period',
              isPredicted && 'estimated period',
              isToday && 'today',
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <SoftPress
                key={day}
                role="button"
                accessibilityLabel={future ? label : `${label}. Log this day`}
                accessibilityState={{ disabled: future }}
                disabled={future}
                onPress={() => onSelect(day)}
                style={styles.cell}>
                <View
                  style={[
                    styles.day,
                    isToday && c.depth.inset,
                    isRecorded && { backgroundColor: c.period },
                    isPredicted && { borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.predicted },
                    isToday && { borderWidth: 2, borderColor: c.primary },
                  ]}>
                  <Text style={[type.callout, { color: c.text, opacity: future && !isPredicted ? 0.5 : 1 }]}>
                    {Number(day.slice(8))}
                  </Text>
                </View>
              </SoftPress>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing[1], paddingVertical: spacing[3], paddingHorizontal: spacing[1], borderRadius: 24 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: spacing[2] },
  cell: { flex: 1, aspectRatio: 1, padding: 3 },
  day: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
});
