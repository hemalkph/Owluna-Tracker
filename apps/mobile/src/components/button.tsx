import { radius, spacing } from '@owluna/shared';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { type, useColors } from '@/lib/theme';

type Props = {
  label: string;
  onPress: () => void;
  /** primary: plum pill. tint: lavender pill. plain: text only. */
  variant?: 'primary' | 'tint' | 'plain';
  disabled?: boolean;
  busy?: boolean;
  icon?: ReactNode;
};

export function Button({ label, onPress, variant = 'primary', disabled = false, busy = false, icon }: Props) {
  const c = useColors();
  const background = { primary: c.primary, tint: c.accentTint, plain: 'transparent' }[variant];
  const foreground = { primary: c.onPrimary, tint: c.text, plain: c.accentStrong }[variant];
  const inactive = disabled || busy;

  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'plain' && styles.plain,
        { backgroundColor: background, opacity: disabled ? 0.5 : 1 },
        pressed && styles.pressed,
      ]}>
      {busy ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          {icon}
          <Text style={[type.headline, { color: foreground }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radius.pill,
    paddingHorizontal: spacing[6],
    flexDirection: 'row',
    gap: spacing[2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  plain: { minHeight: 44, paddingHorizontal: spacing[2] },
  pressed: { transform: [{ scale: 0.97 }] },
});
