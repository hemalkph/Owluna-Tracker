import { describe, expect, test } from 'vitest';
import { colors, mobileColors, type Palette } from './tokens';

// WCAG 2.x relative luminance contrast ratio
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [foreground, background, minimum ratio]: 4.5 for text, 3 for outlines and icons
const pairs: [keyof Palette, keyof Palette, number][] = [
  ['text', 'background', 4.5],
  ['text', 'surface', 4.5],
  ['muted', 'background', 4.5],
  ['muted', 'surface', 4.5],
  ['onPrimary', 'primary', 4.5],
  ['text', 'accentTint', 4.5],
  ['text', 'period', 4.5],
  ['text', 'periodTint', 4.5],
  ['text', 'successTint', 4.5],
  ['accentStrong', 'background', 4.5],
  ['success', 'background', 4.5],
  ['error', 'surface', 4.5],
  ['predicted', 'background', 3],
  ['predicted', 'surface', 3],
];

describe.each([['dashboard', colors], ['mobile', mobileColors]] as const)('%s contrast', (_, palette) => {
  describe.each(['light', 'dark'] as const)('%s', (theme) => {
    test.each(pairs)('%s on %s ≥ %s', (fg, bg, min) => {
      expect(contrast(palette[theme][fg], palette[theme][bg])).toBeGreaterThanOrEqual(min);
    });
  });
});
