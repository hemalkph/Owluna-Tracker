import { CARE_KINDS, careLabel, radius, spacing, type CareKind } from '@owluna/shared';
import { usePersonal } from '@/lib/personal';
import { router } from 'expo-router';
import {
  Candy,
  Check,
  Clock,
  CloudMoon,
  Heart,
  MessageCircle,
  PencilLine,
  Phone,
  Thermometer,
  Star,
} from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Animated, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { HoldButton } from '@/components/hold-button';
import { Reveal, SoftPress, useBeat } from '@/components/motion';
import { PetCarePrompt } from '@/components/pet-greeting';
import { Medallion, Panel } from '@/components/surface';
import { Luna, type LunaPose } from '@/components/luna';
import { formatNoteTime } from '@/lib/format';
import { saveErrorMessage, useCareRequests, usePartner, useSendCareRequest, type CareRequest } from '@/lib/queries';
import { useProfile } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

const icons = {
  hug: Heart,
  call: Phone,
  talk: MessageCircle,
  chocolate: Candy,
  unwell: Thermometer,
  space: CloudMoon,
  miss_you: Heart,
  time_together: Star,
  custom: PencilLine,
};
const carePoses: Record<CareKind, LunaPose> = {
  hug: 'comfort',
  call: 'winking',
  talk: 'neutral',
  chocolate: 'excited',
  unwell: 'exhausted',
  space: 'grumpy',
  miss_you: 'kissing',
  time_together: 'happy',
  custom: 'shy',
};
const options = [...CARE_KINDS, ['custom', 'Write your own'] as const];
const MAX = 140;
const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function Care() {
  const { feedback } = usePersonal();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const profile = useProfile().data!;
  const partner = usePartner();
  const requests = useCareRequests();
  const send = useSendCareRequest();
  const [kind, setKind] = useState<CareKind | null>(null);
  const [message, setMessage] = useState('');

  const connected = partner.data?.status === 'active' ? partner.data : null;
  const who = connected?.name ?? 'your partner';
  const whoCap = connected?.name ?? 'Your partner';
  const ready = kind !== null && (kind !== 'custom' || message.trim() !== '');
  const recent = (requests.data ?? []).slice(0, 5);

  const submit = () => {
    if (!connected || !kind) return;
    send.mutate(
      { partnerId: connected.id, kind, message: kind === 'custom' ? message.trim() : undefined },
      {
        onSuccess: () => {
          feedback();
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
        <Luna
          pose={kind === 'space' || kind === 'unwell' ? 'relieved' : 'hearts'}
          size={180}
          fallback={<Medallion icon={Check} size={86} />}
        />
        <Text role="alert" style={[type.title, { color: c.success }]}>
          Sent to {who}
        </Text>
        <Text style={[type.callout, { color: c.muted, textAlign: 'center' }]}>You can see their response on Home.</Text>
        <Button label="Done" onPress={close} />
      </View>
    );
  } else {
    body = (
      <>
        <Reveal style={{ alignItems: 'center', gap: 12 }}>
          <Luna pose={kind ? carePoses[kind] : 'loving'} size={108} fallback={<Medallion icon={Heart} size={76} />} />
          <PetCarePrompt />
        </Reveal>
        <View style={styles.chips} role="radiogroup" accessibilityLabel="Request">
          {options.map(([value, label]) => {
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
                <CareIcon kind={value} selected={selected} />
                {selected && (
                  <View style={{ position: 'absolute', right: 6, top: 6 }}>
                    <Check size={16} color={c.accentStrong} />
                  </View>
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

        {recent.length > 0 && (
          <Panel title="Recent requests" icon={Clock}>
            {recent.map((item, i) => (
              <RecentCareItem key={item.id} item={item} who={whoCap} timeZone={profile.timezone} divider={i > 0} />
            ))}
          </Panel>
        )}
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

function CareIcon({ kind, selected }: { kind: CareKind; selected: boolean }) {
  const c = useColors();
  const beat = useBeat(Number(selected), 640);
  const Icon = icons[kind];
  const pair = kind === 'hug' || kind === 'time_together';
  const degrees = kind === 'call' ? 17 : kind === 'chocolate' ? 28 : 6;
  const turn = beat.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: [0, -degrees, degrees, -degrees / 2, 0].map((n) => n + 'deg'),
  });
  const lift = beat.interpolate({ inputRange: [0, 0.43, 1], outputRange: [0, kind === 'space' ? 4 : -5, 0] });
  const embrace = beat.interpolate({ inputRange: [0, 0.55, 1], outputRange: [5, -3, 0] });
  return (
    <View
      style={[
        c.depth.pearl,
        { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
      ]}
    >
      <Animated.View
        style={{ flexDirection: 'row', transform: selected ? [{ rotate: turn }, { translateY: lift }] : [] }}
      >
        {(pair ? [-1, 1] : [0]).map((side) => (
          <Animated.View
            key={side}
            style={{ transform: selected && pair ? [{ translateX: Animated.multiply(embrace, side) }] : [] }}
          >
            <Icon
              size={pair ? 17 : 24}
              color={c.accentStrong}
              fill={selected && (pair || kind === 'miss_you') ? c.accent : 'transparent'}
              strokeWidth={1.8}
            />
          </Animated.View>
        ))}
      </Animated.View>
    </View>
  );
}

function RecentCareItem({
  item,
  who,
  timeZone,
  divider,
}: {
  item: CareRequest;
  who: string;
  timeZone: string;
  divider: boolean;
}) {
  const c = useColors();
  const statusInfo =
    item.status === 'acknowledged'
      ? { label: `${who} saw this · On the way`, bg: c.accentTint, iconColor: c.accentStrong, confirmed: true }
      : item.status === 'resolved'
        ? { label: `Resolved`, bg: c.successTint, iconColor: c.success, confirmed: true }
        : { label: 'Sent · waiting', bg: c.background, iconColor: c.muted, confirmed: false };

  return (
    <View
      style={[
        styles.recentRow,
        divider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, paddingTop: spacing[3] },
      ]}
    >
      <View style={styles.recentHeader}>
        <Text style={[type.callout, { color: c.text, flex: 1 }]}>{careLabel(item.kind, item.message)}</Text>
        <Text style={[type.footnote, { color: c.muted }]}>{formatNoteTime(item.createdAt, timeZone)}</Text>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
        {statusInfo.confirmed && <Check color={statusInfo.iconColor} size={14} strokeWidth={2.3} />}
        <Text style={[type.footnote, { color: statusInfo.confirmed ? c.text : c.muted }]}>{statusInfo.label}</Text>
      </View>
    </View>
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
  recentRow: { gap: spacing[2] },
  recentHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing[2] },
  statusBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing[3],
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
});
