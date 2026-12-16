import { impacts, locations, sensations, type CheckIn, ratings, type Rating } from '@owluna/shared';
import { LockKeyhole, Heart, Bell } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { activities, toggle, usePersonal } from '@/lib/personal';
import { useJournal } from '@/lib/journal';
import { type, useColors } from '@/lib/theme';
import { Button } from './button';
import { Chip } from './chip';
import { PainInput } from './pain-check';
import { Reveal } from './motion';
import { Panel } from './surface';

function Options({
  title,
  options,
  selected,
  pick,
}: {
  title: string;
  options: readonly string[];
  selected: string[];
  pick: (choice: string) => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 10 }}>
      <Text style={[type.headline, { color: c.text }]}>{title}</Text>
      <View style={s.choices}>
        {options.map((item) => (
          <Chip key={item} label={item} selected={selected.includes(item)} onPress={() => pick(item)} />
        ))}
      </View>
    </View>
  );
}

export function NewCheckIn({
  zone,
  initial,
  close,
  expanded,
}: {
  zone: string;
  initial?: string;
  expanded: boolean;
  close: (saved: boolean) => void;
}) {
  const c = useColors();
  const { add, busy, error } = useJournal();
  const { feedback } = usePersonal();
  const [score, setScore] = useState<number | null>(null);
  const [where, place] = useState<string[]>([]);
  const [what, describe] = useState<string[]>([]);
  const [impact, affect] = useState<string[]>([]);
  const [activity, select] = useState<string | undefined>(initial);
  const [more, expand] = useState(expanded);

  async function save() {
    if (score === null || busy) return;
    const ok = await add({ score, locations: where, sensations: what, impacts: impact, activity }, zone);
    if (ok) {
      feedback();
      close(true);
    }
  }
  return (
    <Reveal style={{ gap: 16 }}>
      <Panel title="How are you feeling?" icon={LockKeyhole}>
        <Text style={[type.callout, { color: c.muted }]}>
          {Platform.OS === 'web'
            ? 'Preview only · clears on reload.'
            : 'Only on this phone. This won’t change your shared daily score.'}
        </Text>
        <PainInput n={score} choose={setScore} disabled={busy} />
        {activity && <Text style={[type.callout, { color: c.accentStrong }]}>Before · {activity}</Text>}
        <Button
          variant="plain"
          label={more ? 'Hide details' : 'Add details or an activity'}
          onPress={() => expand(!more)}
        />
        {more && (
          <Reveal style={{ gap: 20 }}>
            <Options
              title="Where do you feel it?"
              options={locations}
              selected={where}
              pick={(v) => place(toggle(where, v))}
            />
            <Options
              title="What does it feel like?"
              options={sensations}
              selected={what}
              pick={(v) => describe(toggle(what, v))}
            />
            <Options
              title="What’s harder today?"
              options={impacts}
              selected={impact}
              pick={(v) => affect(toggle(impact, v))}
            />
            <Options
              title="What will you try?"
              options={activities}
              selected={activity ? [activity] : []}
              pick={(v) => select(v === activity ? undefined : v)}
            />
          </Reveal>
        )}
        {activity && (
          <Text style={[type.footnote, { color: c.muted }]}>
            Come back later to rate how you felt. You can skip the follow-up.
          </Text>
        )}
        {!!error && (
          <Text role="alert" style={[type.callout, { color: c.error }]}>
            {error}
          </Text>
        )}
        <Button label="Save private check-in" busy={busy} disabled={score === null} onPress={save} />
        <Button label="Cancel" variant="plain" disabled={busy} onPress={() => close(false)} />
      </Panel>
    </Reveal>
  );
}

export function FollowUp({ entry, zone }: { entry: CheckIn; zone: string }) {
  const c = useColors();
  const { busy, finish, reminder, remind } = useJournal();
  const { feedback } = usePersonal();
  const [rating, rate] = useState<Rating>();
  const [after, setAfter] = useState<number | null>(null);
  const [show, expand] = useState(false);
  const scheduled = reminder?.id === entry.id;
  const time = new Date(entry.at).toLocaleString('en-GB', {
    timeZone: entry.zone,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  async function complete() {
    if (rating && (await finish(entry.id, zone, rating, show ? (after ?? undefined) : undefined))) feedback();
  }
  return (
    <Panel title={entry.activity} icon={Heart}>
      <Text style={[type.callout, { color: c.muted }]}>
        {time} · Before {entry.score}/10
      </Text>
      <Text style={[type.headline, { color: c.text }]}>How do you feel now?</Text>
      <View style={s.choices}>
        {ratings.map((r) => (
          <Chip label={r} key={r} selected={rating === r} onPress={() => rate(r)} />
        ))}
      </View>
      {rating ? (
        <>
          <Button
            variant="plain"
            label={show ? 'Skip after score' : 'Add an after score'}
            onPress={() => expand(!show)}
          />
          {show && <PainInput n={after} choose={setAfter} disabled={busy} />}
          <Button label="Save follow-up" disabled={show && after === null} busy={busy} onPress={complete} />
        </>
      ) : (
        Platform.OS !== 'web' && (
          <>
            <Button
              label={scheduled ? 'Cancel reminder' : reminder ? 'Replace reminder · 30 min' : 'Remind me in 30 min'}
              variant="tint"
              disabled={busy}
              icon={<Bell size={18} color={c.accentStrong} />}
              onPress={() => remind(scheduled ? undefined : entry.id)}
            />
            {scheduled && (
              <Text style={[type.footnote, { color: c.muted }]}>
                Quiet reminder set for{' '}
                {new Date(reminder.due).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            )}
          </>
        )
      )}
      <Button label="Skip follow-up" variant="plain" disabled={busy} onPress={() => finish(entry.id, zone)} />
    </Panel>
  );
}
const s = StyleSheet.create({ choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } });
