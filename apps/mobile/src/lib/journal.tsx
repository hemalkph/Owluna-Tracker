import { isCheckIn, moment, validScore, type CheckIn, type Details, type Rating } from '@owluna/shared';
import { randomUUID } from 'expo-crypto';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { encryptedStorage } from './supabase';
import { cancelFollowUp, scheduleFollowUp, scheduledFollowUp } from './push';

const native = Platform.OS !== 'web';
type FollowUp = { id: string; due: number };
type Draft = Partial<Details> & { score: number; activity?: string };
export function pendingEntry(e: CheckIn) {
  return !!e.activity && !e.outcome && !e.skipped;
}

// Keep all private records out of the persisted query cache and server mutation queue.
function useLocalJournal(user?: string) {
  const key = 'owluna.journal.v1.' + user;
  const [clock, tick] = useState(() => new Date());
  const [dismissed, dismiss] = useState<number>();
  useEffect(() => {
    if (!user) return;
    const id = setInterval(() => tick(new Date()), 60_000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick(new Date());
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [user]);
  const [entries, setEntries] = useState<CheckIn[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [error, setError] = useState('');
  const [reminder, setReminder] = useState<FollowUp | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [revision, reload] = useState(0);

  useEffect(() => {
    if (!user) return;
    let live = true;
    async function load() {
      const raw = native ? await encryptedStorage.getItem(key, true) : null;
      const stored: unknown = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(stored) || !stored.every(isCheckIn)) throw new Error('Invalid journal');
      if (live) {
        setEntries(stored);
        setStatus('ready');
      }
    }
    load().catch(() => {
      if (live) setStatus('failed');
    });
    return () => {
      live = false;
    };
  }, [key, user, revision]);

  useEffect(() => {
    if (!native || !user) return;
    let live = true;
    const refresh = () =>
      scheduledFollowUp()
        .then((value) => {
          if (live && !locked.current) setReminder(value && value.due > Date.now() ? value : null);
        })
        .catch(() => {});
    void refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [user]);

  useEffect(() => {
    if (!reminder) return;
    const timeout = setTimeout(() => setReminder(null), Math.max(0, reminder.due - Date.now()));
    return () => clearTimeout(timeout);
  }, [reminder]);

  async function run(work: () => Promise<void>, failure: string) {
    if (locked.current || status !== 'ready' || !user) return false;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
      return true;
    } catch {
      setError(failure);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  function write(next: CheckIn[]) {
    return run(async () => {
      if (native) {
        if (next.length) await encryptedStorage.setItem(key, JSON.stringify(next));
        else await encryptedStorage.removeItem(key);
      }
      setEntries(next);
      tick(new Date());
      if (native && (!next.length || (reminder && !next.some((e) => e.id === reminder.id && pendingEntry(e))))) {
        try {
          await cancelFollowUp();
          setReminder(null);
        } catch {
          setError('Your change was saved. Couldn’t cancel the reminder.');
        }
      }
    }, 'Couldn’t save this change on your phone. Please try again.');
  }

  function add(draft: Draft, zone: string) {
    const record: CheckIn = {
      locations: [],
      sensations: [],
      impacts: [],
      ...draft,
      id: randomUUID(),
      ...moment(Date.now(), zone),
    };
    if (!isCheckIn(record)) return Promise.resolve(false);
    return write([record, ...entries]);
  }

  function finish(id: string, zone: string, rating?: Rating, score?: number) {
    const entry = entries.find((e) => e.id === id);
    if (!entry || !pendingEntry(entry) || (score !== undefined && !validScore(score))) return Promise.resolve(false);
    const next = rating
      ? { ...entry, outcome: { ...moment(Math.max(entry.at, Date.now()), zone), rating, score } }
      : { ...entry, skipped: true };
    return write(entries.map((e) => (e.id === id ? next : e)));
  }

  function remind(id?: string) {
    return run(async () => {
      if (!id) {
        await cancelFollowUp();
        setReminder(null);
        return;
      }
      if (!entries.some((e) => e.id === id && pendingEntry(e))) throw new Error();
      const due = Date.now() + 30 * 60_000;
      await scheduleFollowUp(id, due);
      setReminder({ id, due });
    }, 'Couldn’t change the reminder. Check notification permissions.');
  }

  return {
    entries,
    clock,
    dismissed,
    dismiss,
    status,
    busy,
    error,
    reminder,
    add,
    finish,
    remind,
    retry: () => reload((v) => v + 1),
    remove: (id: string) => write(entries.filter((e) => e.id !== id)),
    clear: () => write([]),
  };
}

const Journal = createContext<ReturnType<typeof useLocalJournal> | null>(null);
export function JournalProvider({ user, children }: { user?: string; children: ReactNode }) {
  const journal = useLocalJournal(user);
  return <Journal.Provider value={journal}>{children}</Journal.Provider>;
}
export function useJournal() {
  const journal = useContext(Journal);
  if (!journal) throw new Error('Missing journal provider');
  return journal;
}
