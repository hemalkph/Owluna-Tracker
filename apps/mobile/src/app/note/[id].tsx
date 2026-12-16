import { Button } from '@/components/button';
import { Envelope } from '@/components/envelope';
import { Luna } from '@/components/luna';
import { toggle, usePersonal } from '@/lib/personal';
import { Panel } from '@/components/surface';
import { Reveal } from '@/components/motion';
import { Heart } from 'lucide-react-native';
import { spacing } from '@owluna/shared';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Platform, ScrollView, StyleSheet, Text } from 'react-native';

import { formatNoteTime } from '@/lib/format';
import { useMarkNoteRead, useNotes, usePartner } from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

export default function NoteView() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile().data!;
  const notes = useNotes();
  const partner = usePartner();
  const markRead = useMarkNoteRead();
  const note = notes.data?.find((n) => n.id === id);
  const { prefs, change, feedback, failed } = usePersonal();
  const favorite = prefs.favorites.includes(id);
  const unread = note && !note.readAt;
  // Still true after the read receipt lands, because this screen is the one that marked it.
  const fresh = unread || markRead.variables === id;

  useEffect(() => {
    if (unread) markRead.mutate(note.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mark once when an unread note opens
  }, [unread]);

  if (!note) {
    return (
      <Text style={[type.body, styles.missing, { color: c.muted, backgroundColor: c.background }]}>
        {notes.isPending ? '' : 'This note isn’t available.'}
      </Text>
    );
  }

  const who = partner.data?.status === 'active' ? partner.data.name : null;
  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={styles.screen}>
      <Reveal style={{ alignItems: 'center', gap: 8, paddingVertical: 16 }}>
        <Luna pose={favorite ? 'hearts' : fresh ? 'kissing' : 'loving'} size={156} fallback={<Envelope open />} />
        <Text
          role="heading"
          style={[
            type.title,
            {
              color: c.text,
              fontSize: 26,
              lineHeight: 36,
              fontFamily: Platform.select({ android: 'cursive', ios: 'Snell Roundhand', default: 'cursive' }),
            },
          ]}
        >
          From {who ?? 'your partner'}
        </Text>
        <Text style={[type.footnote, { color: c.muted }]}>{formatNoteTime(note.deliverAt, profile.timezone)}</Text>
      </Reveal>
      <Panel>
        <Text selectable style={[type.body, { color: c.text, fontSize: 18, lineHeight: 30 }]}>
          {note.body}
        </Text>
      </Panel>
      <Button
        variant="tint"
        label={favorite ? 'Remove from favorites' : 'Save to favorites'}
        icon={<Heart size={20} color={c.accentStrong} fill={favorite ? c.accent : 'transparent'} />}
        onPress={() => {
          change({ favorites: toggle(prefs.favorites, id) });
          feedback();
        }}
      />
      {failed && (
        <Text role="alert" style={[type.callout, { color: c.error }]}>
          Couldn’t save favorites on this phone.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing[5], gap: spacing[3] },
  missing: { flex: 1, padding: spacing[5], textAlign: 'center' },
});
