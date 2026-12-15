// Design tokens from docs/DESIGN.md. Change them there first; tokens.test.ts guards contrast.

export type Palette = {
  background: string;
  surface: string;
  text: string;
  muted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  accentTint: string;
  accentStrong: string;
  period: string;
  periodTint: string;
  predicted: string;
  success: string;
  successTint: string;
  error: string;
  border: string;
};

export const colors: { light: Palette; dark: Palette } = {
  light: {
    background: '#FFF9F3',
    surface: '#FFFFFF',
    text: '#493653',
    muted: '#6E5C78',
    primary: '#493653',
    onPrimary: '#FFF9F3',
    accent: '#A78BCA',
    accentTint: '#ECE4F6',
    accentStrong: '#7A5BA6',
    period: '#D99BAE',
    periodTint: '#F7E3EA',
    predicted: '#A8566F',
    success: '#56744F',
    successTint: '#E6EEE3',
    error: '#B3261E',
    border: '#EFE6EC',
  },
  dark: {
    background: '#16131F',
    surface: '#221D2E',
    text: '#FAF8FF',
    muted: '#BDB3CB',
    primary: '#C3AEE0',
    onPrimary: '#241B2E',
    accent: '#A78BCA',
    accentTint: '#362C4A',
    accentStrong: '#C3AEE0',
    period: '#7A4458',
    periodTint: '#3A2530',
    predicted: '#E3A9BC',
    success: '#B8CDB3',
    successTint: '#26302A',
    error: '#F2B8B5',
    border: '#3A3248',
  },
};

export const radius = { input: 12, card: 20, sheet: 28, pill: 999 } as const;

export const spacing = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;
