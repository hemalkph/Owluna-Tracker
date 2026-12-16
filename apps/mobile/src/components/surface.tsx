import { type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Reveal } from '@/components/motion';
import { Luna, type LunaPose } from '@/components/luna';
import { type, useColors } from '@/lib/theme';

export function Medallion({ icon: Icon, size = 52 }: { icon: LucideIcon; size?: number }) {
  const c = useColors();
  return (
    <View style={[c.depth.inset, styles.center, { width: size, height: size }]}>
      <View style={[c.depth.control, styles.center, { width: size * 0.76, height: size * 0.76 }]}>
        <Icon color={c.accentStrong} size={size * 0.42} strokeWidth={1.8} />
      </View>
    </View>
  );
}

export function Heading({
  title,
  subtitle,
  icon,
  pose,
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  pose: LunaPose;
}) {
  const c = useColors();
  return (
    <Reveal style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text role="heading" style={[type.display, { color: c.text }]}>
          {title}
        </Text>
        {subtitle && <Text style={[type.callout, { color: c.muted }]}>{subtitle}</Text>}
      </View>
      <Luna pose={pose} size={80} fallback={<Medallion icon={icon} size={60} />} />
    </Reveal>
  );
}

export function Panel({ children, title, icon: Icon }: { children: ReactNode; title?: string; icon?: LucideIcon }) {
  const c = useColors();
  return (
    <View style={[styles.panel, c.depth.raised]}>
      {title && (
        <View style={styles.row}>
          {Icon && <Icon size={21} color={c.accentStrong} strokeWidth={1.8} />}
          <Text role="heading" style={[type.headline, { flex: 1, color: c.text }]}>
            {title}
          </Text>
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  center: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  panel: { borderRadius: 24, padding: 18, gap: 12 },
});
