import { addDays, daysBetween, formatDateKey, predictNextPeriod, spacing, toLocalDateKey, type DateKey } from '@owluna/shared';
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { MonthGrid } from '@/components/month-grid';
import { toEntries, usePeriods, type Period } from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

// An unfinished period shows up to today, but never longer than the longest period we accept.
const MAX_OPEN_DAYS = 15;

function span(from: DateKey, to: DateKey): DateKey[] {
  return Array.from({ length: Math.max(daysBetween(from, to) + 1, 0) }, (_, i) => addDays(from, i));
}

function shiftMonth(month: DateKey, n: number): DateKey {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
}

function recordedDays(periods: Period[], today: DateKey) {
  return new Set(
    periods.flatMap((p) => {
      const openEnd = addDays(p.startDate, MAX_OPEN_DAYS - 1);
      return span(p.startDate, p.endDate ?? (today < openEnd ? today : openEnd));
    }),
  );
}

export default function Calendar() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const profile = useProfile().data!;
  const periods = usePeriods();
  const today = toLocalDateKey(new Date(), profile.timezone);
  const thisMonth = `${today.slice(0, 7)}-01`;
  const [month, setMonth] = useState(thisMonth);

  const list = periods.data ?? [];
  const prediction = predictNextPeriod(toEntries(list), {
    cycleLength: profile.cycle_length,
    periodLength: profile.period_length,
  });
  const recorded = recordedDays(list, today);
  // Same range as the estimate on Home, so the two screens always agree.
  const predicted = new Set(prediction ? span(prediction.earliest, prediction.latest) : []);
  const title = formatDateKey(month, { month: 'long', year: 'numeric' });

  const arrow = (label: string, icon: ReactNode, n: number) => (
    <Pressable role="button" accessibilityLabel={label} onPress={() => setMonth(shiftMonth(month, n))} style={styles.arrow}>
      {icon}
    </Pressable>
  );

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[styles.screen, { paddingTop: insets.top + spacing[4] }]}>
      <View style={styles.header}>
        {arrow('Previous month', <ChevronLeft color={c.text} />, -1)}
        <Text role="heading" accessibilityLiveRegion="polite" style={[type.title, { color: c.text }]}>
          {title}
        </Text>
        {arrow('Next month', <ChevronRight color={c.text} />, 1)}
      </View>

      <MonthGrid
        month={month}
        recorded={recorded}
        predicted={predicted}
        today={today}
        onSelect={(date) => router.push({ pathname: '/log/[date]', params: { date } })}
      />

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: c.period }]} />
          <Text style={[type.footnote, { color: c.text }]}>Period</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.predicted }]} />
          <Text style={[type.footnote, { color: c.text }]}>Estimate</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { borderWidth: 2, borderColor: c.primary }]} />
          <Text style={[type.footnote, { color: c.text }]}>Today</Text>
        </View>
      </View>

      {month !== thisMonth && <Button label="Back to this month" variant="plain" onPress={() => setMonth(thisMonth)} />}
      <Button label="Manage periods" variant="tint" onPress={() => router.push('/periods')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing[5], gap: spacing[5] },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: spacing[5] },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  swatch: { width: 16, height: 16, borderRadius: 8 },
});
