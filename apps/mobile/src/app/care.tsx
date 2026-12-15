import { CARE_KINDS, radius, spacing, type CareKind } from '@owluna/shared';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { saveErrorMessage, usePartner, useSendCareRequest } from '@/lib/queries';
import { type, useColors } from '@/lib/theme';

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
      <Text style={[type.body, { color: c.text }]}>
        Connect with your partner in Settings first, then you can ask for care from here.
      </Text>
    );
  } else if (send.isSuccess) {
    body = (
      <View style={styles.sent} accessibilityLiveRegion="polite">
        <Check color={c.success} size={40} />
        <Text role="alert" style={[type.title, { color: c.success }]}>
          Sent to {who}
        </Text>
        <Button label="Done" onPress={close} />
      </View>
    );
  } else {
    body = (
      <>
        <View style={styles.chips}>
          {CARE_KINDS.map(([value, label]) => (
            <Chip key={value} label={label} selected={kind === value} onPress={() => setKind(value)} />
          ))}
          <Chip label="Write your own" selected={kind === 'custom'} onPress={() => setKind('custom')} />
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
              style={[styles.input, type.body, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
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

        <Button label={`Send to ${who}`} disabled={!ready} busy={send.isPending} onPress={submit} />
      </>
    );
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[styles.screen, { paddingTop: insets.top + spacing[4], paddingBottom: insets.bottom + spacing[6] }]}>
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  custom: { gap: spacing[1] },
  input: { minHeight: 96, borderWidth: 1, borderRadius: radius.input, padding: spacing[4], textAlignVertical: 'top' },
  count: { textAlign: 'right' },
  sent: { alignItems: 'center', gap: spacing[4], paddingTop: spacing[10] },
});
