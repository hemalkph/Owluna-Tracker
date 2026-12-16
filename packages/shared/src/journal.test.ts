import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import {
  moment,
  type CheckIn,
  isCheckIn,
  weekPeaks,
  cycleComparison,
  comfortStats,
  recommend,
  offerComfort,
} from './journal';

function entry(day: string, score: number, offset = 0): CheckIn {
  const at = Date.parse(day) + offset;
  return { id: String(at), ...moment(at, 'UTC'), score, locations: [], sensations: [], impacts: [] };
}
const starts = [0, 28, 56, 84, 112].map((n) => addDays('2026-01-01', n));
const periods = starts.map((startDate) => ({ startDate, endDate: null }));
const pairs = starts.flatMap((d) => [entry(d, 5), entry(addDays(d, 1), 0)]);
const now = '2026-05-01';

describe('private check-ins', () => {
  it('retains explicit zero, does not fill missing dates and counts repeated observations once', () => {
    const rows = [entry(now, 0), entry('2026-04-29', 7), entry('2026-04-29', 3, 500)];
    expect(weekPeaks(rows, now).map((p) => p.peak)).toEqual([null, null, null, null, 7, null, 0]);
  });
  it('places an after score on its own local day across midnight', () => {
    const before = Date.parse('2026-04-30T18:29Z');
    const e: CheckIn = {
      ...entry(now, 6),
      ...moment(before, 'Asia/Colombo'),
      activity: 'Rest',
      outcome: { ...moment(before + 120000, 'Asia/Colombo'), rating: 'Better', score: 0 },
    };
    expect(isCheckIn(e)).toBe(true);
    expect(
      weekPeaks([e], now)
        .slice(-2)
        .map((r) => r.peak),
    ).toEqual([6, 0]);
    expect(offerComfort([e], before + 130000, 5, true)).toBeUndefined();
  });
  it('rejects corrupt scores and mismatched dates', () => {
    const e = entry(now, 0);
    expect(isCheckIn(e)).toBe(true);
    for (const score of [NaN, -1, 11, 1.5, null]) expect(isCheckIn({ ...e, score })).toBe(false);
    expect(isCheckIn({ ...e, day: '2026-01-30' })).toBe(false);
  });
  it('requires three paired, completed cycles, including real zeros', () => {
    expect(cycleComparison([...pairs.slice(0, 4), ...pairs.slice(0, 4)], periods, now).higherDay).toBeNull();
    expect(cycleComparison(pairs, periods, now)).toEqual({ pairs: 4, higherDay: 1, count: 4 });
  });
  it('ignores long gaps, future starts, ties and split results', () => {
    expect(cycleComparison(pairs, [periods[0], periods[4]], now).pairs).toBe(0);
    expect(cycleComparison(pairs, periods, starts[1]).pairs).toBe(1);
    expect(
      cycleComparison(
        pairs.map((e) => ({ ...e, score: 3 })),
        periods,
        now,
      ).higherDay,
    ).toBeNull();
    expect(
      cycleComparison(
        pairs.map((e, i) => (i < 4 ? e : { ...e, score: 6 - e.score })),
        periods,
        now,
      ).higherDay,
    ).toBeNull();
  });
  it('ranks only explicit feedback, respecting favorites and opt-out', () => {
    const rows = (['Better', 'Same', 'Better'] as const).map((rating, i) => ({
      ...entry(now, 6, i),
      activity: 'Rest',
      outcome: { ...moment(Date.parse(now) + 100, 'UTC'), rating },
    }));
    const all = [...rows, { ...entry(now, 3), activity: 'Tea' }];
    expect(comfortStats(all)).toEqual([{ activity: 'Rest', total: 3, better: 2 }]);
    expect(recommend(rows.slice(0, 2), ['Rest'], true)).toBeUndefined();
    expect(recommend(all, ['Rest'], true)?.activity).toBe('Rest');
    expect(recommend(all, ['Tea'], true)).toBeUndefined();
    expect(recommend(all, ['Rest'], false)).toBeUndefined();
  });
  it('only offers comfort for a recent, undismissed high reading', () => {
    const e = entry(now, 7);
    expect(offerComfort([e], e.at, 7, true)?.score).toBe(7);
    expect(offerComfort([e], e.at, 8, true)).toBeUndefined();
    expect(offerComfort([e], e.at, 7, false)).toBeUndefined();
    expect(offerComfort([e], e.at, 7, true, e.at)).toBeUndefined();
    expect(offerComfort([e], e.at + 7200000, 7, true)).toBeUndefined();
  });

  it('never counts a skip or a malformed follow-up as a rating', () => {
    const skipped = { ...entry(now, 4), activity: 'Rest', skipped: true };
    expect(isCheckIn(skipped)).toBe(true);
    expect(comfortStats([skipped])).toEqual([]);
    expect(isCheckIn({ ...skipped, skipped: false, outcome: null })).toBe(false);
    expect(isCheckIn({ ...skipped, outcome: { ...moment(skipped.at, 'UTC'), rating: 'Better' } })).toBe(false);
  });

  it('only compares the six most recent completed cycles and accepts two thirds agreement', () => {
    const recent = Array.from({ length: 9 }, (_, i) => ({ startDate: addDays(now, (i - 8) * 28), endDate: null }));
    const rows = recent.flatMap(({ startDate }, i) => [
      entry(startDate, 2),
      entry(addDays(startDate, 1), i < 4 ? 0 : 6),
    ]);
    expect(cycleComparison(rows, recent, now)).toEqual({ pairs: 6, higherDay: 2, count: 4 });
  });
});
