import type { DateKey, Flow, PeriodEntry } from '@owluna/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from './session';
import { supabase } from './supabase';

export type Period = { id: string; startDate: DateKey; endDate: DateKey | null };
export type DayLog = { pain: number | null; flow: Flow | null; symptoms: string[]; note: string };

/** Supabase reports a dropped connection as a fetch failure rather than an error code. */
export function isOffline(error: unknown) {
  const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? '');
  return /network request failed|failed to fetch|load failed|network error/i.test(message);
}

export function saveErrorMessage(error: unknown, verb = 'save') {
  return isOffline(error) ? 'You’re offline. Try again when connected.' : `Couldn’t ${verb}. Please try again.`;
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

export type Partner =
  | { status: 'none' }
  | { status: 'pending'; code: string; expiresAt: string }
  | { status: 'active'; id: string; name: string | null };

/** Her connection: connected, waiting on an invite code, or none. */
export function usePartner() {
  return useQuery({
    queryKey: ['partner'],
    queryFn: async (): Promise<Partner> => {
      const rows = await run(
        supabase
          .from('partner_connections')
          .select('partner_user_id, status, invite_code, invite_expires_at')
          .in('status', ['active', 'pending'])
          .order('created_at', { ascending: false }),
      );
      const active = rows?.find((r) => r.status === 'active');
      if (active?.partner_user_id) {
        const name = await run(supabase.rpc('partner_display_name'));
        return { status: 'active', id: active.partner_user_id, name };
      }
      const pending = rows?.find((r) => r.status === 'pending' && new Date(r.invite_expires_at) > new Date());
      return pending ? { status: 'pending', code: pending.invite_code, expiresAt: pending.invite_expires_at } : { status: 'none' };
    },
  });
}

export function useCreateInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => run(supabase.rpc('create_invite')),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['partner'] }),
  });
}

export function useDisconnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => run(supabase.rpc('disconnect_partner')),
    // Reconnecting resets her sharing, so refresh that too.
    onSuccess: () => queryClient.invalidateQueries({ predicate: (q) => ['partner', 'sharing'].includes(q.queryKey[0] as string) }),
  });
}

export type Sharing = { share_cycle: boolean; share_pain: boolean; share_symptoms: boolean };

export function useSharing() {
  return useQuery({
    queryKey: ['sharing'],
    queryFn: async (): Promise<Sharing> =>
      (await run(supabase.from('sharing_permissions').select('share_cycle, share_pain, share_symptoms').single()))!,
  });
}

export function useSetSharing() {
  const queryClient = useQueryClient();
  const userId = useSession().session?.user.id;
  return useMutation({
    mutationFn: async (change: Partial<Sharing>) => {
      const rows = await run(supabase.from('sharing_permissions').update(change).eq('user_id', userId!).select());
      if (!rows?.length) throw new Error('Sharing settings not found');
    },
    // Flip the switch at once; roll back if the save fails.
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: ['sharing'] });
      const before = queryClient.getQueryData<Sharing>(['sharing']);
      if (before) queryClient.setQueryData(['sharing'], { ...before, ...change });
      return { before };
    },
    onError: (_e, _change, context) => context?.before && queryClient.setQueryData(['sharing'], context.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['sharing'] }),
  });
}

export type Note = { id: string; body: string; deliverAt: string; readAt: string | null };

/** Notes he sent her that are due. RLS hides scheduled and cancelled ones. */
export function useNotes() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['notes'],
    queryFn: async (): Promise<Note[]> => {
      const rows = await run(
        supabase
          .from('love_notes')
          .select('id, body, deliver_at, read_at')
          .eq('recipient_id', userId!)
          .order('deliver_at', { ascending: false }),
      );
      return (rows ?? []).map((r) => ({ id: r.id, body: r.body, deliverAt: r.deliver_at, readAt: r.read_at }));
    },
  });
}

export function useMarkNoteRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (noteId: string) => run(supabase.rpc('mark_note_read', { note_id: noteId })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notes'] }),
  });
}

export const CARE_KINDS = [
  ['hug', 'Hug'],
  ['call', 'Call me'],
  ['talk', 'Talk'],
  ['chocolate', 'Chocolate'],
  ['unwell', 'Not feeling well'],
  ['space', 'Need space'],
  ['miss_you', 'Miss you'],
  ['time_together', 'Time together'],
] as const;

export type CareKind = (typeof CARE_KINDS)[number][0] | 'custom';

export function useSendCareRequest() {
  return useMutation({
    mutationFn: async ({ partnerId, kind, message }: { partnerId: string; kind: CareKind; message?: string }) => {
      await run(supabase.from('care_requests').insert({ partner_id: partnerId, kind, message: message || null }));
    },
  });
}
