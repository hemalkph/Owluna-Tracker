import {
  recommend,
  comfortStats,
  cycleComparison,
  formatDateKey,
  toLocalDateKey,
  weekPeaks,
  type CheckIn,
} from '@owluna/shared';
import { useLocalSearchParams } from 'expo-router';
import { ChartNoAxesColumn, Heart, LockKeyhole, Plus, Trash2 } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Animated, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FollowUp, NewCheckIn } from '@/components/journal-entry';
import { ComfortOffer, SuggestedActivity } from '@/components/journal-home';
import { SoftPress, useMeter } from '@/components/motion';
import { Panel } from '@/components/surface';
import { confirm } from '@/lib/confirm';
import { pendingEntry, useJournal } from '@/lib/journal';
import { usePersonal } from '@/lib/personal';
import { usePeriods } from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

function DayBar({ day, peak, today }: { day: string; peak: number | null; today: boolean }) {
  const c = useColors();
  const height = useMeter(peak === null ? 0 : 5 + peak * 6.6);
  const weekday = formatDateKey(day, { weekday: 'short' });
  return (
    <View
      style={s.bar}
      accessible
      accessibilityLabel={weekday + (peak === null ? ', no score' : ', peak ' + peak + ' out of 10')}
    >
      <Text style={[type.callout, { color: peak === null ? c.muted : c.text }]}>{peak ?? '–'}</Text>
      <View style={[s.track, c.depth.inset]}>
        <Animated.View
          style={[
            c.depth.fill,
            { height, width: '100%', borderRadius: 12, backgroundColor: today ? c.primary : c.accent },
          ]}
        />
      </View>
      <Text maxFontSizeMultiplier={1.2} style={[type.footnote, { color: today ? c.accentStrong : c.muted }]}>
        {weekday}
      </Text>
    </View>
  );
}

function Patterns({ today, onTry }: { today: string; onTry: (activity: string) => void }) {
  const c = useColors();
  const { entries } = useJournal();
  const { prefs } = usePersonal();
  // Observe the existing cache without triggering a network request.
  const periods = usePeriods(false);
  const comparison = prefs.insights ? cycleComparison(entries, periods.data ?? [], today) : null;
  const stats = comfortStats(entries);
  const week = weekPeaks(entries, today);
  return (
    <>
      <Panel title="Last seven days" icon={ChartNoAxesColumn}>
        <Text style={[type.callout, { color: c.muted }]}>Highest score each day · 0–10</Text>
        <View style={s.row}>
          {week.map(({ day, peak }) => (
            <DayBar key={day} day={day} peak={peak} today={day === today} />
          ))}
        </View>
        <Text style={[type.footnote, { color: c.muted }]}>A dash means no score was logged.</Text>
      </Panel>
      {comparison && (
        <>
          <SuggestedActivity onTry={onTry} />
          <Panel title="Your first two cycle days">
            <Text style={[type.callout, { color: c.text }]}>
              {comparison.higherDay
                ? 'Your highest recorded score was greater on day ' +
                  comparison.higherDay +
                  ' in ' +
                  comparison.count +
                  ' of ' +
                  comparison.pairs +
                  ' cycles with both days logged.'
                : comparison.pairs < 3
                  ? 'Log both days in at least three completed cycles for a comparison. You have ' +
                    comparison.pairs +
                    ' so far.'
                  : 'Neither day was consistently higher across ' + comparison.pairs + ' cycles with both days logged.'}
            </Text>
            <Text style={[type.footnote, { color: c.muted }]}>
              Looks back up to six completed cycles. This describes past check-ins only.
            </Text>
          </Panel>
        </>
      )}
      {!!stats.length && (
        <Panel title="Your comfort ratings" icon={Heart}>
          {stats.map((r) => (
            <View style={s.row} key={r.activity}>
              <Text style={[type.callout, { color: c.text, flex: 1 }]}>{r.activity}</Text>
              <Text style={[type.footnote, { color: c.accentStrong }]}>
                {r.better} of {r.total} better
              </Text>
            </View>
          ))}
          <Text style={[type.footnote, { color: c.muted }]}>
            Based on how you felt afterward. Other things may have affected your pain.
          </Text>
        </Panel>
      )}
    </>
  );
}

const stamp = (m: { at: number; zone: string }) =>
  new Date(m.at).toLocaleString('en-GB', {
    timeZone: m.zone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

function RecordRow({ entry: e }: { entry: CheckIn }) {
  const c = useColors();
  const { remove, busy } = useJournal();
  return (
    <View style={[s.record, { borderColor: c.border }]}>
      <View style={s.row}>
        <Text style={[type.headline, { color: c.accentStrong }]}>{e.score}/10</Text>
        <Text style={[type.footnote, { flex: 1, color: c.muted }]}>{stamp(e)}</Text>
        <SoftPress
          role="button"
          accessibilityLabel={'Delete check-in ' + stamp(e)}
          disabled={busy}
          style={s.trash}
          onPress={() =>
            confirm(
              'Delete check-in?',
              'Remove this entry and its follow-up from this phone? Your daily log will stay unchanged.',
              'Delete',
              () => void remove(e.id),
            )
          }
        >
          <Trash2 color={c.muted} size={18} />
        </SoftPress>
      </View>
      {e.locations.length + e.sensations.length > 0 && (
        <Text style={[type.callout, { color: c.text }]}>{[...e.locations, ...e.sensations].join(' · ')}</Text>
      )}
      {!!e.impacts.length && <Text style={[type.footnote, { color: c.muted }]}>Affected · {e.impacts.join(', ')}</Text>}
      {e.activity && (
        <Text style={[type.callout, { color: c.text }]}>
          {e.activity} · {e.outcome?.rating ?? (e.skipped ? 'Skipped' : 'Awaiting follow-up')}
        </Text>
      )}
      {e.outcome && (
        <Text style={[type.footnote, { color: c.muted }]}>
          After {e.outcome.score === undefined ? '' : e.outcome.score + '/10 · '}
          {stamp(e.outcome)}
        </Text>
      )}
    </View>
  );
}

export default function JournalScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const zone = useProfile(false).data!.timezone;
  const { prefs } = usePersonal();
  const { entries, clock, status, retry, error, busy, clear, reminder, remind } = useJournal();
  const { start, followUp } = useLocalSearchParams<{ start?: string; followUp?: string }>();
  const [compose, open] = useState(start === '1' || start === 'suggestion');
  const [preset, setPreset] = useState(start);
  const [limit, show] = useState(10);
  const [initial, setInitial] = useState<string>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const pending = entries.filter(pendingEntry);
  const target = pending.findIndex((e) => e.id === followUp);
  if (target > 0) pending.unshift(...pending.splice(target, 1));
  const today = toLocalDateKey(clock, zone);
  const [all, expand] = useState(false);
  function changeComposer(next: boolean, activity?: string) {
    scroll.current?.scrollTo({ y: 0, animated: false });
    open(next);
    setInitial(activity);
    setPreset(undefined);
  }
  return (
    <ScrollView
      ref={scroll}
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[s.screen, { paddingBottom: insets.bottom + 32 }]}
    >
      {status === 'loading' ? (
        <ActivityIndicator color={c.primary} />
      ) : status === 'failed' ? (
        <Panel title="Journal unavailable">
          <Text role="alert" style={[type.body, { color: c.text }]}>
            Couldn’t read your journal. Nothing has been overwritten.
          </Text>
          <Button label="Try again" onPress={retry} />
        </Panel>
      ) : compose ? (
        <NewCheckIn
          zone={zone}
          initial={
            initial ??
            (preset === 'suggestion' ? recommend(entries, prefs.comforts, prefs.insights)?.activity : undefined)
          }
          expanded={preset === '1'}
          close={() => changeComposer(false)}
        />
      ) : (
        <>
          <View style={s.row}>
            <LockKeyhole size={17} color={c.accentStrong} />
            <Text style={[type.callout, { color: c.muted, flex: 1 }]}>
              {Platform.OS === 'web' ? 'Private preview · clears on reload' : 'Private · saved only on this phone'}
            </Text>
          </View>
          <Button
            label="New check-in"
            icon={<Plus size={22} color={c.onPrimary} />}
            onPress={() => changeComposer(true)}
          />
          {!!error && (
            <Text role="alert" style={[type.callout, { color: c.error }]}>
              {error}
            </Text>
          )}
          <ComfortOffer journal />
          {pending.slice(0, all ? undefined : 1).map((e) => (
            <FollowUp key={e.id} entry={e} zone={zone} />
          ))}
          {pending.length > 1 && (
            <Button
              variant="plain"
              label={all ? 'Show one follow-up' : 'See all ' + pending.length + ' follow-ups'}
              onPress={() => expand(!all)}
            />
          )}
          {reminder && !pending.some((e) => e.id === reminder.id) && (
            <Button variant="plain" label="Cancel outstanding reminder" onPress={() => remind()} />
          )}
          {entries.length ? (
            <>
              <Patterns today={today} onTry={(activity) => changeComposer(true, activity)} />
              <Panel title="Check-in history">
                {entries.slice(0, limit).map((e) => (
                  <RecordRow key={e.id} entry={e} />
                ))}
                {entries.length > limit && (
                  <Button label="Show older check-ins" variant="plain" onPress={() => show(limit + 10)} />
                )}
              </Panel>
              <Button
                label="Erase private journal"
                variant="plain"
                disabled={busy}
                onPress={() =>
                  confirm(
                    'Erase private journal?',
                    'Delete all local check-ins, ratings, learned patterns and follow-up reminders? Your synced daily logs will stay unchanged.',
                    'Erase',
                    () => void clear(),
                  )
                }
              />
            </>
          ) : (
            <Panel title="A little more than a daily score" icon={Heart}>
              <Text style={[type.body, { color: c.text }]}>
                Check in as often as you like. Add what you tried, come back to rate it, and see your week take shape
                here.
              </Text>
              <Text style={[type.callout, { color: c.muted }]}>
                Private entries stay separate from your daily log. Quick pain saves from Home also appear here.
              </Text>
            </Panel>
          )}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { gap: 18, padding: 20, maxWidth: 500, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  bar: { flex: 1, gap: 5, alignItems: 'center' },
  track: { height: 80, width: 24, justifyContent: 'flex-end', padding: 3, borderRadius: 14 },
  record: { borderTopWidth: StyleSheet.hairlineWidth, gap: 3, paddingBottom: 8 },
  trash: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
});
