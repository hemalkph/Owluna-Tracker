import { Medallion } from '@/components/surface';
import { Luna } from '@/components/luna';
import { Reveal, SoftPress } from '@/components/motion';
import { radius, spacing, toLocalDateKey, type DateKey } from '@owluna/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, MoonStar, CalendarDays, Droplet, CalendarHeart } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { saveErrorMessage } from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { type, useColors } from '@/lib/theme';

type Answers = { name?: string; cycleLength?: number; periodLength?: number; lastStart?: DateKey };

const STEPS = [
  { key: 'name', title: 'What should we call you?', hint: 'Your partner sees this name too.' },
  {
    key: 'cycleLength',
    title: 'How long is your cycle, usually?',
    hint: 'From the first day of one period to the first day of the next.',
  },
  {
    key: 'periodLength',
    title: 'How many days does your period usually last?',
    hint: 'A rough guess is fine. Owluna learns as you log.',
  },
  { key: 'lastStart', title: 'When did your last period start?', hint: 'This lets Owluna estimate your next one.' },
] as const;

export default function Onboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const profile = useProfile().data!;
  const today = toLocalDateKey(new Date(), profile.timezone);

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [name, setName] = useState('');
  const [cycleLength, setCycleLength] = useState(profile.cycle_length);
  const [periodLength, setPeriodLength] = useState(profile.period_length);
  const [lastStart, setLastStart] = useState<DateKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  const finish = async (final: Answers) => {
    setBusy(true);
    setError(null);
    try {
      if (final.lastStart) {
        // Ignore a duplicate so a retry after a failed profile update doesn't fail here.
        const { error: periodError } = await supabase
          .from('period_entries')
          .upsert({ start_date: final.lastStart }, { onConflict: 'user_id,start_date', ignoreDuplicates: true });
        if (periodError) throw periodError;
      }
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          ...(final.name && { display_name: final.name }),
          ...(final.cycleLength && { cycle_length: final.cycleLength }),
          ...(final.periodLength && { period_length: final.periodLength }),
          onboarded_at: new Date().toISOString(),
        })
        .eq('id', profile.id);
      if (profileError) throw profileError;
      // The root layout sees onboarded_at and moves on to Home.
      await queryClient.invalidateQueries();
    } catch (e) {
      setError(saveErrorMessage(e));
      setBusy(false);
    }
  };

  const advance = (next: Answers) => {
    setAnswers(next);
    if (last) finish(next);
    else setStep(step + 1);
  };

  const value = { name: name.trim() || undefined, cycleLength, periodLength, lastStart: lastStart ?? undefined }[
    current.key
  ];
  const skip = () => {
    const rest = { ...answers };
    delete rest[current.key];
    advance(rest);
  };
  const next = () => advance({ ...answers, [current.key]: value });

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top + spacing[4] }]}
    >
      <View style={styles.top}>
        <View style={styles.dots} accessible accessibilityLabel={`Step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <View
              key={s.key}
              style={[
                styles.dot,
                { width: i === step ? 26 : 8, backgroundColor: i <= step ? c.accentStrong : c.border },
              ]}
            />
          ))}
        </View>
        <Button label="Skip all" variant="plain" disabled={busy} onPress={() => finish(answers)} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Reveal key={current.key} style={styles.body}>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Luna
              pose={(['winking', 'neutral', 'loving', 'happy'] as const)[step]}
              size={116}
              fallback={<Medallion size={98} icon={[MoonStar, CalendarDays, Droplet, CalendarHeart][step]} />}
            />
            <Text style={[type.footnote, { color: c.accentStrong }]}>
              Step {step + 1} of {STEPS.length}
            </Text>
          </View>
          <Text
            role="heading"
            style={[type.title, { color: c.text, textAlign: 'center', fontSize: 25, lineHeight: 32 }]}
          >
            {current.title}
          </Text>
          <Text style={[type.callout, { color: c.muted, textAlign: 'center', marginBottom: 12 }]}>{current.hint}</Text>

          {current.key === 'name' && (
            <TextInput
              accessibilityLabel="Nickname"
              value={name}
              onChangeText={setName}
              maxLength={50}
              autoFocus
              autoComplete="nickname"
              returnKeyType="next"
              onSubmitEditing={next}
              placeholder="Nickname"
              placeholderTextColor={c.muted}
              style={[styles.input, type.body, { color: c.text, ...c.depth.inset, borderColor: c.border }]}
            />
          )}
          {current.key === 'cycleLength' && (
            <Stepper value={cycleLength} onChange={setCycleLength} min={15} max={90} unit="days" />
          )}
          {current.key === 'periodLength' && (
            <Stepper value={periodLength} onChange={setPeriodLength} min={1} max={15} unit="days" />
          )}
          {current.key === 'lastStart' && (
            <DateField label="First day of your last period" value={lastStart} onChange={setLastStart} max={today} />
          )}

          {error && (
            <Text role="alert" style={[type.footnote, { color: c.error }]}>
              {error}
            </Text>
          )}
        </Reveal>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing[4] }]}>
        <Button label="Skip" variant="plain" disabled={busy} onPress={skip} />
        <View style={styles.continue}>
          <Button label={last ? 'Finish' : 'Continue'} busy={busy} disabled={value === undefined} onPress={next} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Stepper({
  value,
  onChange,
  min,
  max,
  unit,
}: {
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  unit: string;
}) {
  const c = useColors();
  const button = (label: string, icon: ReactNode, next: number) => (
    <SoftPress
      role="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: next < min || next > max }}
      disabled={next < min || next > max}
      onPress={() => onChange(next)}
      style={[styles.stepButton, c.depth.control, { opacity: next < min || next > max ? 0.4 : 1 }]}
    >
      {icon}
    </SoftPress>
  );
  return (
    <View style={styles.stepper}>
      {button('Fewer days', <Minus color={c.text} />, value - 1)}
      <Text accessibilityLiveRegion="polite" style={[type.display, styles.stepValue, { color: c.text }]}>
        {value} <Text style={[type.callout, { color: c.muted }]}>{unit}</Text>
      </Text>
      {button('More days', <Plus color={c.text} />, value + 1)}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: spacing[5] },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: spacing[2] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  body: { gap: spacing[4], paddingVertical: 26, paddingHorizontal: 6 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: radius.input, paddingHorizontal: spacing[4] },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[3],
    paddingTop: spacing[4],
  },
  stepButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 120, textAlign: 'center' },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[4] },
  continue: { flex: 1 },
});
