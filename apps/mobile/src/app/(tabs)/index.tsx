import { Reveal, SoftPress } from '@/components/motion';
import {
  addDays,
  cycleHistory,
  currentCycleDay,
  daysBetween,
  formatDateKey,
  formatDateRange,
  predictNextPeriod,
  radius,
  spacing,
  toLocalDateKey,
  type Prediction,
  type PeriodEntry,
} from '@owluna/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CalendarDays,
  ChevronRight,
  CircleUserRound,
  Droplet,
  Heart,
} from 'lucide-react-native';
import { ActivityIndicator, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CycleDial } from '@/components/cycle-dial';
import { PainMeter } from '@/components/pain-meter';
import { toEntries, useDailyLog, useNotes, usePartner, usePeriods } from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

function greeting(timeZone: string, name: string | null) {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(new Date()),
  );
  const part = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening';
  return `Good ${part}${name ? ', ' + name : ''}`;
}

const logDay = (date: string) => router.push({ pathname: '/log/[date]', params: { date } });
const managePeriods = () => router.push('/periods');

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const profile = useProfile().data!;
  const periods = usePeriods();
  const today = toLocalDateKey(new Date(), profile.timezone);
  const entries = toEntries(periods.data ?? []).filter((entry) => entry.startDate <= today);
  const defaults = { cycleLength: profile.cycle_length, periodLength: profile.period_length };
  const prediction = predictNextPeriod(entries, defaults);

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[styles.screen, { paddingTop: insets.top + spacing[5] }]}
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[type.title, styles.greeting, { color: c.muted }]}>
            {greeting(profile.timezone, profile.display_name)}
          </Text>
          <View style={styles.heading}>
            <Text role="heading" style={[type.display, { color: c.text }]}>
              Today
            </Text>
            <Text style={[type.callout, { color: c.muted }]}>
              {formatDateKey(today, { day: 'numeric', month: 'long' })}
            </Text>
          </View>
        </View>
        <SoftPress
          role="button"
          accessibilityLabel="Profile settings"
          onPress={() => router.navigate('/settings')}
          style={({ pressed }) => [styles.profile, pressed ? c.depth.inset : c.depth.control]}
        >
          <CircleUserRound color={c.muted} size={29} strokeWidth={1.6} />
        </SoftPress>
      </View>

      <Week today={today} entries={entries} />
      {periods.isPending ? (
        <ActivityIndicator color={c.accentStrong} style={styles.loading} />
      ) : prediction ? (
        <Cycle today={today} entries={entries} prediction={prediction} />
      ) : (
        <View style={[styles.card, c.depth.raised]}>
          <Droplet color={c.coral} size={38} />
          <Text style={[type.title, { color: c.text, textAlign: 'center' }]}>
            {periods.isError ? 'Can’t load your periods right now.' : 'Add your last period to see estimates'}
          </Text>
          {periods.isError ? (
            <Button label="Try again" onPress={() => periods.refetch()} />
          ) : (
            <Button label="Add period" onPress={managePeriods} />
          )}
          <Button label="Log today" variant="plain" onPress={() => logDay(today)} />
        </View>
      )}

      <SoftPress
        role="button"
        onPress={() => router.push('/care')}
        style={({ pressed }) => [styles.row, styles.actionRow, pressed && styles.pressed]}
      >
        <Heart color={c.accentStrong} size={22} strokeWidth={1.8} />
        <Text style={[type.callout, styles.flex, { color: c.text }]}>I need you</Text>
        <ChevronRight color={c.muted} size={19} />
      </SoftPress>
      <UnreadNotes />
      {prediction && <History entries={entries} />}
    </ScrollView>
  );
}

function Week({ today, entries }: { today: string; entries: PeriodEntry[] }) {
  const c = useColors();
  const monday = addDays(today, -((new Date(today).getUTCDay() + 6) % 7));
  return (
    <View style={styles.week}>
      {Array.from({ length: 7 }, (_, i) => {
        const date = addDays(monday, i);
        const current = date === today;
        const future = date > today;
        const recorded =
          !future &&
          entries.some(({ startDate, endDate }) => date >= startDate && date <= (endDate ?? addDays(startDate, 14)));
        const color = current ? c.accentStrong : recorded ? c.predicted : future ? c.muted : c.text;
        return (
          <SoftPress
            key={date}
            role="button"
            disabled={future}
            accessibilityLabel={`${formatDateKey(date, { weekday: 'long', day: 'numeric', month: 'long' })}${recorded ? ', period' : ''}${future ? '' : '. Log this day'}`}
            accessibilityState={{ selected: current, disabled: future }}
            onPress={() => logDay(date)}
            style={({ pressed }) => [styles.date, (current || pressed) && c.depth.inset]}
          >
            <Text maxFontSizeMultiplier={1.25} style={[type.footnote, { color }]}>
              {formatDateKey(date, { weekday: 'short' })}
            </Text>
            <Text style={[type.headline, { color }]}>{Number(date.slice(-2))}</Text>
          </SoftPress>
        );
      })}
    </View>
  );
}

function Cycle({ today, entries, prediction }: { today: string; entries: PeriodEntry[]; prediction: Prediction }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const log = useDailyLog(today);
  const day = currentCycleDay(entries, today)!;
  const start = entries[0].startDate;
  const periodDays = entries[0].endDate ? daysBetween(start, entries[0].endDate) + 1 : Math.min(day, 15);
  const length = daysBetween(start, prediction.nextStart);
  const remaining = daysBetween(today, prediction.nextStart);
  const late = today > prediction.latest;
  const when = remaining > 1 ? `In ${remaining} days` : remaining === 1 ? 'Tomorrow' : late ? 'Overdue' : 'Around now';
  const size = Math.min(width - 136, 298);
  const open = () => logDay(today);

  return (
    <>
      <Reveal style={styles.cycle}>
        <CycleDial size={size} length={length} day={day} periodDays={periodDays} onPress={open} />
        <PainMeter pain={log.data?.pain ?? null} size={size} onPress={open} />
      </Reveal>
      <View style={[styles.divider, { borderColor: c.border }]}>
        <View style={styles.row}>
          <Droplet color={c.predicted} size={22} strokeWidth={1.8} />
          <Text style={[type.callout, styles.flex, { color: c.muted }]}>Next period</Text>
          <Text style={[type.headline, { color: c.text }]}>{when}</Text>
        </View>
        <View style={styles.row}>
          <CalendarDays color={c.muted} size={21} strokeWidth={1.7} />
          <Text style={[type.callout, styles.flex, { color: c.muted }]}>Estimate</Text>
          <Text style={[type.callout, { color: c.text }]}>
            {formatDateRange(prediction.earliest, prediction.latest)}
          </Text>
        </View>
        <Text style={[type.footnote, styles.confidence, { color: c.muted }]}>
          {late
            ? 'Late or not logged yet. Add it from Calendar once it starts.'
            : `Confidence: ${prediction.confidence}`}
        </Text>
      </View>
    </>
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
    <SoftPress
      role="button"
      accessibilityLabel={`${label}. Open Notes`}
      onPress={() => router.navigate('/notes')}
      style={({ pressed }) => [styles.row, styles.notes, pressed ? c.depth.inset : c.depth.raised]}
    >
      <Text style={[type.headline, styles.flex, { color: c.text }]}>{label}</Text>
      <ChevronRight color={c.muted} />
    </SoftPress>
  );
}

// The periods query is newest first. Each completed cycle ends the day before the next start.
function History({ entries }: { entries: PeriodEntry[] }) {
  const c = useColors();
  const [expanded, setExpanded] = useState<string | null>(null);
  const cycles = cycleHistory(entries).slice(0, 4);
  const longest = Math.max(1, ...cycles.map((cycle) => cycle.days));

  return (
    <View style={[styles.divider, { borderColor: c.border }]}>
      <SoftPress
        role="button"
        accessibilityLabel="Manage periods"
        onPress={managePeriods}
        style={[styles.row, styles.actionRow]}
      >
        <Text role="heading" style={[type.headline, styles.flex, { color: c.text }]}>
          Cycle history
        </Text>
        <Text style={[type.callout, { color: c.accentStrong }]}>Manage</Text>
        <ChevronRight color={c.accentStrong} size={17} />
      </SoftPress>
      {!cycles.length && (
        <Text style={[type.callout, { color: c.muted }]}>
          Cycles between 15 and 90 days appear here after the next period starts.
        </Text>
      )}
      {cycles.map(({ startDate, lastDay, days, recorded }) => {
        const range = formatDateRange(startDate, lastDay);
        const open = expanded === startDate;
        const Arrow = open ? ChevronUp : ChevronDown;
        return (
          <View key={startDate}>
            <SoftPress
              role="button"
              aria-expanded={open}
              onPress={() => setExpanded(open ? null : startDate)}
              style={styles.historyRow}
              accessibilityLabel={`Cycle ${range}, ${days} days`}
            >
              <View style={[styles.bar, c.depth.inset]}>
                <View style={[styles.segments, { width: `${(100 * days) / longest}%` }]}>
                  {recorded !== null && (
                    <View
                      style={[styles.segment, { boxShadow: c.segment, flex: recorded, backgroundColor: c.coral }]}
                    />
                  )}
                  {days > (recorded ?? 0) && (
                    <View
                      style={[
                        styles.segment,
                        { boxShadow: c.segment, flex: days - (recorded ?? 0), backgroundColor: c.accent },
                      ]}
                    />
                  )}
                </View>
              </View>
              <View style={styles.dates}>
                <Text style={[type.callout, { color: c.text }]}>
                  {days} {days === 1 ? 'day' : 'days'}
                </Text>
                <Text style={[type.footnote, { color: c.muted }]}>{range}</Text>
              </View>
              <Arrow size={16} color={c.muted} />
            </SoftPress>
            {open && (
              <Reveal style={{ ...c.depth.inset, borderRadius: 16, padding: 14, gap: 4, marginVertical: 6 }}>
                <Text style={[type.callout, { color: c.text }]}>
                  {formatDateKey(startDate, { day: 'numeric', month: 'short', year: 'numeric' })} –{' '}
                  {formatDateKey(lastDay, { day: 'numeric', month: 'short', year: 'numeric' })}
                </Text>
                <Text style={[type.footnote, { color: c.muted }]}>
                  {recorded
                    ? `Period · ${formatDateRange(startDate, addDays(startDate, recorded - 1))} · ${recorded} ${recorded === 1 ? 'day' : 'days'}`
                    : 'Period end not recorded'}
                </Text>
              </Reveal>
            )}
          </View>
        );
      })}
      {!!cycles.length && (
        <View style={styles.legend}>
          <View style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: c.coral }]} />
            <Text style={[type.footnote, { color: c.muted }]}>Recorded period</Text>
          </View>
          <View style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: c.accent }]} />
            <Text style={[type.footnote, { color: c.muted }]}>Other days</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing[5], flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { fontFamily: 'NunitoSans_600SemiBold', fontSize: 20 },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' },
  profile: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  week: { flexDirection: 'row', marginTop: 12, marginHorizontal: -4 },
  date: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 16, gap: 4, minHeight: 60 },
  cycle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 14, marginVertical: 26 },
  loading: { marginVertical: spacing[12] },
  card: { borderRadius: radius.card, padding: spacing[6], gap: spacing[4], alignItems: 'center', marginVertical: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 38 },
  actionRow: { minHeight: 48 },
  pressed: { opacity: 0.65 },
  divider: { borderTopWidth: 1, paddingTop: 10, marginTop: 4 },
  confidence: { paddingLeft: 33, marginBottom: 4 },
  notes: { marginVertical: 14, padding: 14, borderRadius: radius.card },
  legend: { flexDirection: 'row', gap: 16, flexWrap: 'wrap', marginVertical: 8 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  bar: { flex: 1, height: 22, borderRadius: 12, padding: 4 },
  segments: { flexDirection: 'row', gap: 4, flex: 1 },
  segment: { borderRadius: 9 },
  dates: { width: 116 },
});
