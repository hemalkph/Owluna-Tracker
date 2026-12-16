import type { DateKey, Flow } from '@owluna/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueryClient } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { encryptedStorage, supabase } from './supabase';

export type DayLog = { pain: number | null; flow: Flow | null; symptoms: string[]; note: string };
export type DayLogSummary = { hasPain: boolean; hasSymptoms: boolean; hasNote: boolean };
export type QueuedDailyLog = { date: DateKey; log: DayLog; painOnly?: boolean; queuedAt: number };

const QUEUE_KEY = 'owluna.offline-logs';
const RETRY_INTERVAL_MS = 15_000;
const storage = Platform.OS === 'web' ? AsyncStorage : encryptedStorage;

/** Supabase reports a dropped connection as a fetch failure rather than an error code. */
export function isOffline(error: unknown) {
  const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? '');
  return /network request failed|failed to fetch|load failed|network error/i.test(message);
}

/** Normalizes a daily log; returns null when every field is cleared. */
export function normalizeDailyLog(log: DayLog): DayLog | null {
  const note = log.note.trim();
  const empty = log.pain === null && log.flow === null && log.symptoms.length === 0 && note === '';
  return empty ? null : { ...log, note };
}

/** Extracts calendar-dot indicators from a daily log. */
export function summarizeDayLog(log: DayLog | null): DayLogSummary | null {
  if (!log) return null;
  const hasPain = log.pain !== null && log.pain > 0;
  const hasSymptoms = log.symptoms.length > 0;
  const hasNote = log.note.trim().length > 0;
  if (!hasPain && !hasSymptoms && !hasNote) return null;
  return { hasPain, hasSymptoms, hasNote };
}

/** Saves or deletes one day's log in Supabase. */
export async function syncDailyLogToServer(date: DateKey, log: DayLog, painOnly = false): Promise<DayLog | null> {
  if (painOnly) {
    // A quick adjustment must never overwrite a note or symptoms changed on another device.
    const { data, error } = await supabase
      .from('daily_logs')
      .upsert({ log_date: date, pain: log.pain }, { onConflict: 'user_id,log_date' })
      .select('pain, flow, symptoms, note')
      .single();
    if (error) throw error;
    return { ...data, flow: data.flow as Flow | null, note: data.note ?? '' };
  }
  const normalized = normalizeDailyLog(log);
  if (!normalized) {
    const { error } = await supabase.from('daily_logs').delete().eq('log_date', date);
    if (error) throw error;
    return null;
  }
  const { error } = await supabase.from('daily_logs').upsert(
    {
      log_date: date,
      pain: normalized.pain,
      flow: normalized.flow,
      symptoms: normalized.symptoms,
      note: normalized.note || null,
    },
    { onConflict: 'user_id,log_date' },
  );
  if (error) throw error;
  return normalized;
}

export function applyDailyLogToCache(queryClient: QueryClient, date: DateKey, saved: DayLog | null) {
  queryClient.setQueryData(['daily_log', date], saved);
  const monthKey = `${date.slice(0, 7)}-01`;
  queryClient.setQueryData<Record<DateKey, DayLogSummary>>(['daily_logs_month', monthKey], (prev) => {
    if (!prev) return prev;
    const next = { ...prev };
    const summary = summarizeDayLog(saved);
    if (summary) next[date] = summary;
    else delete next[date];
    return next;
  });
}

// ── In-memory store backed by encrypted storage ──────────────────────────
type Snapshot = { count: number; syncing: boolean };

let queue: Record<DateKey, QueuedDailyLog> = {};
let loaded = false;
let loadPromise: Promise<Record<DateKey, QueuedDailyLog>> | null = null;
let flushing: Promise<{ synced: number; remaining: number }> | null = null;
let snapshot: Snapshot = { count: 0, syncing: false };
const listeners = new Set<() => void>();

function emit(syncing = snapshot.syncing) {
  const count = Object.keys(queue).length;
  if (snapshot.count === count && snapshot.syncing === syncing) return;
  snapshot = { count, syncing };
  for (const listener of listeners) listener();
}

async function persist() {
  if (Object.keys(queue).length === 0) {
    await storage.removeItem(QUEUE_KEY);
  } else {
    await storage.setItem(QUEUE_KEY, JSON.stringify(queue));
  }
}

export function loadOfflineQueue(): Promise<Record<DateKey, QueuedDailyLog>> {
  if (loaded) return Promise.resolve(queue);
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const raw = await storage.getItem(QUEUE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<DateKey, QueuedDailyLog>;
        if (parsed && typeof parsed === 'object') {
          // Keep any newer in-memory entries enqueued while loading.
          queue = { ...parsed, ...queue };
        }
      }
    } catch {
      // Ignore corrupt storage so it never blocks app startup.
    } finally {
      loaded = true;
      loadPromise = null;
      emit();
    }
    return queue;
  })();
  return loadPromise;
}

export function getQueuedDailyLog(date: DateKey): QueuedDailyLog | undefined {
  return queue[date];
}

export function getQueuedDailyLogs(): Record<DateKey, QueuedDailyLog> {
  return { ...queue };
}

export async function enqueueDailyLog(date: DateKey, log: DayLog, painOnly = false): Promise<QueuedDailyLog> {
  await loadOfflineQueue();
  const entry: QueuedDailyLog = { date, painOnly, log: { ...log, note: log.note.trim() }, queuedAt: Date.now() };
  queue = { ...queue, [date]: entry };
  emit();
  await persist();
  return entry;
}

export async function dequeueDailyLog(date: DateKey, queuedAt?: number): Promise<void> {
  await loadOfflineQueue();
  const existing = queue[date];
  if (!existing) return;
  if (queuedAt !== undefined && existing.queuedAt !== queuedAt) return;
  const next = { ...queue };
  delete next[date];
  queue = next;
  emit();
  await persist();
}

export async function clearOfflineQueue(): Promise<void> {
  queue = {};
  loaded = true;
  loadPromise = null;
  emit(false);
  await storage.removeItem(QUEUE_KEY);
}

// Wait for in-flight replay before replacing an earlier edit on the same day.
export async function saveLog(date: DateKey, draft: DayLog, quick: boolean) {
  await loadOfflineQueue();
  if (flushing) await flushing;
  const pending = queue[date];
  const log = quick && pending ? { ...pending.log, pain: draft.pain } : draft;
  const painOnly = quick && (!pending || !!pending.painOnly);
  try {
    const saved = await syncDailyLogToServer(date, log, painOnly);
    await dequeueDailyLog(date);
    return { saved, queued: false };
  } catch (err) {
    if (!isOffline(err)) throw err;
    await enqueueDailyLog(date, log, painOnly);
    return { saved: normalizeDailyLog(log), queued: true };
  }
}

/** Flushes all queued daily logs to Supabase in order, stopping cleanly if still offline. */
export function flushOfflineQueue(queryClient: QueryClient): Promise<{ synced: number; remaining: number }> {
  if (flushing) return flushing;
  flushing = (async () => {
    await loadOfflineQueue();
    const entries = Object.values(queue).sort((a, b) => a.queuedAt - b.queuedAt);
    if (entries.length === 0) {
      flushing = null;
      return { synced: 0, remaining: 0 };
    }

    emit(true);
    let synced = 0;
    try {
      for (const entry of entries) {
        // Re-check in case a newer save already replaced or cleared this date.
        const current = queue[entry.date];
        if (!current || current.queuedAt !== entry.queuedAt) continue;
        try {
          const saved = await syncDailyLogToServer(entry.date, entry.log, entry.painOnly);
          if (queue[entry.date] !== entry) continue;
          await dequeueDailyLog(entry.date, entry.queuedAt);
          applyDailyLogToCache(queryClient, entry.date, saved);
          synced++;
        } catch (err) {
          if (isOffline(err)) break;
          console.warn('Offline log sync failed:', err);
          break;
        }
      }
    } finally {
      flushing = null;
      emit(false);
    }
    return { synced, remaining: Object.keys(queue).length };
  })();
  return flushing;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getSnapshot = () => snapshot;

/** Reactive status of locally queued offline logs, plus a manual retry trigger. */
export function usePendingSync() {
  const queryClient = useQueryClient();
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const syncNow = useCallback(async () => {
    await flushOfflineQueue(queryClient);
  }, [queryClient]);
  return { ...state, syncNow };
}

/** Loads persisted offline logs and flushes them whenever connectivity or foreground resumes. */
export function useOfflineSync(queryClient: QueryClient, enabled: boolean) {
  const { count } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    loadOfflineQueue().then((items) => {
      if (!active) return;
      for (const entry of Object.values(items)) {
        applyDailyLogToCache(queryClient, entry.date, normalizeDailyLog(entry.log));
      }
      if (Object.keys(items).length > 0) {
        flushOfflineQueue(queryClient);
      }
    });

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') flushOfflineQueue(queryClient);
    });

    const onOnline = () => {
      flushOfflineQueue(queryClient);
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', onOnline);
    }

    return () => {
      active = false;
      appSub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
      }
    };
  }, [enabled, queryClient]);

  // Retry gently only while there are unsynced items waiting.
  useEffect(() => {
    if (!enabled || count === 0) return;
    const id = setInterval(() => {
      if (Platform.OS === 'web' || AppState.currentState === 'active') {
        flushOfflineQueue(queryClient);
      }
    }, RETRY_INTERVAL_MS);
    return () => clearInterval(id);
  }, [enabled, count, queryClient]);
}
