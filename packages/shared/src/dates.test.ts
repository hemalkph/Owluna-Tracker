import { expect, test } from 'vitest';
import { addDays, daysBetween, toLocalDateKey } from './dates';

test('toLocalDateKey uses Colombo date, not UTC', () => {
  // 2026-03-02 01:00 in Colombo = 2026-03-01 19:30 UTC
  expect(toLocalDateKey(new Date('2026-03-01T19:30:00Z'), 'Asia/Colombo')).toBe('2026-03-02');
});

test('toLocalDateKey just before midnight stays on the same day', () => {
  // 2026-03-01 23:59 in Colombo = 2026-03-01 18:29 UTC
  expect(toLocalDateKey(new Date('2026-03-01T18:29:00Z'), 'Asia/Colombo')).toBe('2026-03-01');
});

test('addDays crosses month and leap day', () => {
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
  expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
});

test('daysBetween', () => {
  expect(daysBetween('2026-01-01', '2026-01-29')).toBe(28);
  expect(daysBetween('2026-01-29', '2026-01-01')).toBe(-28);
});

test('malformed date keys throw instead of producing NaN', () => {
  expect(() => addDays('2026-1-5', 1)).toThrow('Invalid date key');
  expect(() => daysBetween('2026-02-30', '2026-03-01')).toThrow('Invalid date key');
});
