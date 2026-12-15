import { expect, test } from 'vitest';
import { addDays, daysBetween, formatDateKey, formatDateRange, isDateKey, toLocalDateKey, zonedTimeToUtc } from './dates';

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

test('isDateKey accepts real dates only', () => {
  expect(isDateKey('2026-12-15')).toBe(true);
  expect(isDateKey('2026-02-30')).toBe(false);
  expect(isDateKey('../etc')).toBe(false);
});

test('formatDateKey shows the calendar date in any host timezone', () => {
  expect(formatDateKey('2026-12-15', { weekday: 'long', day: 'numeric', month: 'long' })).toBe('Tuesday 15 December');
});

test('formatDateRange spans the new year and collapses one day', () => {
  expect(formatDateRange('2026-12-28', '2027-01-01')).toBe('28 Dec – 1 Jan');
  expect(formatDateRange('2026-12-28', '2026-12-28')).toBe('28 Dec');
});

test('zonedTimeToUtc reads a Colombo wall time as UTC+05:30', () => {
  expect(zonedTimeToUtc('2026-12-16T09:30', 'Asia/Colombo').toISOString()).toBe('2026-12-16T04:00:00.000Z');
});

test('zonedTimeToUtc crosses midnight back into the previous UTC day', () => {
  expect(zonedTimeToUtc('2027-01-01T03:00', 'Asia/Colombo').toISOString()).toBe('2026-12-31T21:30:00.000Z');
});

test('zonedTimeToUtc follows daylight saving where a zone has it', () => {
  expect(zonedTimeToUtc('2026-07-01T12:00', 'Europe/London').toISOString()).toBe('2026-07-01T11:00:00.000Z');
  expect(zonedTimeToUtc('2026-12-01T12:00', 'Europe/London').toISOString()).toBe('2026-12-01T12:00:00.000Z');
});

test('zonedTimeToUtc rejects anything that is not a date and time', () => {
  expect(() => zonedTimeToUtc('tomorrow', 'Asia/Colombo')).toThrow();
});
