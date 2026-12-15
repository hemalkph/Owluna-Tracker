import { radius, spacing } from '@owluna/shared';
import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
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
      ListHeaderComponent={
        <Text role="heading" style={[type.display, { color: c.text }]}>
          Notes
        </Text>
      }
      ListEmptyComponent={
        notes.isPending ? undefined : (
          <Text style={[type.callout, styles.empty, { color: c.muted }]}>
            {notes.isError ? 'Can’t load your notes right now.' : `Notes from ${who ?? 'your partner'} will appear here.`}
          </Text>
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
    <Pressable
      role="button"
      accessibilityLabel={`${unread ? 'New note' : 'Note'}, ${time}. ${note.body.slice(0, 80)}`}
      onPress={() => router.push({ pathname: '/note/[id]', params: { id: note.id } })}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.accentTint : c.surface }]}>
      <View style={[styles.dot, { backgroundColor: unread ? c.accentStrong : 'transparent' }]} />
      <View style={styles.rowText}>
        <Text numberOfLines={2} style={[unread ? type.headline : type.body, { color: c.text }]}>
          {note.body}
        </Text>
        <Text style={[type.footnote, { color: c.muted }]}>{time}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing[5], gap: spacing[3] },
  empty: { textAlign: 'center', paddingTop: spacing[10] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    borderRadius: radius.card,
    padding: spacing[4],
    minHeight: 64,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowText: { flex: 1, gap: spacing[1] },
});
