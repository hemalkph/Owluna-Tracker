import { addDays, daysBetween } from './dates';
import type { CycleDefaults, CycleStats, DateKey, Flow, PeriodEntry, Prediction } from './types';

// Gaps outside this range are almost always a missed or mistaken entry, not a real cycle.
const MIN_CYCLE = 15;
const MAX_CYCLE = 90;
// A period longer than this was most likely closed late by mistake.
const MAX_PERIOD = 15;
// Averages follow the most recent cycles, since cycles drift over the years.
const RECENT_CYCLES = 6;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const byStart = (entries: PeriodEntry[]) => [...entries].sort((a, b) => a.startDate.localeCompare(b.startDate));

const validLength = (days: number) => days >= MIN_CYCLE && days <= MAX_CYCLE;

/** Compare only completed cycles in the same range used for predictions. */
export function cycleHistory(entries: PeriodEntry[]) {
  const sorted = byStart(entries);
  return sorted.slice(0, -1).flatMap(({ startDate, endDate }, index) => {
    const next = sorted[index + 1].startDate;
    const days = daysBetween(startDate, next);
    if (!validLength(days)) return [];
    const recorded = endDate ? Math.min(days, daysBetween(startDate, endDate) + 1) : null;
    return [{ startDate, lastDay: addDays(next, -1), days, recorded }];
  }).reverse();
}

function validRecentLengths(sorted: PeriodEntry[]) {
  const all = sorted.slice(1).map((entry, i) => daysBetween(sorted[i].startDate, entry.startDate));
  const valid = all.filter(validLength);
  return { all, valid, recent: valid.slice(-RECENT_CYCLES) };
}

export function computeCycleStats(entries: PeriodEntry[]): CycleStats | null {
  const sorted = byStart(entries);
  const { all, valid, recent } = validRecentLengths(sorted);
  if (valid.length === 0) return null;

  const avg = mean(recent);
  const periodLengths = sorted
    .filter((p) => p.endDate !== null)
    .map((p) => daysBetween(p.startDate, p.endDate!) + 1)
    .filter((n) => n >= 1 && n <= MAX_PERIOD);

  return {
    cycleLengths: all,
    averageCycleLength: Math.round(avg),
    averagePeriodLength: periodLengths.length ? Math.round(mean(periodLengths)) : null,
    shortest: Math.min(...valid),
    longest: Math.max(...valid),
    // Spread of the same recent window the average uses (population standard deviation).
    stdDev: Math.sqrt(mean(recent.map((n) => (n - avg) ** 2))),
  };
}

export function predictNextPeriod(entries: PeriodEntry[], defaults: CycleDefaults): Prediction | null {
  if (entries.length === 0) return null;

  const sorted = byStart(entries);
  const stats = computeCycleStats(sorted);
  const validCount = validRecentLengths(sorted).valid.length;
  const trusted = validCount >= 2 && stats !== null;

  const cycleLength = trusted ? stats.averageCycleLength : defaults.cycleLength;
  const periodLength = stats?.averagePeriodLength ?? defaults.periodLength;
  const stdDev = trusted ? stats.stdDev : 0;
  const margin = Math.max(2, Math.round(stdDev));

  const nextStart = addDays(sorted[sorted.length - 1].startDate, cycleLength);
  return {
    nextStart,
    earliest: addDays(nextStart, -margin),
    latest: addDays(nextStart, margin),
    periodEnd: addDays(nextStart, periodLength - 1),
    confidence: !trusted ? 'low' : validCount >= RECENT_CYCLES && stdDev <= 3 ? 'high' : 'medium',
  };
}

/** Day 1 is the first day of the latest period that started on or before `today`. */
export function currentCycleDay(entries: PeriodEntry[], today: DateKey): number | null {
  const started = entries.filter((p) => p.startDate <= today);
  if (started.length === 0) return null;
  const latest = byStart(started)[started.length - 1];
  return daysBetween(latest.startDate, today) + 1;
}

/** True when a logged flow indicates bleeding (spotting, light, medium, or heavy). */
export function isBleedingFlow(flow: Flow | null | undefined): boolean {
  return flow !== null && flow !== undefined && flow !== 'none';
}

/** The most recent ongoing (open) period that started within the last 15 days. */
export function activeOpenPeriod<T extends PeriodEntry>(entries: T[], today: DateKey): T | null {
  const open = entries
    .filter((p) => {
      if (p.endDate !== null || p.startDate > today) return false;
      const elapsed = daysBetween(p.startDate, today);
      return elapsed >= 0 && elapsed < MAX_PERIOD;
    })
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  return open[0] ?? null;
}

/** The period entry covering `date`, if any (open periods cover up to 15 days or `today`). */
export function periodCoveringDate<T extends PeriodEntry>(entries: T[], date: DateKey, today?: DateKey): T | null {
  const sorted = [...entries].sort((a, b) => b.startDate.localeCompare(a.startDate));
  for (const p of sorted) {
    if (date < p.startDate) continue;
    if (p.endDate !== null) {
      if (date <= p.endDate) return p;
    } else {
      const openEnd = addDays(p.startDate, MAX_PERIOD - 1);
      const effectiveEnd = today && today < openEnd ? today : openEnd;
      if (date <= effectiveEnd) return p;
    }
  }
  return null;
}

/** True when `date` already falls inside a recorded period. */
export function isDateInPeriod(entries: PeriodEntry[], date: DateKey, today?: DateKey): boolean {
  return periodCoveringDate(entries, date, today) !== null;
}
