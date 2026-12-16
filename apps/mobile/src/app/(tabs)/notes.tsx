import { Heading, Medallion, Panel } from '@/components/surface';
import { Mail, MailOpen, Heart, ChevronRight } from 'lucide-react-native';
import { SoftPress } from '@/components/motion';
import { radius, spacing } from '@owluna/shared';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNoteTime } from '@/lib/format';
import { usePartner, useNotes, type Note } from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

export default function Notes() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const notes = useNotes();
  const partner = usePartner();
  const who = partner.data?.status === 'active' ? partner.data.name : null;

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[styles.list, { paddingTop: insets.top + spacing[4] }]}
      data={notes.data ?? []}
      keyExtractor={(n) => n.id}
      refreshControl={<RefreshControl refreshing={notes.isRefetching} onRefresh={() => void notes.refetch()} />}
      ListHeaderComponent={<Heading title="Notes" icon={Mail} subtitle={who ? `From ${who}` : 'From your partner'} />}
      ListEmptyComponent={
        notes.isPending ? (
          <ActivityIndicator color={c.primary} />
        ) : (
          <Panel>
            <View style={{ alignItems: 'center' }}>
              <Medallion icon={Heart} size={78} />
            </View>
            <Text style={[type.callout, styles.empty, { color: c.muted }]}>
              {notes.isError
                ? 'Can’t load your notes right now.'
                : `Notes from ${who ?? 'your partner'} will appear here.`}
            </Text>
          </Panel>
        )
      }
      renderItem={({ item }) => <NoteRow note={item} />}
    />
  );
}

function NoteRow({ note }: { note: Note }) {
  const c = useColors();
  const profile = useProfile().data!;
  const unread = !note.readAt;
  const time = formatNoteTime(note.deliverAt, profile.timezone);

  return (
    <SoftPress
      role="button"
      accessibilityLabel={`${unread ? 'New note' : 'Note'}, ${time}. ${note.body.slice(0, 80)}`}
      onPress={() => router.push({ pathname: '/note/[id]', params: { id: note.id } })}
      style={({ pressed }) => [styles.row, pressed ? c.depth.inset : c.depth.raised]}
    >
      <Medallion icon={unread ? Mail : MailOpen} size={44} />
      <View style={styles.rowText}>
        <Text numberOfLines={2} style={[unread ? type.headline : type.body, { color: c.text }]}>
          {note.body}
        </Text>
        <Text style={[type.footnote, { color: c.muted }]}>
          {unread ? 'New · ' : ''}
          {time}
        </Text>
      </View>
      <ChevronRight size={18} color={c.muted} />
    </SoftPress>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing[5], gap: spacing[5] },
  empty: { textAlign: 'center', paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    borderRadius: radius.card,
    padding: spacing[4],
    minHeight: 64,
  },
  rowText: { flex: 1, gap: spacing[1] },
});
