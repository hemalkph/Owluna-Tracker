import type { CareKind, DateKey, Flow, PeriodEntry, Tables } from '@owluna/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  applyDailyLogToCache,
  saveLog,
  getQueuedDailyLog,
  getQueuedDailyLogs,
  isOffline,
  loadOfflineQueue,
  normalizeDailyLog,
  summarizeDayLog,
  type DayLog,
  type DayLogSummary,
} from './offline-queue';
import { useSession } from './session';
import { supabase } from './supabase';

export { isOffline, summarizeDayLog, type DayLog, type DayLogSummary };
export type Period = { id: string; startDate: DateKey; endDate: DateKey | null };

export function saveErrorMessage(error: unknown, verb = 'save') {
  return isOffline(error) ? 'You’re offline. Try again when connected.' : `Couldn’t ${verb}. Please try again.`;
}

// Supabase returns errors as values; TanStack Query needs them thrown.
async function run<T>(query: PromiseLike<{ data: T; error: unknown }>) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export function usePeriods(enabled = true) {
  return useQuery({
    queryKey: ['periods'],
    enabled,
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
      const row = await run(
        id
          ? supabase.from('period_entries').update(values).eq('id', id).select('id, start_date, end_date').single()
          : supabase.from('period_entries').insert(values).select('id, start_date, end_date').single(),
      );
      return { id: row!.id, startDate: row!.start_date, endDate: row!.end_date } as Period;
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

/** Her log for one day, or null when nothing is logged. Honors any pending offline edit. */
export function useDailyLog(date: DateKey) {
  return useQuery({
    queryKey: ['daily_log', date],
    queryFn: async (): Promise<DayLog | null> => {
      await loadOfflineQueue();
      const queued = getQueuedDailyLog(date);
      if (queued) return normalizeDailyLog(queued.log);
      const row = await run(
        supabase.from('daily_logs').select('pain, flow, symptoms, note').eq('log_date', date).maybeSingle(),
      );
      return row && { pain: row.pain, flow: row.flow as Flow | null, symptoms: row.symptoms, note: row.note ?? '' };
    },
  });
}

/** Lightweight per-day summary (pain / symptoms / note) for every logged day in a month. */
export function useMonthLogs(month: DateKey) {
  const first = `${month.slice(0, 7)}-01`;
  const [y, m] = first.split('-').map(Number);
  const lastDay = String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0');
  const last = `${first.slice(0, 8)}${lastDay}`;

  return useQuery({
    queryKey: ['daily_logs_month', first],
    queryFn: async (): Promise<Record<DateKey, DayLogSummary>> => {
      await loadOfflineQueue();
      const summaries: Record<DateKey, DayLogSummary> = {};
      try {
        const rows = await run(
          supabase
            .from('daily_logs')
            .select('log_date, pain, flow, symptoms, note')
            .gte('log_date', first)
            .lte('log_date', last),
        );
        for (const row of rows ?? []) {
          const summary = summarizeDayLog({
            pain: row.pain,
            flow: row.flow as Flow | null,
            symptoms: row.symptoms,
            note: row.note ?? '',
          });
          if (summary) summaries[row.log_date] = summary;
        }
      } catch (err) {
        if (!isOffline(err)) throw err;
        const queued = getQueuedDailyLogs();
        const hasQueuedInMonth = Object.keys(queued).some((d) => d >= first && d <= last);
        if (!hasQueuedInMonth) throw err;
      }

      for (const [date, entry] of Object.entries(getQueuedDailyLogs())) {
        if (date < first || date > last) continue;
        const summary = summarizeDayLog(normalizeDailyLog(entry.log));
        if (summary) summaries[date] = summary;
        else delete summaries[date];
      }
      return summaries;
    },
  });
}

export function useSaveDailyLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, log, painOnly }: { date: DateKey; log: DayLog; painOnly?: boolean }) =>
      saveLog(date, log, !!painOnly),
    onMutate: ({ date }) => queryClient.cancelQueries({ queryKey: ['daily_log', date] }),
    onSuccess: ({ saved }, { date }) => applyDailyLogToCache(queryClient, date, saved),
  });
}

export type ProfileUpdate = {
  display_name: string | null;
  cycle_length: number;
  period_length: number;
  timezone: string;
};

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const userId = useSession().session?.user.id;
  return useMutation({
    mutationFn: async (values: ProfileUpdate): Promise<Tables<'profiles'>> => {
      const row = await run(
        supabase.from('profiles').update(values).eq('id', userId!).select('*').single(),
      );
      return row!;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['profile', userId], updated);
      queryClient.invalidateQueries({ queryKey: ['profile', userId] });
    },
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

export type CareRequestStatus = 'open' | 'acknowledged' | 'resolved';
export type CareRequest = {
  id: string;
  kind: CareKind;
  message: string | null;
  status: CareRequestStatus;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Her recent care requests so she sees when her partner saw or resolved one. */
export function useCareRequests() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['care_requests'],
    enabled: !!userId,
    queryFn: async (): Promise<CareRequest[]> => {
      const rows = await run(
        supabase
          .from('care_requests')
          .select('id, kind, message, status, created_at, acknowledged_at, resolved_at')
          .eq('requester_id', userId!)
          .order('created_at', { ascending: false })
          .limit(10),
      );
      return (rows ?? []).map((r) => ({
        id: r.id,
        kind: r.kind as CareKind,
        message: r.message,
        status: r.status as CareRequestStatus,
        createdAt: r.created_at,
        acknowledgedAt: r.acknowledged_at,
        resolvedAt: r.resolved_at,
      }));
    },
    // Poll gently while a recent request is still waiting for a response or in progress.
    refetchInterval: (query) => {
      const latest = query.state.data?.[0];
      if (!latest || latest.status === 'resolved') return false;
      const age = Date.now() - new Date(latest.createdAt).getTime();
      return age < DAY_MS ? 15_000 : false;
    },
  });
}

export function useSendCareRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ partnerId, kind, message }: { partnerId: string; kind: CareKind; message?: string }) => {
      await run(supabase.from('care_requests').insert({ partner_id: partnerId, kind, message: message || null }));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['care_requests'] }),
  });
}
