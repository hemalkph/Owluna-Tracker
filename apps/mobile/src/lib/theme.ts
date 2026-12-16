import { mobileColors } from '@owluna/shared';
import { useContext } from 'react';
import { ThemeContext } from './preferences';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

type Colors = typeof mobileColors.light;

// One light source at the top left. Inset shadows reverse the raised edge.
function theme(c: Colors) {
  const dark = c === mobileColors.dark;
  const legacy = Platform.OS === 'android' && Platform.Version < 29;
  const fallback = legacy ? { boxShadow: undefined, borderWidth: 1, borderColor: c.border } : {};
  const glow = dark ? '#FFADCF33' : '#FFFFFFDC';
  const depth = StyleSheet.create({
    raised: {
      backgroundColor: c.surface,
      boxShadow: `-4px -4px 10px ${c.highlight}, 5px 6px 13px ${c.shade}88`,
      ...fallback,
    },
    control: {
      backgroundColor: c.background,
      boxShadow: `-2px -3px 6px ${c.highlight}, 3px 4px 7px ${c.shade}AA, inset 0px 1px 1px ${c.highlight}`,
      ...fallback,
    },
    inset: {
      backgroundColor: c.background,
      boxShadow: `inset 3px 4px 7px ${c.shade}A8, inset -3px -4px 7px ${c.highlight}`,
      ...fallback,
    },
    well: {
      backgroundColor: c.background,
      boxShadow: `inset 5px 7px 12px ${c.shade}C0, inset -6px -7px 12px ${c.highlight}`,
      ...fallback,
    },
    action: {
      backgroundColor: c.primary,
      boxShadow: `0px 5px 10px ${c.primary}42, inset 0px 2px 3px ${dark ? '#FFADCF33' : '#FFFFFF45'}, inset 0px -2px 4px #87003935`,
      ...fallback,
    },
    bead: {
      backgroundColor: dark ? '#DC78A4' : c.blush,
      boxShadow: `0px 4px 7px ${dark ? '#090B1266' : '#A5195852'}, inset 3px 4px 6px ${glow}, inset -4px -5px 7px #F1448FA6`,
      ...fallback,
    },
    pearl: {
      backgroundColor: dark ? '#57263E' : '#FFE6F1',
      boxShadow: `inset 1px 2px 2px ${glow}, 1px 2px 4px #CC186744`,
      ...fallback,
    },
    fill: {
      backgroundColor: c.accent,
      boxShadow: `inset 0px -22px 28px ${dark ? '#9F245866' : '#FFFFFF88'}`,
      ...fallback,
    },
  });
  return {
    ...c,
    depth,
    dark,
    beadInk: dark ? '#21101B' : '#69153D',
    arcEnd: dark ? '#DB737D' : '#FFA3A4',
    arcPink: dark ? '#D75690' : '#FC63A8',
    segment: legacy ? undefined : `inset 0px 2px 3px ${glow}, inset 0px -2px 3px #9E214C25`,
  };
}

const themes = { light: theme(mobileColors.light), dark: theme(mobileColors.dark) };

export function useColors() {
  const system = useColorScheme();
  const { mode } = useContext(ThemeContext);
  return themes[(mode === 'system' ? system : mode) === 'dark' ? 'dark' : 'light'];
}

export const type = StyleSheet.create({
  display: { fontFamily: 'NunitoSans_800ExtraBold', fontSize: 34, lineHeight: 42, letterSpacing: -1 },
  hero: { fontFamily: 'NunitoSans_700Bold', fontSize: 64, lineHeight: 72, letterSpacing: -2 },
  title: { fontFamily: 'NunitoSans_700Bold', fontSize: 22, lineHeight: 29, letterSpacing: -0.4 },
  headline: { fontFamily: 'NunitoSans_700Bold', fontSize: 17, lineHeight: 24 },
  body: { fontFamily: 'NunitoSans_400Regular', fontSize: 16, lineHeight: 24 },
  callout: { fontFamily: 'NunitoSans_600SemiBold', fontSize: 15, lineHeight: 22 },
  footnote: { fontFamily: 'NunitoSans_600SemiBold', fontSize: 13, lineHeight: 18 },
});
