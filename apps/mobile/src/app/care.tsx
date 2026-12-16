import { CARE_KINDS, radius, spacing, type CareKind } from '@owluna/shared';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import {
  Check,
  Heart,
  HeartHandshake,
  Phone,
  MessageCircle,
  Candy,
  Thermometer,
  CloudMoon,
  Mail,
  Users,
  PencilLine,
} from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { HoldButton } from '@/components/hold-button';
import { Reveal, SoftPress, Stamp } from '@/components/motion';
import { Medallion, Panel } from '@/components/surface';
import { saveErrorMessage, usePartner, useSendCareRequest } from '@/lib/queries';
import { type, useColors } from '@/lib/theme';

const icons = {
  hug: HeartHandshake,
  call: Phone,
  talk: MessageCircle,
  chocolate: Candy,
  unwell: Thermometer,
  space: CloudMoon,
  miss_you: Mail,
  time_together: Users,
  custom: PencilLine,
};
const options = [...CARE_KINDS, ['custom', 'Write your own'] as const];
const MAX = 140;
const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function Care() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const partner = usePartner();
  const send = useSendCareRequest();
  const [kind, setKind] = useState<CareKind | null>(null);
  const [message, setMessage] = useState('');

  const connected = partner.data?.status === 'active' ? partner.data : null;
  const who = connected?.name ?? 'your partner';
  const ready = kind !== null && (kind !== 'custom' || message.trim() !== '');

  const submit = () => {
    if (!connected || !kind) return;
    send.mutate(
      { partnerId: connected.id, kind, message: kind === 'custom' ? message.trim() : undefined },
      {
        onSuccess: () => {
          if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
      },
    );
  };

  let body;
  if (partner.isPending) {
    body = <ActivityIndicator color={c.accentStrong} />;
  } else if (!connected) {
    body = (
      <Panel title="Partner connection" icon={Heart}>
        <Text style={[type.body, { color: c.text }]}>
          Connect with your partner in Settings first, then you can ask for care from here.
        </Text>
      </Panel>
    );
  } else if (send.isSuccess) {
    body = (
      <View style={styles.sent} accessibilityLiveRegion="polite">
        <Stamp>
          <Medallion icon={Check} size={96} />
        </Stamp>
        <Text role="alert" style={[type.title, { color: c.success }]}>
          Sent to {who}
        </Text>
        <Button label="Done" onPress={close} />
      </View>
    );
  } else {
    body = (
      <>
        <Reveal style={{ alignItems: 'center', gap: 12 }}>
          <Medallion icon={Heart} size={76} />
          <Text style={[type.headline, { color: c.text, textAlign: 'center' }]}>What would help right now?</Text>
        </Reveal>
        <View style={styles.chips} role="radiogroup" accessibilityLabel="Request">
          {options.map(([value, label]) => {
            const Icon = icons[value];
            const selected = kind === value;
            return (
              <SoftPress
                key={value}
                role="radio"
                aria-checked={selected}
                accessibilityLabel={label}
                onPress={() => setKind(value)}
                disabled={send.isPending}
                style={[styles.option, selected ? [c.depth.inset, { backgroundColor: c.accentTint }] : c.depth.control]}
              >
                {selected ? (
                  <Check size={24} color={c.accentStrong} />
                ) : (
                  <Icon size={24} color={c.accentStrong} strokeWidth={1.75} />
                )}
                <Text style={[type.footnote, { textAlign: 'center', color: c.text }]}>{label}</Text>
              </SoftPress>
            );
          })}
        </View>

        {kind === 'custom' && (
          <View style={styles.custom}>
            <TextInput
              accessibilityLabel="Your message"
              value={message}
              onChangeText={setMessage}
              maxLength={MAX}
              multiline
              autoFocus
              placeholder="What would help right now?"
              placeholderTextColor={c.muted}
              style={[styles.input, type.body, { color: c.text, ...c.depth.inset, borderColor: c.border }]}
            />
            <Text style={[type.footnote, styles.count, { color: c.muted }]}>
              {message.length}/{MAX}
            </Text>
          </View>
        )}

        {send.isError && (
          <Text role="alert" style={[type.footnote, { color: c.error }]}>
            {saveErrorMessage(send.error, 'send')}
          </Text>
        )}

        <HoldButton label={`Send to ${who}`} disabled={!ready} busy={send.isPending} onComplete={submit} />
      </>
    );
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[
        styles.screen,
        { paddingTop: insets.top + spacing[4], paddingBottom: insets.bottom + spacing[6] },
      ]}
    >
      <View style={styles.header}>
        <Text role="heading" style={[type.display, { color: c.text }]}>
          I need you
        </Text>
        {!send.isSuccess && <Button label="Cancel" variant="plain" onPress={close} />}
      </View>
      {body}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing[5], gap: spacing[6] },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: {
    width: '30%',
    flexGrow: 1,
    borderRadius: 20,
    padding: 8,
    minHeight: 92,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  custom: { gap: spacing[1] },
  input: { minHeight: 96, borderWidth: 1, borderRadius: radius.input, padding: spacing[4], textAlignVertical: 'top' },
  count: { textAlign: 'right' },
  sent: { alignItems: 'center', gap: spacing[4], paddingTop: spacing[10] },
});
