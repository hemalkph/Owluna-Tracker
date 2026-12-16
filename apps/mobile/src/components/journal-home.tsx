import { recommend, offerComfort } from '@owluna/shared';
import { router } from 'expo-router';
import { ChartNoAxesColumn, MoonStar } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { pendingEntry, useJournal } from '@/lib/journal';
import { usePersonal } from '@/lib/personal';
import { type, useColors } from '@/lib/theme';
import { SoftPress, Reveal } from './motion';
import { Panel } from './surface';
import { Button } from './button';

export function JournalLink() {
  const c = useColors();
  const { entries } = useJournal();
  const waiting = entries.some(pendingEntry);
  return (
    <SoftPress
      role="button"
      accessibilityLabel={waiting ? 'Pain journal, follow-up pending' : 'Pain journal'}
      onPress={() => router.push('/journal')}
      style={({ pressed }) => [
        pressed ? c.depth.inset : c.depth.control,
        {
          flex: 1,
          minHeight: 46,
          paddingHorizontal: 8,
          borderRadius: 24,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        },
      ]}
    >
      <ChartNoAxesColumn color={c.accentStrong} size={18} />
      <Text style={[type.callout, { color: c.text, flexShrink: 1, textAlign: 'center' }]}>Pain journal</Text>
      {waiting && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accentStrong }} />}
    </SoftPress>
  );
}

export function ComfortOffer({ journal = false }: { journal?: boolean }) {
  const c = useColors();
  const { entries, clock, dismissed, dismiss } = useJournal();
  const { prefs, comfort, setComfort } = usePersonal();
  const reading = offerComfort(entries, clock.getTime(), prefs.comfortAt, prefs.insights, dismissed);
  if (comfort || !reading) return null;
  return (
    <Reveal style={{ marginTop: 16 }}>
      <Panel title="Would a quieter screen help?" icon={MoonStar}>
        <Text style={[type.callout, { color: c.muted }]}>
          Your last check-in was {reading.score}/10. Comfort mode pauses motion and vibration.
        </Text>
        <Button
          label="Enter comfort mode"
          onPress={() => {
            dismiss(reading.at);
            setComfort(true);
            if (journal) router.navigate('/');
          }}
        />
        <Button label="Not now" variant="plain" onPress={() => dismiss(reading.at)} />
      </Panel>
    </Reveal>
  );
}

export function SuggestedActivity({ onTry }: { onTry?: (activity: string) => void }) {
  const { prefs } = usePersonal();
  const { entries } = useJournal();
  const c = useColors();
  const suggestion = recommend(entries, prefs.comforts, prefs.insights);
  if (!suggestion) return null;
  return (
    <Panel title="From your check-ins">
      <Text style={[type.body, { color: c.text }]}>
        You felt better after “{suggestion.activity}” in {suggestion.better} of {suggestion.total} ratings.
      </Text>
      <Button
        variant="tint"
        label={'Try again · ' + suggestion.activity}
        onPress={() =>
          onTry ? onTry(suggestion.activity) : router.push({ pathname: '/journal', params: { start: 'suggestion' } })
        }
      />
    </Panel>
  );
}
