import { describe, expect, it } from 'vitest';

import { careLabel, painWord } from './labels';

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
