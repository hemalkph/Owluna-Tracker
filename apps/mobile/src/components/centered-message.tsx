import { Medallion } from '@/components/surface';
import { ShieldCheck } from 'lucide-react-native';
import { APP_NAME, spacing } from '@owluna/shared';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { type, useColors } from '@/lib/theme';

export function CenteredMessage({ message, action, onAction }: { message: string; action: string; onAction: () => void }) {
  const c = useColors();
  return (
    <View style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: c.background }]}>
      <Medallion icon={ShieldCheck} size={92} />
      <Text style={[type.display, { color: c.text }]}>{APP_NAME}</Text>
      <Text style={[type.body, { color: c.muted, textAlign: 'center' }]}>{message}</Text>
      <Button label={action} onPress={onAction} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', justifyContent: 'center', gap: spacing[4], padding: spacing[5] },
});
