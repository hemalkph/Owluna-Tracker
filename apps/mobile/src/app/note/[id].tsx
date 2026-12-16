import { Medallion, Panel } from '@/components/surface';
import { Reveal } from '@/components/motion';
import { Mail } from 'lucide-react-native';
import { spacing } from '@owluna/shared';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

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
  const unread = note && !note.readAt;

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
        <Medallion icon={Mail} size={88} />
        <Text role="heading" style={[type.title, { color: c.text }]}>
          From {who ?? 'your partner'}
        </Text>
        <Text style={[type.footnote, { color: c.muted }]}>{formatNoteTime(note.deliverAt, profile.timezone)}</Text>
      </Reveal>
      <Panel>
        <Text selectable style={[type.body, { color: c.text, fontSize: 18, lineHeight: 30 }]}>
          {note.body}
        </Text>
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing[5], gap: spacing[3] },
  missing: { flex: 1, padding: spacing[5], textAlign: 'center' },
});
