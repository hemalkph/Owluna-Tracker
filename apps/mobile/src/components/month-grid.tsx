import { useState } from 'react';
import { SoftPress, useTravel } from '@/components/motion';
import { addDays, formatDateKey, spacing, type DateKey } from '@owluna/shared';
import { Animated, StyleSheet, Text, View } from 'react-native';

import type { DayLogSummary } from '@/lib/queries';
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
  logs?: Record<DateKey, DayLogSummary>;
  today: DateKey;
  onSelect: (d: DateKey) => void;
};

export function MonthGrid({ month, recorded, predicted, logs, today, onSelect }: Props) {
  const c = useColors();
  const [selected, select] = useState<DateKey>();
  const [cell, resize] = useState(0);
  const rows = weeks(month);
  const at = rows.flat().indexOf(selected ?? today);
  const x = useTravel(Math.max(0, at) % 7);
  const y = useTravel(Math.floor(Math.max(0, at) / 7));
  return (
    <View role="grid" style={[styles.grid, c.depth.raised]}>
      <View style={styles.week} role="row">
        {WEEKDAYS.map((d, i) => (
          <Text
            key={i}
            accessibilityLabel={WEEKDAY_NAMES[i]}
            style={[type.footnote, styles.weekday, { color: c.muted }]}
          >
            {d}
          </Text>
        ))}
      </View>
      <View style={{ gap: spacing[1] }} onLayout={(e) => resize(e.nativeEvent.layout.width / 7)}>
        {at >= 0 && cell > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              c.depth.inset,
              {
                position: 'absolute',
                width: cell - 6,
                height: cell - 6,
                left: 3,
                top: 3,
                borderRadius: 99,
                transform: [
                  { translateX: Animated.multiply(x, cell) },
                  { translateY: Animated.multiply(y, cell + spacing[1]) },
                ],
              },
            ]}
          />
        )}
        {rows.map((week, w) => (
          <View key={w} style={styles.week} role="row">
            {week.map((day, i) => {
              if (!day) return <View key={i} style={styles.cell} />;
              const isRecorded = recorded.has(day);
              const isPredicted = !isRecorded && predicted.has(day);
              const isToday = day === today;
              const future = day > today;
              const summary = !future ? logs?.[day] : undefined;
              const hasDots = !!(summary && (summary.hasPain || summary.hasSymptoms || summary.hasNote));
              const label = [
                formatDateKey(day, { day: 'numeric', month: 'long' }),
                isRecorded && 'period',
                isPredicted && 'estimated period',
                isToday && 'today',
                summary?.hasPain && 'pain logged',
                summary?.hasSymptoms && 'symptoms logged',
                summary?.hasNote && 'note',
              ]
                .filter(Boolean)
                .join(', ');
              return (
                <SoftPress
                  key={day}
                  role="button"
                  accessibilityLabel={future ? label : `${label}. Log this day`}
                  accessibilityState={{ disabled: future, selected: (selected ?? today) === day }}
                  disabled={future}
                  onPress={() => {
                    select(day);
                    onSelect(day);
                  }}
                  style={styles.cell}
                >
                  <View
                    style={[
                      styles.day,
                      isRecorded && selected === day && c.depth.inset,
                      isRecorded && { backgroundColor: c.period },
                      isPredicted && { borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.predicted },
                      isToday && { borderWidth: 2, borderColor: c.primary },
                    ]}
                  >
                    <Text
                      style={[
                        type.callout,
                        styles.dayText,
                        hasDots && styles.dayTextWithDots,
                        { color: c.text, opacity: future && !isPredicted ? 0.5 : 1 },
                      ]}
                    >
                      {Number(day.slice(8))}
                    </Text>
                    {hasDots && (
                      <View style={styles.dots} accessible={false}>
                        {summary.hasPain && <View style={[styles.dot, { backgroundColor: c.primary }]} />}
                        {summary.hasSymptoms && <View style={[styles.dot, { backgroundColor: c.success }]} />}
                        {summary.hasNote && (
                          <View style={[styles.dot, { backgroundColor: isRecorded ? c.text : c.muted }]} />
                        )}
                      </View>
                    )}
                  </View>
                </SoftPress>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing[1], paddingVertical: spacing[3], paddingHorizontal: spacing[1], borderRadius: 24 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: spacing[2] },
  cell: { flex: 1, aspectRatio: 1, padding: 3 },
  day: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  dayText: { lineHeight: 19 },
  dayTextWithDots: { marginBottom: 5 },
  dots: {
    position: 'absolute',
    bottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2.5,
  },
  dot: { width: 4.5, height: 4.5, borderRadius: 999 },
});
