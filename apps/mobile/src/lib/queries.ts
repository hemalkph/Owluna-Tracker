import type { DateKey, Flow, PeriodEntry } from '@owluna/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from './supabase';

export type Period = { id: string; startDate: DateKey; endDate: DateKey | null };
export type DayLog = { pain: number | null; flow: Flow | null; symptoms: string[]; note: string };

/** Supabase reports a dropped connection as a fetch failure rather than an error code. */
export function isOffline(error: unknown) {
  const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? '');
  return /network request failed|failed to fetch|load failed|network error/i.test(message);
}

export function saveErrorMessage(error: unknown) {
  return isOffline(error) ? 'You’re offline. Try again when connected.' : 'Couldn’t save. Please try again.';
}

// Supabase returns errors as values; TanStack Query needs them thrown.
async function run<T>(query: PromiseLike<{ data: T; error: unknown }>) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export function usePeriods() {
  return useQuery({
    queryKey: ['periods'],
    queryFn: async (): Promise<Period[]> => {
      const rows = await run(
        supabase.from('period_entries').select('id, start_date, end_date').order('start_date', { ascending: false }),
      );
      return (rows ?? []).map((r) => ({ id: r.id, startDate: r.start_date, endDate: r.end_date }));
    },
  });
}

/** Periods in the shape the cycle engine takes. */
export const toEntries = (periods: Period[]): PeriodEntry[] =>
  periods.map(({ startDate, endDate }) => ({ startDate, endDate }));

export function useSavePeriod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, startDate, endDate }: { id?: string; startDate: DateKey; endDate: DateKey | null }) => {
      const values = { start_date: startDate, end_date: endDate };
      await run(id ? supabase.from('period_entries').update(values).eq('id', id) : supabase.from('period_entries').insert(values));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['periods'] }),
  });
}

export function useDeletePeriod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await run(supabase.from('period_entries').delete().eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['periods'] }),
  });
}

/** Her log for one day, or null when nothing is logged. */
export function useDailyLog(date: DateKey) {
  return useQuery({
    queryKey: ['daily_log', date],
    queryFn: async (): Promise<DayLog | null> => {
      const row = await run(
        supabase.from('daily_logs').select('pain, flow, symptoms, note').eq('log_date', date).maybeSingle(),
      );
      return row && { pain: row.pain, flow: row.flow as Flow | null, symptoms: row.symptoms, note: row.note ?? '' };
    },
  });
}

export function useSaveDailyLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ date, log }: { date: DateKey; log: DayLog }) => {
      const note = log.note.trim();
      const empty = log.pain === null && log.flow === null && log.symptoms.length === 0 && note === '';
      // A day cleared of everything is removed, so it no longer counts as logged.
      if (empty) {
        await run(supabase.from('daily_logs').delete().eq('log_date', date));
      } else {
        await run(
          supabase
            .from('daily_logs')
            .upsert({ log_date: date, pain: log.pain, flow: log.flow, symptoms: log.symptoms, note: note || null }, {
              onConflict: 'user_id,log_date',
            }),
        );
      }
      return empty ? null : { ...log, note };
    },
    onSuccess: (saved, { date }) => queryClient.setQueryData(['daily_log', date], saved),
  });
}
