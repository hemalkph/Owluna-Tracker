import { APP_NAME, colors, radius, spacing } from '@owluna/shared';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

/** Full-screen message with one action: the app lock and the "can't reach Owluna" screen. */
export function CenteredMessage({ message, action, onAction }: { message: string; action: string; onAction: () => void }) {
  const c = colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (
    <View style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>{APP_NAME}</Text>
      <Text style={[styles.message, { color: c.muted }]}>{message}</Text>
      <Pressable
        role="button"
        onPress={onAction}
        style={({ pressed }) => [styles.button, { backgroundColor: c.primary }, pressed && styles.pressed]}>
        <Text style={[styles.buttonText, { color: c.onPrimary }]}>{action}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', justifyContent: 'center', gap: spacing[4], padding: spacing[5] },
  title: { fontFamily: 'Lora_600SemiBold', fontSize: 34, lineHeight: 40 },
  message: { fontFamily: 'NunitoSans_400Regular', fontSize: 16, lineHeight: 24, textAlign: 'center' },
  button: {
    minHeight: 52,
    minWidth: 200,
    paddingHorizontal: spacing[6],
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing[2],
  },
  pressed: { transform: [{ scale: 0.97 }] },
  buttonText: { fontFamily: 'NunitoSans_700Bold', fontSize: 17, lineHeight: 24 },
});
