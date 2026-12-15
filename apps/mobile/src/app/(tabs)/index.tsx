import {
  addDays,
  currentCycleDay,
  daysBetween,
  formatDateKey,
  formatDateRange,
  predictNextPeriod,
  radius,
  spacing,
  toLocalDateKey,
} from '@owluna/shared';
import { router } from 'expo-router';
import { ChevronRight, Heart } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { Button } from '@/components/button';
import { toEntries, useNotes, usePartner, usePeriods } from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

function greeting(timeZone: string, name: string | null) {
  if (!name) return 'Hi there';
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(new Date()));
  const part = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening';
  return `Good ${part}, ${name}`;
}

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const profile = useProfile().data!; // the root layout only shows Home once the profile is loaded
  const periods = usePeriods();
  const today = toLocalDateKey(new Date(), profile.timezone);
  const logToday = () => router.push({ pathname: '/log/[date]', params: { date: today } });

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[styles.screen, { paddingTop: insets.top + spacing[6] }]}>
      <View style={styles.header}>
        <Text role="heading" style={[type.display, { color: c.text }]}>
          {greeting(profile.timezone, profile.display_name)}
        </Text>
        <Text style={[type.footnote, { color: c.muted }]}>
          {formatDateKey(today, { weekday: 'long', day: 'numeric', month: 'long' })}
        </Text>
      </View>

      {periods.isPending ? (
        <ActivityIndicator color={c.accentStrong} style={styles.loading} />
      ) : !periods.data?.length ? (
        <View style={[styles.card, { backgroundColor: c.surface }]}>
          <Text style={[type.title, { color: c.text, textAlign: 'center' }]}>
            {periods.isError ? 'Can’t load your periods right now.' : 'Add your last period to see estimates'}
          </Text>
          {periods.isError ? (
            <Button label="Try again" variant="tint" onPress={() => periods.refetch()} />
          ) : (
            <Button label="Add period" variant="tint" onPress={() => router.push('/periods')} />
          )}
        </View>
      ) : (
        <Cycle
          today={today}
          entries={toEntries(periods.data)}
          defaults={{ cycleLength: profile.cycle_length, periodLength: profile.period_length }}
        />
      )}

      <View style={styles.actions}>
        <Button label="Log today" onPress={logToday} />
        <Button
          label="I need you"
          variant="tint"
          icon={<Heart color={c.text} size={20} />}
          onPress={() => router.push('/care')}
        />
      </View>

      <UnreadNotes />
    </ScrollView>
  );
}

function UnreadNotes() {
  const c = useColors();
  const notes = useNotes();
  const partner = usePartner();
  const unread = notes.data?.filter((n) => !n.readAt).length ?? 0;
  if (!unread) return null;
  const who = partner.data?.status === 'active' && partner.data.name ? partner.data.name : 'your partner';
  const label = `${unread} new ${unread === 1 ? 'note' : 'notes'} from ${who}`;
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${label}. Open Notes`}
      onPress={() => router.push('/notes')}
      style={({ pressed }) => [styles.notes, { backgroundColor: pressed ? c.accentTint : c.surface }]}>
      <Text style={[type.headline, styles.notesText, { color: c.text }]}>{label}</Text>
      <ChevronRight color={c.muted} />
    </Pressable>
  );
}

const RING = 200;
const STROKE = 12;

function Cycle({
  today,
  entries,
  defaults,
}: {
  today: string;
  entries: ReturnType<typeof toEntries>;
  defaults: { cycleLength: number; periodLength: number };
}) {
  const c = useColors();
  const day = currentCycleDay(entries, today);
  const prediction = predictNextPeriod(entries, defaults);
  if (!day || !prediction) return null;

  const cycleStart = addDays(today, -(day - 1));
  const length = Math.max(daysBetween(cycleStart, prediction.nextStart), 1);
  const progress = Math.min(day / length, 1);
  const r = (RING - STROKE) / 2;
  const circumference = 2 * Math.PI * r;
  const late = today > prediction.latest;

  return (
    <View style={styles.cycle}>
      <View accessible accessibilityLabel={`Cycle day ${day}`} style={styles.ring}>
        <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
          <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={c.accentTint} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={r}
            stroke={c.accent}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circumference * progress} ${circumference}`}
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
        </Svg>
        <Text style={[type.footnote, { color: c.muted }]}>Day</Text>
        <Text style={[type.hero, { color: c.text }]}>{day}</Text>
      </View>

      <View style={styles.prediction}>
        <Text style={[type.footnote, { color: c.muted }]}>{late ? 'Expected' : 'Next period'}</Text>
        <Text style={[type.headline, { color: c.text }]}>
          Estimate · {formatDateRange(prediction.earliest, prediction.latest)}
        </Text>
        <Text style={[type.callout, { color: c.muted }]}>Confidence: {prediction.confidence}</Text>
        {late && (
          <Text style={[type.callout, { color: c.predicted, textAlign: 'center' }]}>
            Late or not logged yet. Add it from the Calendar once it starts.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing[5], gap: spacing[8], flexGrow: 1 },
  header: { gap: spacing[1] },
  loading: { marginVertical: spacing[12] },
  card: { borderRadius: radius.card, padding: spacing[6], gap: spacing[4], alignItems: 'center' },
  cycle: { alignItems: 'center', gap: spacing[6] },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  prediction: { alignItems: 'center', gap: spacing[1] },
  actions: { gap: spacing[2] },
  notes: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.card, padding: spacing[4], minHeight: 56 },
  notesText: { flex: 1 },
});
