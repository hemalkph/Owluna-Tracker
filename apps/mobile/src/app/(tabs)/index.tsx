import { useJournal } from '@/lib/journal';
import { ComfortOffer, JournalLink } from '@/components/journal-home';
import { ComfortContent, ComfortSwitch } from '@/components/comfort';
import { Owl } from '@/components/owl';
import type { LunaPose } from '@/components/luna';
import { PainCheck, PainReceipt } from '@/components/pain-check';
import { Reveal, SoftPress, Pop } from '@/components/motion';
import {
  activeOpenPeriod,
  addDays,
  cycleHistory,
  computeCycleStats,
  currentCycleDay,
  daysBetween,
  formatDateKey,
  formatDateRange,
  periodCoveringDate,
  predictNextPeriod,
  radius,
  spacing,
  toLocalDateKey,
  type DateKey,
  type PeriodEntry,
  type Prediction,
} from '@owluna/shared';
import { usePersonal } from '@/lib/personal';
import { router } from 'expo-router';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleUserRound,
  CloudOff,
  Droplet,
  Heart,
  RefreshCw,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CycleDial } from '@/components/cycle-dial';
import { PainMeter } from '@/components/pain-meter';
import { PetGreeting } from '@/components/pet-greeting';
import { usePendingSync } from '@/lib/offline-queue';
import {
  saveErrorMessage,
  toEntries,
  useCareRequests,
  useDailyLog,
  useDeletePeriod,
  useNotes,
  usePartner,
  usePeriods,
  useSavePeriod,
  type Period,
} from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

const logDay = (date: string) => router.push({ pathname: '/log/[date]', params: { date } });
const managePeriods = () => router.push('/periods');
const DAY_MS = 24 * 60 * 60 * 1000;
const RESOLVED_BANNER_MS = 6 * 60 * 60 * 1000;

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const profile = useProfile().data!;
  const periods = usePeriods();
  const { clock } = useJournal();
  const today = toLocalDateKey(clock, profile.timezone);
  const list = periods.data ?? [];
  const entries = toEntries(list).filter((entry) => entry.startDate <= today);
  const defaults = { cycleLength: profile.cycle_length, periodLength: profile.period_length };
  const prediction = predictNextPeriod(entries, defaults);
  const { prefs, comfort } = usePersonal();
  const notes = useNotes();
  const log = useDailyLog(today);
  const [checking, check] = useState(false);
  const [journalWarning, warn] = useState(false);
  const [receipt, show] = useState(false);
  const begin = () => {
    show(false);
    check(true);
  };
  const saved = (queued: boolean, recorded: boolean) => {
    warn(!recorded);
    check(false);
    show(!queued);
  };
  useEffect(() => {
    if (!receipt) return;
    const timer = setTimeout(() => show(false), 3400);
    return () => clearTimeout(timer);
  }, [receipt]);
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: profile.timezone }).format(clock),
  );
  const pain = log.data?.pain;
  const mail = !!notes.data?.some((note) => !note.readAt);
  function homePose(): LunaPose {
    if (comfort || (pain != null && pain >= prefs.comfortAt)) return 'comfort';
    if (receipt) return pain === 0 ? 'celebrating' : 'loving';
    if (mail) return 'excited';
    if (log.data?.symptoms.includes('fatigue')) return 'exhausted';
    if (periodCoveringDate(list, today, today)) return 'period';
    return hour >= 18 || hour < 5 ? 'sleepy' : 'happy';
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        accessibilityElementsHidden={checking}
        importantForAccessibility={checking ? 'no-hide-descendants' : 'auto'}
        pointerEvents={checking ? 'none' : 'auto'}
        style={{ backgroundColor: c.background }}
        contentContainerStyle={[styles.screen, { paddingTop: insets.top + spacing[5] }]}
      >
        <View style={styles.header}>
          <View style={styles.flex}>
            <PetGreeting timeZone={profile.timezone} />
            <View style={styles.heading}>
              <Text role="heading" style={[type.display, { color: c.text }]}>
                {comfort ? 'Comfort' : 'Today'}
              </Text>
              <Text style={[type.callout, { color: c.muted }]}>
                {formatDateKey(today, { day: 'numeric', month: 'long' })}
              </Text>
            </View>
          </View>
          {prefs.companion ? (
            <Owl pose={homePose()} mail={mail} />
          ) : (
            <SoftPress
              role="button"
              accessibilityLabel="Profile settings"
              onPress={() => router.navigate('/settings')}
              style={({ pressed }) => [styles.profile, pressed ? c.depth.inset : c.depth.control]}
            >
              <CircleUserRound color={c.muted} size={29} strokeWidth={1.6} />
            </SoftPress>
          )}
        </View>

        <SyncStatus />

        <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'stretch', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <ComfortSwitch />
          </View>
          <JournalLink />
        </View>
        {journalWarning && (
          <Text role="alert" style={[type.callout, { color: c.error }]}>
            Daily log saved. Couldn’t add a private check-in.
          </Text>
        )}
        <ComfortOffer />
        {comfort ? (
          <>
            <Text style={[type.body, { color: c.muted, marginVertical: 18 }]}>
              Take your time. One small thing is enough.
            </Text>
            <Button label={pain == null ? 'Log pain' : 'Update pain · ' + pain + '/10'} onPress={begin} />
            <CareRow clock={clock} />
            <ComfortContent />
            <Button label="Full daily log" variant="plain" onPress={() => logDay(today)} />
          </>
        ) : (
          <>
            <Week today={today} entries={entries} />
            {periods.isPending ? (
              <ActivityIndicator color={c.accentStrong} style={styles.loading} />
            ) : prediction ? (
              <Cycle pain={pain ?? null} onPain={begin} today={today} entries={entries} prediction={prediction} />
            ) : (
              <View style={[styles.card, c.depth.raised]}>
                <Droplet color={c.coral} size={38} />
                <Text style={[type.title, { color: c.text, textAlign: 'center' }]}>
                  {periods.isError ? 'Can’t load your periods right now.' : 'Add your last period to see estimates'}
                </Text>
                {periods.isError ? (
                  <Button label="Try again" onPress={() => periods.refetch()} />
                ) : (
                  <View style={styles.emptyActions}>
                    <Button label="Add earlier period" variant="tint" onPress={managePeriods} />
                  </View>
                )}
                <Button label="Log pain" onPress={begin} />
                <Button label="Log today" variant="plain" onPress={() => logDay(today)} />
              </View>
            )}

            {!periods.isPending && !periods.isError && (
              <QuickPeriodAction key={today} today={today} periods={list} primary={!prediction} />
            )}
            <CareRow clock={clock} />
            <UnreadNotes />
            {prediction && <History entries={entries} />}
          </>
        )}
      </ScrollView>
      {receipt && <PainReceipt />}
      {checking && <PainCheck key={today} date={today} close={() => check(false)} saved={saved} />}
    </View>
  );
}

function SyncStatus() {
  const c = useColors();
  const { count, syncing, syncNow } = usePendingSync();
  if (count === 0) return null;
  const Icon = syncing ? RefreshCw : CloudOff;
  const label = syncing
    ? 'Syncing saved logs…'
    : `${count} ${count === 1 ? 'log' : 'logs'} saved offline · Tap to sync`;

  return (
    <SoftPress
      role="button"
      disabled={syncing}
      accessibilityLabel={label}
      onPress={syncNow}
      style={({ pressed }) => [styles.syncPill, pressed ? c.depth.inset : c.depth.control]}
    >
      <Icon color={c.accentStrong} size={16} strokeWidth={1.9} />
      <Text style={[type.footnote, { color: c.text, flex: 1 }]}>{label}</Text>
    </SoftPress>
  );
}

type LastToggle = { kind: 'started'; id: string } | { kind: 'ended'; id: string; startDate: DateKey };

function QuickPeriodAction({
  today,
  periods,
  primary = false,
}: {
  today: DateKey;
  periods: Period[];
  primary?: boolean;
}) {
  const c = useColors();
  const { feedback } = usePersonal();
  const savePeriod = useSavePeriod();
  const deletePeriod = useDeletePeriod();
  const [lastToggle, setLastToggle] = useState<LastToggle | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openPeriod = activeOpenPeriod(periods, today);
  const coveringToday = periodCoveringDate(periods, today, today);
  const busy = savePeriod.isPending || deletePeriod.isPending;

  const startToday = () => {
    setError(null);
    savePeriod.mutate(
      { startDate: today, endDate: null },
      {
        onSuccess: (saved) => {
          feedback();
          setLastToggle({ kind: 'started', id: saved.id });
        },
        onError: (e) => setError(saveErrorMessage(e)),
      },
    );
  };

  const endToday = () => {
    if (!openPeriod) return;
    setError(null);
    savePeriod.mutate(
      { id: openPeriod.id, startDate: openPeriod.startDate, endDate: today },
      {
        onSuccess: () => {
          feedback();
          setLastToggle({ kind: 'ended', id: openPeriod.id, startDate: openPeriod.startDate });
        },
        onError: (e) => setError(saveErrorMessage(e)),
      },
    );
  };

  const undo = () => {
    if (!lastToggle) return;
    setError(null);
    if (lastToggle.kind === 'started') {
      deletePeriod.mutate(lastToggle.id, {
        onSuccess: () => setLastToggle(null),
        onError: (e) => setError(saveErrorMessage(e, 'undo')),
      });
    } else {
      savePeriod.mutate(
        { id: lastToggle.id, startDate: lastToggle.startDate, endDate: null },
        {
          onSuccess: () => setLastToggle(null),
          onError: (e) => setError(saveErrorMessage(e, 'undo')),
        },
      );
    }
  };

  // Already logged as ended today — show a quiet confirmation + undo only if just tapped.
  if (!openPeriod && coveringToday) {
    if (lastToggle?.kind !== 'ended') return null;
    return (
      <View style={styles.quickWrap}>
        <View style={[styles.quickNotice, { backgroundColor: c.successTint }]}>
          <Pop>
            <Check color={c.success} size={16} strokeWidth={2.2} />
          </Pop>
          <Text style={[type.footnote, styles.flex, { color: c.text }]}>Period marked as ended today</Text>
          <Button label="Undo" variant="plain" busy={busy} onPress={undo} />
        </View>
        {error && (
          <Text role="alert" style={[type.footnote, { color: c.error }]}>
            {error}
          </Text>
        )}
      </View>
    );
  }

  return (
    <View style={styles.quickWrap}>
      {openPeriod ? (
        <Button
          label="Period ended"
          variant="tint"
          busy={busy}
          icon={<Check color={c.accentStrong} size={19} strokeWidth={2.2} />}
          onPress={endToday}
        />
      ) : (
        <Button
          label="Period started today"
          variant={primary ? 'primary' : 'tint'}
          busy={busy}
          icon={<Droplet color={primary ? c.onPrimary : c.coral} size={19} strokeWidth={2} />}
          onPress={startToday}
        />
      )}
      {lastToggle?.kind === 'started' && openPeriod?.id === lastToggle.id && (
        <View style={styles.undoRow}>
          <Pop>
            <Droplet color={c.coral} fill={c.coral} size={20} />
          </Pop>
          <Text style={[type.footnote, { color: c.muted }]}>Marked as started today</Text>
          <Button label="Undo" variant="plain" busy={busy} onPress={undo} />
        </View>
      )}
      {error && (
        <Text role="alert" style={[type.footnote, { color: c.error }]}>
          {error}
        </Text>
      )}
    </View>
  );
}

function CareRow({ clock }: { clock: Date }) {
  const c = useColors();
  const partner = usePartner();
  const requests = useCareRequests();

  const who = (partner.data?.status === 'active' && partner.data.name) || 'Your partner';
  const latest = partner.data?.status === 'active' ? requests.data?.[0] : undefined;
  const now = clock.getTime();

  let pill: { text: string; bg: string; iconColor: string; confirmed: boolean } | null = null;
  if (latest) {
    const createdAge = now - new Date(latest.createdAt).getTime();
    const resolvedAge = latest.resolvedAt ? now - new Date(latest.resolvedAt).getTime() : createdAge;
    if (latest.status === 'acknowledged' && createdAge < DAY_MS) {
      pill = {
        text: `${who} saw this · On the way`,
        bg: c.accentTint,
        iconColor: c.accentStrong,
        confirmed: true,
      };
    } else if (latest.status === 'open' && createdAge < DAY_MS) {
      pill = {
        text: `Sent to ${who} · Waiting`,
        bg: c.surface,
        iconColor: c.muted,
        confirmed: false,
      };
    } else if (latest.status === 'resolved' && resolvedAge < RESOLVED_BANNER_MS) {
      pill = {
        text: `${who} took care of this`,
        bg: c.successTint,
        iconColor: c.success,
        confirmed: true,
      };
    }
  }

  return (
    <SoftPress
      role="button"
      accessibilityLabel={pill ? `I need you. ${pill.text}` : 'I need you'}
      onPress={() => router.push('/care')}
      style={({ pressed }) => [styles.careWrap, pressed && styles.pressed]}
    >
      <View style={[styles.row, styles.actionRow]}>
        <Pop trigger={pill?.text ?? 0}>
          <Heart fill={pill?.confirmed ? c.accent : 'transparent'} color={c.accentStrong} size={22} strokeWidth={1.8} />
        </Pop>
        <Text style={[type.callout, styles.flex, { color: c.text }]}>I need you</Text>
        <ChevronRight color={c.muted} size={19} />
      </View>
      {pill && (
        <View style={[styles.carePill, { backgroundColor: pill.bg }]}>
          {pill.confirmed && <Check color={pill.iconColor} size={14} strokeWidth={2.3} />}
          <Text style={[type.footnote, { color: c.text, flexShrink: 1 }]}>{pill.text}</Text>
        </View>
      )}
    </SoftPress>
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

function Cycle({
  today,
  entries,
  prediction,
  onPain,
  pain,
}: {
  pain: number | null;
  onPain: () => void;
  today: string;
  entries: PeriodEntry[];
  prediction: Prediction;
}) {
  const c = useColors();
  const { width } = useWindowDimensions();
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
        <PainMeter pain={pain} size={size} onPress={onPain} />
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
            ? 'Late or not logged yet. Tap Period started today once it starts.'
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
  const history = cycleHistory(entries);
  const stats = computeCycleStats(entries);
  const [all, showAll] = useState(false);
  const cycles = all ? history : history.slice(0, 4);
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
      {stats && (
        <View style={[c.depth.inset, { borderRadius: 18, gap: 4, padding: 15, marginVertical: 10 }]}>
          <Text style={[type.headline, { color: c.text }]}>Recent average · {stats.averageCycleLength} days</Text>
          <Text style={[type.callout, { color: c.muted }]}>
            {history.length} completed {history.length === 1 ? 'cycle' : 'cycles'}
            {stats.shortest !== stats.longest ? ' · ' + stats.shortest + '–' + stats.longest + ' days' : ''}
            {stats.averagePeriodLength ? ' · Periods averaged ' + stats.averagePeriodLength + ' days' : ''}
          </Text>
        </View>
      )}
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
      {history.length > 4 && (
        <Button label={all ? 'Show recent cycles' : 'See all cycles'} variant="plain" onPress={() => showAll(!all)} />
      )}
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
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginTop: 2 },
  profile: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  week: { flexDirection: 'row', marginTop: 12, marginHorizontal: -4 },
  date: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 16, gap: 4, minHeight: 60 },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginTop: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderRadius: radius.pill,
  },
  cycle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 14, marginVertical: 26 },
  loading: { marginVertical: spacing[12] },
  card: { borderRadius: radius.card, padding: spacing[6], gap: spacing[4], alignItems: 'center', marginVertical: 24 },
  emptyActions: { width: '100%', gap: spacing[3] },
  quickWrap: { width: '100%', marginTop: spacing[3], marginBottom: spacing[1], gap: spacing[2] },
  quickNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    borderRadius: radius.pill,
    paddingLeft: spacing[4],
    paddingRight: spacing[2],
    paddingVertical: spacing[1],
  },
  undoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  careWrap: { paddingVertical: 2 },
  carePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 33,
    marginBottom: spacing[2],
    paddingHorizontal: spacing[3],
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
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
