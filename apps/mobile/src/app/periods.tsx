import { Medallion, Panel } from '@/components/surface';
import { Luna } from '@/components/luna';
import { CalendarHeart, Droplet, Plus, ChevronRight } from 'lucide-react-native';
import { SoftPress } from '@/components/motion';
import {
  daysBetween,
  formatDateKey,
  formatDateRange,
  radius,
  spacing,
  toLocalDateKey,
  type DateKey,
} from '@owluna/shared';
import { useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { confirm } from '@/lib/confirm';
import { saveErrorMessage, useDeletePeriod, usePeriods, useSavePeriod, type Period } from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

export default function Periods() {
  const c = useColors();
  const periods = usePeriods();
  const [editing, setEditing] = useState<Period | 'new' | null>(null);

  if (editing) {
    return (
      <PeriodForm
        key={editing === 'new' ? 'new' : editing.id}
        period={editing === 'new' ? null : editing}
        onDone={() => setEditing(null)}
      />
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={styles.list}
      data={periods.data ?? []}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={
        <View style={{ gap: 18, paddingBottom: 12 }}>
          <Panel title="Period history" icon={CalendarHeart}>
            <Text style={[type.callout, { color: c.muted }]}>Choose a period to update its dates.</Text>
            <Button
              icon={<Plus color={c.onPrimary} size={21} />}
              label="Add period"
              onPress={() => setEditing('new')}
            />
          </Panel>
        </View>
      }
      ListEmptyComponent={
        periods.isPending ? (
          <ActivityIndicator color={c.accentStrong} />
        ) : (
          <Text style={[type.callout, styles.empty, { color: c.muted }]}>
            {periods.isError ? 'Can’t load your periods right now.' : 'No periods yet.'}
          </Text>
        )
      }
      renderItem={({ item }) => <PeriodRow period={item} onPress={() => setEditing(item)} />}
    />
  );
}

function PeriodRow({ period, onPress }: { period: Period; onPress: () => void }) {
  const c = useColors();
  const title = period.endDate
    ? formatDateRange(period.startDate, period.endDate)
    : `Started ${formatDateKey(period.startDate, { day: 'numeric', month: 'short' })}`;
  const detail = period.endDate ? `${daysBetween(period.startDate, period.endDate) + 1} days` : 'Still going';
  const year = formatDateKey(period.startDate, { year: 'numeric' });

  return (
    <SoftPress
      role="button"
      accessibilityLabel={`${title} ${year}, ${detail}. Edit`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed ? c.depth.inset : c.depth.raised]}
    >
      <Medallion size={44} icon={Droplet} />
      <View style={styles.rowText}>
        <Text style={[type.headline, { color: c.text }]}>{title}</Text>
        <Text style={[type.footnote, { color: c.muted }]}>
          {year} · {detail}
        </Text>
      </View>
      <ChevronRight color={c.muted} />
    </SoftPress>
  );
}

function PeriodForm({ period, onDone }: { period: Period | null; onDone: () => void }) {
  const c = useColors();
  const profile = useProfile().data!;
  const today = toLocalDateKey(new Date(), profile.timezone);
  const save = useSavePeriod();
  const remove = useDeletePeriod();
  const [startDate, setStartDate] = useState<DateKey | null>(period?.startDate ?? null);
  const [endDate, setEndDate] = useState<DateKey | null>(period?.endDate ?? null);
  const [error, setError] = useState<string | null>(null);

  const fail = (e: unknown) => {
    const code = (e as { code?: string }).code;
    setError(
      code === '23505'
        ? 'You already have a period starting that day.'
        : code === '23514'
          ? 'The end date can’t be before the start.'
          : saveErrorMessage(e),
    );
  };

  const submit = () => {
    if (!startDate) return;
    if (endDate && endDate < startDate) return setError('The end date can’t be before the start.');
    setError(null);
    save.mutate({ id: period?.id, startDate, endDate }, { onSuccess: onDone, onError: fail });
  };

  const askDelete = () =>
    confirm('Delete this period?', 'This can’t be undone.', 'Delete', () =>
      remove.mutate(period!.id, { onSuccess: onDone, onError: fail }),
    );

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.form}
      style={{ backgroundColor: c.background }}
    >
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Luna pose={endDate ? 'relieved' : 'period'} size={104} fallback={<Medallion icon={Droplet} size={72} />} />
        <Text role="heading" style={[type.title, { color: c.text }]}>
          {period ? 'Edit period' : 'Add period'}
        </Text>
      </View>
      <Panel>
        <DateField label="First day" value={startDate} onChange={setStartDate} max={today} />
        <DateField label="Last day" value={endDate} onChange={setEndDate} max={today} placeholder="Still going" />
        {endDate && <Button label="Still going, clear last day" variant="plain" onPress={() => setEndDate(null)} />}

        {error && (
          <Text role="alert" style={[type.footnote, { color: c.error }]}>
            {error}
          </Text>
        )}
      </Panel>
      <View style={styles.actions}>
        <Button label="Save" busy={save.isPending} disabled={!startDate} onPress={submit} />
        <Button label="Cancel" variant="plain" onPress={onDone} />
        {period && <Button label="Delete period" variant="plain" busy={remove.isPending} onPress={askDelete} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing[5], gap: spacing[3] },
  empty: { textAlign: 'center', paddingTop: spacing[6] },
  row: {
    minHeight: 72,
    gap: 12,
    borderRadius: radius.card,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowText: { flex: 1, gap: spacing[1] },
  form: { paddingBottom: 64, padding: spacing[5], gap: spacing[4] },
  actions: { gap: spacing[2], marginTop: spacing[4] },
});
