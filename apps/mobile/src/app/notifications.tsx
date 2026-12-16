import { Bell, Check, Send } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Reveal } from '@/components/motion';
import { Panel } from '@/components/surface';
import { usePersonal } from '@/lib/personal';
import { usePartner, useSendCareRequest, type Partner } from '@/lib/queries';
import { type, useColors } from '@/lib/theme';

// The full custom message, including the label, must fit the care request limit.
const prefix = 'Notification · ';
const limit = 140 - prefix.length;

export default function Notifications() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const partner = usePartner();

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[styles.screen, { paddingBottom: insets.bottom + 32 }]}
    >
      {partner.isPending ? (
        <ActivityIndicator color={c.primary} />
      ) : partner.isError ? (
        <Panel title="Can’t check your connection">
          <Button label="Try again" onPress={() => void partner.refetch()} />
        </Panel>
      ) : partner.data.status !== 'active' ? (
        <Panel title="No connected partner" icon={Bell}>
          <Text style={[type.body, { color: c.text }]}>Connect a partner in Settings to share an update.</Text>
        </Panel>
      ) : (
        <ShareUpdate key={partner.data.id} partner={partner.data} />
      )}
    </ScrollView>
  );
}

function ShareUpdate({ partner }: { partner: Extract<Partner, { status: 'active' }> }) {
  const c = useColors();
  const { feedback } = usePersonal();
  const send = useSendCareRequest();
  const sending = useRef(false);
  const [step, setStep] = useState<'off' | 'write' | 'review' | 'sent'>('off');
  const [draft, setDraft] = useState('');
  const enabled = step === 'write' || step === 'review';
  const recipient = partner.name?.trim() || 'your connected partner';
  const message = prefix + draft.trim();

  function toggle(on: boolean) {
    if (sending.current) return;
    send.reset();
    setDraft('');
    setStep(on ? 'write' : 'off');
  }

  function submit() {
    if (step !== 'review' || !draft.trim() || message.length > 140 || sending.current) return;
    sending.current = true;
    send.mutate(
      { kind: 'custom', partnerId: partner.id, message },
      {
        onSuccess: () => {
          setDraft('');
          setStep('sent');
          feedback();
        },
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  }

  return (
    <>
      <Panel title="Share a notification" icon={Bell}>
        <View style={styles.row}>
          <Text style={[type.headline, { color: c.text, flex: 1 }]}>One update for {recipient}</Text>
          <Switch
            accessibilityLabel="Share one notification"
            value={enabled}
            disabled={send.isPending}
            onValueChange={toggle}
            trackColor={{ false: c.border, true: c.accent }}
            {...(Platform.OS === 'web' && { activeThumbColor: c.accentStrong })}
            thumbColor={enabled ? c.accentStrong : c.muted}
          />
        </View>
        <Text style={[type.callout, { color: c.muted }]}>
          Write your own summary and review it before sending. Owluna can’t read your phone’s notifications.
        </Text>
        {enabled && (
          <Text style={[type.footnote, { color: c.muted }]}>
            Switching off discards this draft. Sent updates stay in Care requests.
          </Text>
        )}
      </Panel>
      {step === 'write' && (
        <Reveal>
          <Panel title="What would you like to share?">
            <TextInput
              accessibilityLabel="Notification summary"
              multiline
              maxLength={limit}
              value={draft}
              onChangeText={setDraft}
              placeholder="The delivery app says my order has arrived."
              placeholderTextColor={c.muted}
              style={[styles.input, type.body, c.depth.inset, { color: c.text }]}
            />
            <Text style={[type.footnote, { color: c.muted }]}>
              {draft.length} / {limit}
            </Text>
            <Text style={[type.callout, { color: c.muted }]}>
              Leave out login codes, passwords and other people’s private messages.
            </Text>
            <Button label="Review update" disabled={!draft.trim()} onPress={() => setStep('review')} />
          </Panel>
        </Reveal>
      )}
      {step === 'review' && (
        <Reveal>
          <Panel title={'Send to ' + recipient + '?'} icon={Send}>
            <Text selectable style={[type.body, { color: c.text }]}>
              {message}
            </Text>
            <Text style={[type.callout, { color: c.muted }]}>
              This text will be saved in Owluna and shown on their dashboard under Care requests. They may get an alert.
            </Text>
            {send.isError && (
              <Text role="alert" style={[type.callout, { color: c.error }]}>
                Couldn’t confirm delivery. Check your recent requests before trying again.
              </Text>
            )}
            <Button label="Send this update" busy={send.isPending} onPress={submit} />
            <Button
              label="Edit"
              variant="tint"
              disabled={send.isPending}
              onPress={() => {
                send.reset();
                setStep('write');
              }}
            />
            <Button label="Discard" variant="plain" disabled={send.isPending} onPress={() => toggle(false)} />
          </Panel>
        </Reveal>
      )}
      {step === 'sent' && (
        <View accessibilityLiveRegion="polite">
          <Panel title={'Sent to ' + recipient} icon={Check}>
            <Text style={[type.body, { color: c.text }]}>
              Sharing is off again. You can see the update in your recent care requests.
            </Text>
          </Panel>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 18, width: '100%', maxWidth: 500, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: { minHeight: 116, borderRadius: 18, padding: 16, textAlignVertical: 'top' },
});
