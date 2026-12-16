import { describe, expect, it } from 'vitest';

import { careLabel, painWord, PET_NAMES, petNameIndex } from './labels';

describe('painWord', () => {
  it('names each band', () => {
    expect([0, 1, 3, 4, 6, 7, 9, 10].map(painWord)).toEqual([
      'No pain', 'Mild', 'Mild', 'Moderate', 'Moderate', 'Severe', 'Severe', 'Worst',
    ]);
  });
});

describe('careLabel', () => {
  it('uses her words for a custom request and the preset label otherwise', () => {
    expect(careLabel('custom', 'Bring tea')).toBe('Bring tea');
    expect(careLabel('miss_you', null)).toBe('Miss you');
  });
});

describe('PET_NAMES', () => {
  it('includes Saa, Chuti amma, and Chuti amma in Sinhala', () => {
    expect(PET_NAMES.map((name) => name.label)).toEqual(['Saa', 'Chuti amma', 'චූටි අම්මා']);
    expect(PET_NAMES[2].script).toBe('sinhala');
    expect(PET_NAMES[2].spoken).toBe('Chuti amma');
  });

  it('wraps any seed safely into a valid index', () => {
    expect([-3, -1, 0, 1, 2, 3, 5].map(petNameIndex)).toEqual([0, 2, 0, 1, 2, 0, 2]);
  });
});
