import { addDays, isDateKey, toLocalDateKey } from './dates';
import { cycleHistory } from './cycle';
import type { DateKey, PeriodEntry } from './types';

export const locations = ['Lower belly', 'Back', 'Hips', 'Legs', 'Head', 'Other'] as const;
export const sensations = ['Cramping', 'Aching', 'Sharp', 'Throbbing', 'Burning', 'Other'] as const;
export const impacts = ['Sleep', 'Work or study', 'Movement', 'Daily tasks', 'Social plans'] as const;
export const ratings = ['Better', 'Same', 'Worse'] as const;
export type Rating = (typeof ratings)[number];
export type Details = { locations: string[]; sensations: string[]; impacts: string[] };
export type Moment = { at: number; day: DateKey; zone: string };
export type CheckIn = Moment &
  Details & {
    id: string;
    score: number;
    activity?: string;
    outcome?: Moment & { rating: Rating; score?: number };
    skipped?: boolean;
  };

export function moment(at: number, zone: string): Moment {
  return { at, zone, day: toLocalDateKey(new Date(at), zone) };
}

export function validScore(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 10;
}

export function isCheckIn(value: unknown): value is CheckIn {
  if (!value || typeof value !== 'object') return false;
  const e = value as CheckIn;
  const validMoment = (m: Moment) => {
    if (!m || !Number.isFinite(m.at) || !isDateKey(m.day) || typeof m.zone !== 'string') return false;
    try {
      return moment(m.at, m.zone).day === m.day;
    } catch {
      return false;
    }
  };
  return (
    typeof e.id === 'string' &&
    !!e.id &&
    validMoment(e) &&
    validScore(e.score) &&
    [e.locations, e.sensations, e.impacts].every((a) => Array.isArray(a) && a.every((v) => typeof v === 'string')) &&
    (e.activity === undefined || typeof e.activity === 'string') &&
    (e.skipped === undefined || typeof e.skipped === 'boolean') &&
    (e.outcome === undefined ||
      (!!e.activity &&
        !e.skipped &&
        validMoment(e.outcome) &&
        e.outcome.at >= e.at &&
        ratings.includes(e.outcome.rating) &&
        (e.outcome.score === undefined || validScore(e.outcome.score))))
  );
}

// Observations stay on their actual day, even when a follow-up crosses midnight.
export function dailyPeaks(entries: CheckIn[]) {
  const peaks = new Map<DateKey, number>();
  function add(day: DateKey, score?: number) {
    if (validScore(score)) peaks.set(day, Math.max(peaks.get(day) ?? 0, score));
  }
  for (const e of entries) {
    add(e.day, e.score);
    if (e.outcome) add(e.outcome.day, e.outcome.score);
  }
  return peaks;
}

export function weekPeaks(entries: CheckIn[], today: DateKey) {
  const peaks = dailyPeaks(entries);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, peak: peaks.get(day) ?? null };
  });
}

// Use paired observations, a single vote per completed cycle, and a bounded
// recent window. Repeated check-ins on one day cannot inflate the sample size.
export function cycleComparison(entries: CheckIn[], periods: PeriodEntry[], today: DateKey) {
  const peaks = dailyPeaks(entries);
  const cycles = cycleHistory(periods.filter((p) => p.startDate <= today)).slice(0, 6);
  let first = 0,
    second = 0,
    pairs = 0;
  for (const cycle of cycles) {
    const a = peaks.get(cycle.startDate);
    const b = peaks.get(addDays(cycle.startDate, 1));
    if (a === undefined || b === undefined) continue;
    pairs++;
    if (a > b) first++;
    if (b > a) second++;
  }
  if (pairs < 3 || Math.max(first, second) / pairs < 2 / 3) return { pairs, higherDay: null, count: 0 };
  return { pairs, higherDay: first > second ? 1 : 2, count: Math.max(first, second) };
}

export function comfortStats(entries: CheckIn[]) {
  const byActivity = new Map<string, { activity: string; better: number; total: number }>();
  for (const e of entries) {
    if (!e.activity || !e.outcome) continue;
    const row = byActivity.get(e.activity) ?? { activity: e.activity, better: 0, total: 0 };
    row.total++;
    if (e.outcome.rating === 'Better') row.better++;
    byActivity.set(e.activity, row);
  }
  // One prior positive and one negative reduce the influence of small samples.
  const weight = (r: { better: number; total: number }) => (r.better + 1) / (r.total + 2);
  return [...byActivity.values()].sort((a, b) => weight(b) - weight(a) || b.total - a.total);
}

export function recommend(entries: CheckIn[], favorites: string[], enabled: boolean) {
  if (!enabled) return;
  return comfortStats(entries).find((r) => favorites.includes(r.activity) && r.total >= 3 && r.better * 2 > r.total);
}

export function latestReading(entries: CheckIn[]) {
  let latest: (Moment & { score: number }) | undefined;
  for (const e of entries) {
    if (!latest || e.at > latest.at) latest = e;
    if (e.outcome?.score !== undefined && e.outcome.at >= latest.at) latest = { ...e.outcome, score: e.outcome.score };
  }
  return latest;
}

export function offerComfort(entries: CheckIn[], now: number, threshold: number, enabled: boolean, dismissed?: number) {
  const latest = latestReading(entries);
  if (
    !enabled ||
    !latest ||
    latest.at === dismissed ||
    latest.score < threshold ||
    now < latest.at ||
    now - latest.at >= 2 * 3600000
  )
    return;
  return latest;
}
