import { APP_NAME, colors, spacing } from '@owluna/shared';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';

export default function Index() {
  const c = colors[useColorScheme() === 'dark' ? 'dark' : 'light'];

  return (
    <View style={[styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>{APP_NAME}</Text>
      <Text style={[styles.tagline, { color: c.muted }]}>Loved in every phase.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  title: { fontFamily: 'Lora_600SemiBold', fontSize: 34, lineHeight: 40 },
  tagline: { fontFamily: 'NunitoSans_400Regular', fontSize: 15, lineHeight: 22 },
});
