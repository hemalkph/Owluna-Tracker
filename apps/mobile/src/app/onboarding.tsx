import { colors, spacing } from '@owluna/shared';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';

// Placeholder so the sign-in redirect has somewhere to go. Task 5 builds the real onboarding.
export default function Onboarding() {
  const c = colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (
    <View style={[styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>Welcome to Owluna</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing[5] },
  title: { fontFamily: 'Lora_600SemiBold', fontSize: 22, lineHeight: 28 },
});
