import { SuggestedActivity } from './journal-home';
import { router } from 'expo-router';
import { Check, Heart, MoonStar } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View, Text } from 'react-native';

import { activities, toggle, usePersonal } from '@/lib/personal';
import { useNotes } from '@/lib/queries';
import { type, useColors } from '@/lib/theme';
import { SoftPress } from './motion';
import { Panel } from './surface';

export function ComfortSwitch() {
  const { comfort, setComfort } = usePersonal();
  const c = useColors();
  return (
    <SoftPress
      role="switch"
      aria-checked={comfort}
      accessibilityLabel="Comfort mode"
      onPress={() => setComfort(!comfort)}
      style={[
        comfort ? c.depth.inset : c.depth.control,
        {
          borderRadius: 24,
          minHeight: 46,
          paddingHorizontal: 8,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
        },
      ]}
    >
      <MoonStar color={c.accentStrong} size={18} />
      <Text style={[type.callout, { color: c.text, flexShrink: 1, textAlign: 'center' }]}>
        {comfort ? 'Leave comfort mode' : 'Comfort mode'}
      </Text>
    </SoftPress>
  );
}

export function Activities({ edit = false }: { edit?: boolean }) {
  const { prefs, change } = usePersonal();
  const [done, setDone] = useState<string[]>([]);
  const [end, setEnd] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(60);
  const c = useColors();
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSeconds(left);
      if (!left) {
        setEnd(null);
        setDone((prev) => [activities[0], ...prev]);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [end]);
  const list = edit ? activities : prefs.comforts;
  return (
    <View style={{ gap: 9 }}>
      <Text style={[type.headline, { color: c.text }]}>{edit ? 'Favorite activities' : 'A moment for you'}</Text>
      {edit && <Text style={[type.callout, { color: c.muted }]}>Choose what appears in Comfort mode.</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {list.map((item) => {
          const checked = (edit ? prefs.comforts : done).includes(item);
          const timer = !edit && item === activities[0];
          return (
            <SoftPress
              key={item}
              role={timer ? 'button' : 'checkbox'}
              accessibilityState={{ checked }}
              onPress={() => {
                if (edit) change({ comforts: toggle(prefs.comforts, item) });
                else if (timer) {
                  setDone((prev) => prev.filter((key) => key !== item));
                  setSeconds(60);
                  setEnd(end ? null : Date.now() + 60000);
                } else setDone(toggle(done, item));
              }}
              style={[
                checked ? c.depth.inset : c.depth.control,
                {
                  minHeight: 48,
                  flexGrow: 1,
                  borderRadius: 20,
                  paddingHorizontal: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 6,
                },
              ]}
            >
              {checked && <Check color={c.accentStrong} size={17} />}
              <Text style={[type.callout, { color: checked ? c.accentStrong : c.text }]}>
                {timer && end ? 'Quiet minute · ' + seconds + 's · Stop' : item}
              </Text>
            </SoftPress>
          );
        })}
      </View>
      {!edit && (
        <Text style={[type.footnote, { color: c.muted }]}>
          To compare before and after, start a private check-in first.
        </Text>
      )}
      {!edit && (
        <SoftPress
          role="button"
          onPress={() => router.push({ pathname: '/journal', params: { start: '1' } })}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text style={[type.callout, { color: c.accentStrong }]}>Track an activity →</Text>
        </SoftPress>
      )}
    </View>
  );
}

export function ComfortContent() {
  const { prefs } = usePersonal();
  const c = useColors();
  const notes = useNotes();
  const note = prefs.favorites.map((id) => notes.data?.find((n) => n.id === id)).find(Boolean);
  return (
    <View style={{ gap: 24, marginTop: 18 }}>
      {prefs.showNote && note && (
        <SoftPress role="button" onPress={() => router.push({ pathname: '/note/[id]', params: { id: note.id } })}>
          <Panel title="A favorite note" icon={Heart}>
            <Text style={[type.body, { color: c.text }]} numberOfLines={4}>
              {note.body}
            </Text>
          </Panel>
        </SoftPress>
      )}
      <SuggestedActivity />
      {prefs.comforts.length > 0 && <Activities />}
    </View>
  );
}
