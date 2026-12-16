import { Reveal, SoftPress, Stamp } from '@/components/motion';
import { Panel, Medallion } from '@/components/surface';
import {
  formatDateKey,
  isDateKey,
  painWord,
  radius,
  spacing,
  toLocalDateKey,
  type DateKey,
  type Flow,
} from '@owluna/shared';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Lock,
  Smile,
  Meh,
  Frown,
  Angry,
  HeartPulse,
  Minus,
  Plus,
  Droplet,
  NotebookPen,
  Activity,
  Check,
} from 'lucide-react-native';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ThemeContext } from '@/lib/preferences';
import { saveErrorMessage, useDailyLog, useSaveDailyLog, type DayLog } from '@/lib/queries';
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

  if (!valid) return <Message text="You can only log today or an earlier day." />;
  if (log.isPending) return <ActivityIndicator color={c.accentStrong} style={styles.fill} />;
  if (log.isError && log.data === undefined) {
    return <Message text="Can’t load this day right now. Check your connection." retry={() => log.refetch()} />;
  }
  // Keyed by date so the form starts fresh from what's saved for that day.
  return <LogForm key={date} date={date} initial={log.data} />;
}

function LogForm({ date, initial }: { date: DateKey; initial: DayLog | null }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const save = useSaveDailyLog();
  const { reduced } = useContext(ThemeContext);
  const [saved, setSaved] = useState(false);
  const [pain, setPain] = useState<number | null>(initial?.pain ?? null);
  const [flow, setFlow] = useState<Flow | null>(initial?.flow ?? null);
  const [symptoms, setSymptoms] = useState<string[]>(initial?.symptoms ?? []);
  const [note, setNote] = useState(initial?.note ?? '');

  const Face = pain === null ? HeartPulse : pain < 2 ? Smile : pain < 5 ? Meh : pain < 8 ? Frown : Angry;
  const adjust = (delta: number) => (
    <SoftPress
      role="button"
      accessibilityLabel={delta < 0 ? 'Decrease pain' : 'Increase pain'}
      disabled={delta < 0 ? pain === 0 : pain === 10}
      onPress={() => setPain(Math.max(0, Math.min(10, (pain ?? 0) + delta)))}
      style={[styles.adjust, c.depth.control]}
    >
      {delta < 0 ? <Minus color={c.accentStrong} /> : <Plus color={c.accentStrong} />}
    </SoftPress>
  );

  const toggleSymptom = (s: string) =>
    setSymptoms((now) => (now.includes(s) ? now.filter((x) => x !== s) : [...now, s]));

  const submit = () =>
    save.mutate(
      { date, log: { pain, flow, symptoms, note } },
      {
        onSuccess: () => {
          if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setSaved(true);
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
        <Button label="Save" variant="plain" busy={save.isPending} onPress={submit} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.form, { paddingBottom: insets.bottom + spacing[10] }]}
      >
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
          <View style={styles.painRow}>
            {adjust(-1)}
            <View style={{ alignItems: 'center', gap: 8, flex: 1 }}>
              <Reveal key={String(pain)}>
                <Medallion icon={Face} size={74} />
              </Reveal>
              <Text accessibilityLiveRegion="polite" style={[type.headline, { color: c.text }]}>
                {pain === null ? 'Not logged' : `${pain} · ${painWord(pain)}`}
              </Text>
            </View>
            {adjust(1)}
          </View>
          <Slider
            accessibilityLabel="Pain level, 0 to 10"
            accessibilityValue={{
              min: 0,
              max: 10,
              now: pain ?? 0,
              text: pain === null ? 'Not logged' : `${pain}, ${painWord(pain)}`,
            }}
            minimumValue={0}
            maximumValue={10}
            step={1}
            value={pain ?? 0}
            onSlidingStart={() => pain === null && setPain(0)}
            onValueChange={(v) => setPain(Math.round(v))}
            minimumTrackTintColor={pain === null ? c.border : c.accent}
            maximumTrackTintColor={c.accentTint}
            thumbTintColor={pain === null ? c.muted : c.accentStrong}
            style={styles.slider}
          />
          <View style={styles.scale}>
            <Text style={[type.footnote, { color: c.muted }]}>0</Text>
            <Text style={[type.footnote, { color: c.muted }]}>10</Text>
          </View>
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
            <Medallion icon={Check} size={96} />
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
  section: { gap: spacing[3] },
  painRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  adjust: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  slider: { height: 44, marginBottom: -12 },
  scale: { flexDirection: 'row', justifyContent: 'space-between' },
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
