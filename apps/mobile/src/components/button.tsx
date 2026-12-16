import { SoftPress } from '@/components/motion';
import { radius, spacing } from '@owluna/shared';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { type, useColors } from '@/lib/theme';

type Props = {
  label: string;
  onPress: () => void;
  /** primary: pink pill. tint: raised secondary. plain: text only. */
  variant?: 'primary' | 'tint' | 'plain';
  disabled?: boolean;
  busy?: boolean;
  icon?: ReactNode;
};

export function Button({ label, onPress, variant = 'primary', disabled = false, busy = false, icon }: Props) {
  const c = useColors();
  const surface = { primary: c.depth.action, tint: c.depth.control, plain: styles.plain }[variant];
  const foreground = { primary: c.onPrimary, tint: c.text, plain: c.accentStrong }[variant];
  const inactive = disabled || busy;

  return (
    <SoftPress
      role="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        surface,
        disabled && { opacity: 0.55 },
        pressed && variant !== 'plain' && c.depth.inset,
        pressed && variant === 'primary' && { backgroundColor: c.primary },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          {icon}
          <Text style={[type.headline, { color: foreground, flexShrink: 1, textAlign: 'center' }]}>{label}</Text>
        </>
      )}
    </SoftPress>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radius.pill,
    paddingHorizontal: spacing[4],
    flexDirection: 'row',
    gap: spacing[2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  plain: { minHeight: 44, paddingHorizontal: spacing[2] },
});
