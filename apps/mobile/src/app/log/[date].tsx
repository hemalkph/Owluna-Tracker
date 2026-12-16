import { Stamp } from '@/components/motion';
import { Luna } from '@/components/luna';
import { PainInput } from '@/components/pain-check';
import { Medallion, Panel } from '@/components/surface';
import {
  formatDateKey,
  isBleedingFlow,
  isDateInPeriod,
  isDateKey,
  radius,
  spacing,
  toLocalDateKey,
  type DateKey,
  type Flow,
} from '@owluna/shared';
import { usePersonal } from '@/lib/personal';
import { router, useLocalSearchParams } from 'expo-router';
import { Activity, Check, CloudOff, Droplet, Lock, NotebookPen } from 'lucide-react-native';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ask } from '@/lib/confirm';
import { ThemeContext } from '@/lib/preferences';
import {
  isOffline,
  saveErrorMessage,
  useDailyLog,
  usePeriods,
  useSaveDailyLog,
  useSavePeriod,
  type DayLog,
  type Period,
} from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

const FLOWS: [Flow, string][] = [
  ['none', 'None'],
  ['spotting', 'Spotting'],
  ['light', 'Light'],
  ['medium', 'Medium'],
  ['heavy', 'Heavy'],
];

const SYMPTOMS: [string, string][] = [
  ['cramps', 'Cramps'],
  ['back_pain', 'Back pain'],
  ['headache', 'Headache'],
  ['nausea', 'Nausea'],
  ['bloating', 'Bloating'],
  ['fatigue', 'Fatigue'],
];

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function LogDay() {
  const c = useColors();
  const { date } = useLocalSearchParams<{ date: string }>();
  const profile = useProfile().data!;
  const today = toLocalDateKey(new Date(), profile.timezone);
  const valid = isDateKey(date) && date <= today;
  const log = useDailyLog(valid ? date : today);
  const periods = usePeriods();

  if (!valid) return <Message text="You can only log today or an earlier day." />;
  if (log.isPending) return <ActivityIndicator color={c.accentStrong} style={styles.fill} />;
  const offlineStart = log.isError && log.data === undefined && isOffline(log.error);
  if (log.isError && log.data === undefined && !offlineStart) {
    return <Message text="Can’t load this day right now. Check your connection." retry={() => log.refetch()} />;
  }
  // Keyed by date so the form starts fresh from what's saved for that day.
  return (
    <LogForm
      key={date}
      date={date}
      today={today}
      initial={log.data ?? null}
      periods={periods.data}
      offline={offlineStart}
    />
  );
}

function LogForm({
  date,
  today,
  initial,
  periods,
  offline,
}: {
  date: DateKey;
  today: DateKey;
  initial: DayLog | null;
  periods: Period[] | undefined;
  offline: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const save = useSaveDailyLog();
  const savePeriod = useSavePeriod();
  const { feedback } = usePersonal();
  const { reduced } = useContext(ThemeContext);
  const [saved, setSaved] = useState(false);
  const [pain, setPain] = useState<number | null>(initial?.pain ?? null);
  const [flow, setFlow] = useState<Flow | null>(initial?.flow ?? null);
  const [symptoms, setSymptoms] = useState<string[]>(initial?.symptoms ?? []);
  const [note, setNote] = useState(initial?.note ?? '');

  const toggleSymptom = (s: string) =>
    setSymptoms((now) => (now.includes(s) ? now.filter((x) => x !== s) : [...now, s]));

  const submit = () =>
    save.mutate(
      { date, log: { pain, flow, symptoms, note } },
      {
        onSuccess: ({ queued }) => {
          feedback();
          const newlyBleeding = isBleedingFlow(flow) && initial?.flow !== flow;
          const shouldPromptPeriod =
            !queued && newlyBleeding && periods !== undefined && !isDateInPeriod(periods, date, today);
          if (shouldPromptPeriod) {
            const when = date === today ? 'today' : formatDateKey(date, { day: 'numeric', month: 'short' });
            ask(
              'Mark as period start?',
              `Add ${when} as the first day of your period?`,
              'Mark start',
              'Just save log',
              () => savePeriod.mutate({ startDate: date, endDate: null }, { onSettled: close }),
              close,
            );
          } else {
            setSaved(true);
          }
        },
      },
    );

  // Hold the stamp long enough to read, then go back.
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(close, reduced ? 500 : 850);
    return () => clearTimeout(timer);
  }, [saved, reduced]);

  return (
    <View style={[styles.fill, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderBottomColor: c.border }]}>
        <Button label="Cancel" variant="plain" onPress={close} />
        <Text role="heading" style={[type.headline, { color: c.text }]}>
          {formatDateKey(date, { weekday: 'short', day: 'numeric', month: 'short' })}
        </Text>
        <Button label="Save" variant="plain" busy={save.isPending || savePeriod.isPending} onPress={submit} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.form, { paddingBottom: insets.bottom + spacing[10] }]}
      >
        {offline && (
          <View style={[styles.offlineBanner, c.depth.inset]}>
            <CloudOff color={c.accentStrong} size={16} />
            <Text style={[type.footnote, { color: c.muted, flex: 1 }]}>
              You’re offline. Saving keeps this on your phone and syncs when you’re back online.
            </Text>
          </View>
        )}

        {save.isError && (
          <Text role="alert" style={[type.footnote, { color: c.error }]}>
            {saveErrorMessage(save.error)}
          </Text>
        )}

        <Panel>
          <View style={styles.painRow}>
            <Text role="heading" style={[type.title, { color: c.text }]}>
              Pain level
            </Text>
            <Button label="Clear" variant="plain" disabled={pain === null} onPress={() => setPain(null)} />
          </View>
          <PainInput n={pain} choose={setPain} disabled={save.isPending} />
        </Panel>

        <Section title="Flow">
          <View style={styles.chips}>
            {FLOWS.map(([value, label]) => (
              <Chip
                key={value}
                label={label}
                selected={flow === value}
                onPress={() => setFlow(flow === value ? null : value)}
              />
            ))}
          </View>
        </Section>

        <Section title="Symptoms">
          <View style={styles.chips}>
            {SYMPTOMS.map(([value, label]) => (
              <Chip
                key={value}
                label={label}
                selected={symptoms.includes(value)}
                onPress={() => toggleSymptom(value)}
              />
            ))}
          </View>
        </Section>

        <Section title="Note">
          <TextInput
            accessibilityLabel="Note"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={2000}
            placeholder="Anything you want to remember"
            placeholderTextColor={c.muted}
            style={[styles.note, type.body, { color: c.text, ...c.depth.inset, borderColor: c.border }]}
          />
          <View style={styles.private}>
            <Lock color={c.muted} size={16} />
            <Text style={[type.footnote, { color: c.muted }]}>Only you can see this note.</Text>
          </View>
        </Section>
      </ScrollView>

      {saved && (
        <View style={[styles.saved, { backgroundColor: c.background }]} accessibilityLiveRegion="polite">
          <Stamp>
            <Luna
              pose={pain != null && pain >= 4 ? 'comfort' : 'celebrating'}
              size={144}
              fallback={<Medallion icon={Check} size={96} />}
            />
          </Stamp>
          <Text role="alert" style={[type.title, { color: c.success }]}>
            Saved
          </Text>
        </View>
      )}
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const c = useColors();
  const Icon = title === 'Flow' ? Droplet : title === 'Symptoms' ? Activity : NotebookPen;
  return (
    <View style={styles.section}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
        <Icon color={c.accentStrong} size={20} />
        <Text role="heading" style={[type.headline, { color: c.text }]}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

function Message({ text, retry }: { text: string; retry?: () => void }) {
  const c = useColors();
  return (
    <View style={[styles.fill, styles.message, { backgroundColor: c.background }]}>
      <Text style={[type.body, { color: c.text, textAlign: 'center' }]}>{text}</Text>
      {retry && <Button label="Try again" variant="tint" onPress={retry} />}
      <Button label="Close" variant="plain" onPress={close} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  form: { padding: spacing[5], gap: spacing[6] },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radius.input,
  },
  section: { gap: spacing[3] },
  painRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  note: {
    minHeight: 120,
    borderWidth: 1,
    borderRadius: radius.input,
    padding: spacing[4],
    textAlignVertical: 'top',
  },
  private: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  message: { alignItems: 'center', justifyContent: 'center', gap: spacing[4], padding: spacing[5] },
  saved: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: spacing[4] },
});
