import { colors } from '@owluna/shared';
import { StyleSheet, useColorScheme } from 'react-native';

export function useColors() {
  return colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** The type ramp from docs/DESIGN.md. */
export const type = StyleSheet.create({
  display: { fontFamily: 'Lora_600SemiBold', fontSize: 34, lineHeight: 40 },
  hero: { fontFamily: 'Lora_600SemiBold', fontSize: 56, lineHeight: 60 },
  title: { fontFamily: 'Lora_600SemiBold', fontSize: 22, lineHeight: 28 },
  headline: { fontFamily: 'NunitoSans_700Bold', fontSize: 17, lineHeight: 24 },
  body: { fontFamily: 'NunitoSans_400Regular', fontSize: 16, lineHeight: 24 },
  callout: { fontFamily: 'NunitoSans_400Regular', fontSize: 15, lineHeight: 22 },
  footnote: { fontFamily: 'NunitoSans_600SemiBold', fontSize: 13, lineHeight: 18 },
});
