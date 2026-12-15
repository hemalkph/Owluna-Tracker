import type { DateKey } from './types';

const DAY_MS = 86_400_000;

// Date keys are calendar dates, so all maths runs in UTC where every day is exactly 24 h.
function toUtcMs(key: DateKey): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  const ms = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  // Reject impossible dates like 2026-02-30, which Date.UTC would silently roll over.
  if (Number.isNaN(ms) || new Date(ms).getUTCDate() !== +m![3]) {
    throw new Error(`Invalid date key: ${key}`);
  }
  return ms;
}

const pad = (n: number) => String(n).padStart(2, '0');

function fromUtcMs(ms: number): DateKey {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** The calendar date of `d` in `timeZone`, e.g. 01:00 in Colombo is still "today" there. */
export function toLocalDateKey(d: Date, timeZone: string): DateKey {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addDays(key: DateKey, n: number): DateKey {
  return fromUtcMs(toUtcMs(key) + n * DAY_MS);
}

/** Days from `a` to `b` (negative if `b` is earlier). */
export function daysBetween(a: DateKey, b: DateKey): number {
  return (toUtcMs(b) - toUtcMs(a)) / DAY_MS;
}

export function isDateKey(value: string): boolean {
  try {
    toUtcMs(value);
    return true;
  } catch {
    return false;
  }
}

/** Formats a calendar date for display, e.g. "Monday 15 December". Never shifts the day. */
export function formatDateKey(key: DateKey, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(toUtcMs(key));
}

/** A short date range, e.g. "28 Dec – 1 Jan". */
export function formatDateRange(from: DateKey, to: DateKey): string {
  const short = { day: 'numeric', month: 'short' } as const;
  return from === to ? formatDateKey(from, short) : `${formatDateKey(from, short)} – ${formatDateKey(to, short)}`;
}
