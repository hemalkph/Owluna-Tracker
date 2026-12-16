import { expect, test } from 'vitest';
import { cycleHistory, computeCycleStats, currentCycleDay, predictNextPeriod } from './cycle';
import type { PeriodEntry } from './types';

const defaults = { cycleLength: 28, periodLength: 5 };
const e = (startDate: string, endDate: string | null = null): PeriodEntry => ({ startDate, endDate });

test('no entries → null prediction and cycle day', () => {
  expect(predictNextPeriod([], defaults)).toBeNull();
  expect(currentCycleDay([], '2026-01-10')).toBeNull();
  expect(computeCycleStats([])).toBeNull();
});

test('one entry uses defaults with low confidence', () => {
  const p = predictNextPeriod([e('2026-01-01', '2026-01-05')], defaults)!;
  expect(p).toMatchObject({
    nextStart: '2026-01-29',
    earliest: '2026-01-27',
    latest: '2026-01-31',
    periodEnd: '2026-02-02',
    confidence: 'low',
  });
});

test('averages regular cycles', () => {
  const s = computeCycleStats([e('2026-01-01'), e('2026-01-30'), e('2026-02-28')])!;
  expect(s.cycleLengths).toEqual([29, 29]);
  expect(s.averageCycleLength).toBe(29);
  expect(s.stdDev).toBe(0);
});

test('ignores a >90 day gap in the average', () => {
  const s = computeCycleStats([e('2025-06-01'), e('2025-10-01'), e('2025-10-29')])!;
  expect(s.cycleLengths).toEqual([122, 28]);
  expect(s.averageCycleLength).toBe(28);
});

test('a period closed 45 days late is ignored in averagePeriodLength', () => {
  const s = computeCycleStats([e('2026-01-01', '2026-01-05'), e('2026-01-29', '2026-03-14')])!;
  expect(s.averagePeriodLength).toBe(5);
});

test('averagePeriodLength is null when no period has an end date', () => {
  expect(computeCycleStats([e('2026-01-01'), e('2026-01-29')])!.averagePeriodLength).toBeNull();
});

test('only invalid gaps → stats null, prediction falls back to defaults', () => {
  expect(computeCycleStats([e('2025-01-01'), e('2025-06-01')])).toBeNull();
  expect(predictNextPeriod([e('2025-01-01'), e('2025-06-01')], defaults)).toMatchObject({
    nextStart: '2025-06-29',
    confidence: 'low',
  });
});

test('ongoing period (no endDate) does not break predictions', () => {
  expect(predictNextPeriod([e('2026-01-01', '2026-01-05'), e('2026-01-29')], defaults)?.nextStart).toBe('2026-02-26');
});

test('unsorted input is sorted', () => {
  expect(computeCycleStats([e('2026-01-30'), e('2026-01-01')])!.cycleLengths).toEqual([29]);
});

test('two to five valid cycles use the average with medium confidence', () => {
  const p = predictNextPeriod([e('2026-01-01', '2026-01-04'), e('2026-01-31', '2026-02-03'), e('2026-03-02')], defaults)!;
  // cycles 30, 30 → average 30; period length 4 days from history
  expect(p).toMatchObject({ nextStart: '2026-04-01', periodEnd: '2026-04-04', confidence: 'medium' });
});

test('six steady cycles give high confidence; the range widens with variation', () => {
  const steady = ['2026-01-01', '2026-01-29', '2026-02-26', '2026-03-26', '2026-04-23', '2026-05-21', '2026-06-18'];
  const p = predictNextPeriod(steady.map((d) => e(d)), defaults)!;
  expect(p).toMatchObject({ nextStart: '2026-07-16', earliest: '2026-07-14', latest: '2026-07-18', confidence: 'high' });

  // cycles 22, 34, 22, 34, 22, 34 → average 28, stdDev 6
  const bumpy = ['2026-01-01', '2026-01-23', '2026-02-26', '2026-03-20', '2026-04-23', '2026-05-15', '2026-06-18'];
  const q = predictNextPeriod(bumpy.map((d) => e(d)), defaults)!;
  expect(q).toMatchObject({ nextStart: '2026-07-16', earliest: '2026-07-10', latest: '2026-07-22', confidence: 'medium' });
});

test('average uses only the last 6 valid cycles', () => {
  // first cycle 40, then six cycles of 28
  const starts = ['2025-11-22', '2026-01-01', '2026-01-29', '2026-02-26', '2026-03-26', '2026-04-23', '2026-05-21', '2026-06-18'];
  expect(computeCycleStats(starts.map((d) => e(d)))!.averageCycleLength).toBe(28);
});

test('currentCycleDay counts the start day as day 1', () => {
  expect(currentCycleDay([e('2026-01-01')], '2026-01-01')).toBe(1);
  expect(currentCycleDay([e('2026-01-01')], '2026-01-10')).toBe(10);
});

test('currentCycleDay ignores a period logged in the future', () => {
  expect(currentCycleDay([e('2026-01-01'), e('2026-02-01')], '2026-01-10')).toBe(10);
  expect(currentCycleDay([e('2026-02-01')], '2026-01-10')).toBeNull();
});

test('history skips a 120-day gap and keeps normal cycles on either side', () => {
  const history = cycleHistory([e('2026-06-26'), e('2026-05-29'), e('2026-01-29'), e('2026-01-01', '2026-01-05')]);
  expect(history).toEqual([
    { startDate: '2026-05-29', lastDay: '2026-06-25', days: 28, recorded: null },
    { startDate: '2026-01-01', lastDay: '2026-01-28', days: 28, recorded: 5 },
  ]);
});
