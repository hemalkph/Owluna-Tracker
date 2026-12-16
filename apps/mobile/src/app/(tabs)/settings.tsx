import { SoftPress } from '@/components/motion';
import { Heading, Panel } from '@/components/surface';
import { Activities, ComfortSwitch } from '@/components/comfort';
import { reminderHour, setReminder } from '@/lib/push';
import { ThemePicker } from '@/components/theme-picker';
import { radius, spacing } from '@owluna/shared';
import { usePersonal } from '@/lib/personal';
import { router } from 'expo-router';
import {
  Bell,
  Check,
  ChevronRight,
  CircleUserRound,
  Globe,
  HeartHandshake,
  Minus,
  Palette,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { getAppLock, setAppLock } from '@/lib/app-lock';
import { confirm } from '@/lib/confirm';
import {
  saveErrorMessage,
  useCreateInvite,
  useDisconnect,
  usePartner,
  useSetSharing,
  useSharing,
  useUpdateProfile,
  type Partner,
  type Sharing,
} from '@/lib/queries';
import { useProfile, useSession } from '@/lib/session';
import { type, useColors } from '@/lib/theme';

const SWITCHES: [keyof Sharing, string, string][] = [
  ['share_cycle', 'Cycle', 'your period dates and estimates'],
  ['share_pain', 'Pain', 'your pain level'],
  ['share_symptoms', 'Symptoms', 'your symptoms'],
];

const FALLBACK_TIMEZONES = [
  'Asia/Colombo',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Bangkok',
  'Asia/Manila',
  'Asia/Hong_Kong',
  'Asia/Seoul',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Pacific/Auckland',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Amsterdam',
  'Europe/Zurich',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'UTC',
];

function getDeviceTimezone(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && tz.length > 0 ? tz : null;
  } catch {
    return null;
  }
}

function getAllTimezones(extra: (string | null | undefined)[]): string[] {
  let list: string[] = FALLBACK_TIMEZONES;
  try {
    const supported = (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone');
    if (supported && supported.length > 0) list = supported;
  } catch {
    // Use curated fallback list if runtime doesn't expose Intl.supportedValuesOf.
  }
  const set = new Set(list);
  for (const tz of extra) if (tz) set.add(tz);
  return [...set].sort((a, b) => a.localeCompare(b));
}

export default function Settings() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { signOut } = useSession();
  const partner = usePartner();
  const sharing = useSharing();
  const setSharing = useSetSharing();
  const connected = partner.data?.status === 'active';
  const name = (partner.data?.status === 'active' && partner.data.name) || 'your partner';

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[styles.screen, { paddingTop: insets.top + spacing[4] }]}
    >
      <Heading title="Settings" pose="winking" icon={SlidersHorizontal} />

      <ProfileSection />

      <Panel title="Appearance" icon={Palette}>
        <ThemePicker />
      </Panel>

      <PersonalSettings />
      {Platform.OS !== 'web' && <ReminderSettings />}

      {/* Connecting resets sharing to off, so the switches only mean something while connected. */}
      {connected && (
        <Panel icon={Users} title={`Sharing with ${name}`}>
          {SWITCHES.map(([key, label, what]) => (
            <Row key={key} label={label} hint={`Lets ${name} see ${what}`}>
              <Switch
                accessibilityLabel={label}
                accessibilityHint={`Lets ${name} see ${what}`}
                value={sharing.data?.[key] ?? false}
                disabled={!sharing.data}
                onValueChange={(on) => setSharing.mutate({ [key]: on })}
                trackColor={{ false: `${c.muted}66`, true: c.accent }}
                {...(Platform.OS === 'web' && { activeThumbColor: c.accentStrong })}
                thumbColor={sharing.data?.[key] ? c.accentStrong : undefined}
              />
            </Row>
          ))}
          <Text style={[type.callout, { color: c.text }]}>Your notes are never shared.</Text>
          {setSharing.isError && <ErrorText>{saveErrorMessage(setSharing.error)}</ErrorText>}
          {sharing.isError && !sharing.data && <ErrorText>Can’t load your sharing settings right now.</ErrorText>}
        </Panel>
      )}

      <Panel icon={HeartHandshake} title="Partner">
        {partner.isPending ? <ActivityIndicator color={c.accentStrong} /> : <PartnerSection partner={partner.data} />}
      </Panel>

      {Platform.OS !== 'web' && <AppLockCard />}

      <Button label="Sign out" variant="plain" onPress={() => signOut()} />
    </ScrollView>
  );
}

const choices = [
  ['insights', 'Local insights', 'Use private check-ins for patterns, comfort suggestions and a quieter Home prompt.'],
  ['companion', 'Owl companion', 'Show Luna throughout the app.'],
  ['motion', 'Gentle animations', 'Always respects Reduce Motion on your phone.'],
  ['vibration', 'Touch feedback', 'A light tap after saving.'],
  ['tap', 'Tap to log pain', 'Use number buttons instead of the Glide slider.'],
  ['showNote', 'Favorite note', 'Show your most recently favorited note in Comfort mode.'],
] as const;

function PersonalSettings() {
  const { prefs, change, failed } = usePersonal();
  const c = useColors();
  return (
    <Panel title="Make it yours" icon={HeartHandshake}>
      {choices.map(([key, label, hint]) => (
        <Row key={key} label={label} hint={hint}>
          <Switch
            accessibilityLabel={label}
            value={prefs[key]}
            onValueChange={(v) => change({ [key]: v })}
            trackColor={{ false: c.border, true: c.accent }}
            thumbColor={c.surface}
          />
        </Row>
      ))}
      {prefs.insights && (
        <>
          <Text style={[type.callout, { color: c.text }]}>Offer Comfort mode at this score or higher</Text>
          <View
            role="radiogroup"
            accessibilityLabel="Comfort prompt threshold"
            style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}
          >
            {[5, 6, 7, 8, 9, 10].map((n) => (
              <SoftPress
                key={n}
                role="radio"
                aria-checked={prefs.comfortAt === n}
                onPress={() => change({ comfortAt: n })}
                style={[
                  prefs.comfortAt === n ? c.depth.action : c.depth.control,
                  {
                    minHeight: 44,
                    minWidth: 44,
                    flexGrow: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 16,
                  },
                ]}
              >
                <Text style={[type.headline, { color: prefs.comfortAt === n ? c.onPrimary : c.text }]}>{n}</Text>
              </SoftPress>
            ))}
          </View>
        </>
      )}
      <ComfortSwitch />
      <Text style={[type.callout, { color: c.muted }]}>
        Simplify Home and pause motion and touch feedback for this session.
      </Text>
      <Activities edit />
      {failed && <ErrorText>Couldn’t save your preferences on this phone.</ErrorText>}
    </Panel>
  );
}

function ReminderSettings() {
  const c = useColors();
  const [hour, setHour] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    reminderHour()
      .then(setHour)
      .catch(() => setError(true))
      .finally(() => setBusy(false));
  }, []);
  async function choose(next: number | null) {
    setBusy(true);
    setError(false);
    try {
      await setReminder(next);
      setHour(next);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Gentle reminder" icon={SlidersHorizontal}>
      <Text style={[type.callout, { color: c.muted }]}>
        One quiet daily reminder in local time. No health details on your lock screen.
      </Text>
      <View
        role="radiogroup"
        accessibilityLabel="Daily reminder"
        style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}
      >
        {([null, 9, 14, 20] as const).map((h, i) => (
          <SoftPress
            key={i}
            disabled={busy}
            role="radio"
            aria-checked={h === hour}
            style={[
              h === hour ? c.depth.action : c.depth.control,
              { minHeight: 46, borderRadius: 18, padding: 10, flexGrow: 1, justifyContent: 'center' },
            ]}
            onPress={() => choose(h)}
          >
            <Text style={[type.callout, { textAlign: 'center', color: h === hour ? c.onPrimary : c.text }]}>
              {['Off', '9 AM', '2 PM', '8 PM'][i]}
            </Text>
          </SoftPress>
        ))}
      </View>
      {error && <ErrorText>Couldn’t update your reminder. Check notification permissions and try again.</ErrorText>}
    </Panel>
  );
}

function ProfileSection() {
  const { feedback } = usePersonal();
  const c = useColors();
  const profile = useProfile().data!;
  const update = useUpdateProfile();
  const deviceTz = useMemo(() => getDeviceTimezone(), []);

  const [displayName, setDisplayName] = useState(profile.display_name ?? '');
  const [cycleLength, setCycleLength] = useState(profile.cycle_length);
  const [periodLength, setPeriodLength] = useState(profile.period_length);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const trimmedName = displayName.trim();
  const dirty =
    trimmedName !== (profile.display_name ?? '') ||
    cycleLength !== profile.cycle_length ||
    periodLength !== profile.period_length ||
    timezone !== profile.timezone;

  const markEdited = () => {
    if (savedBanner) setSavedBanner(false);
    if (update.isError) update.reset();
  };

  const save = () => {
    setSavedBanner(false);
    update.mutate(
      {
        display_name: trimmedName ? trimmedName : null,
        cycle_length: cycleLength,
        period_length: periodLength,
        timezone,
      },
      {
        onSuccess: () => {
          feedback();
          setSavedBanner(true);
        },
      },
    );
  };

  return (
    <Panel title="Profile & cycle" icon={CircleUserRound}>
      <View style={styles.field}>
        <Text style={[type.headline, { color: c.text }]}>Nickname</Text>
        <Text style={[type.footnote, { color: c.muted }]}>Shown in greetings and to your partner.</Text>
        <TextInput
          accessibilityLabel="Nickname"
          value={displayName}
          onChangeText={(text) => {
            markEdited();
            setDisplayName(text);
          }}
          maxLength={50}
          placeholder="Nickname"
          placeholderTextColor={c.muted}
          style={[styles.input, type.body, { color: c.text, ...c.depth.inset, borderColor: c.border }]}
        />
      </View>

      <Row label="Cycle length" hint="Default days between periods (15–90)">
        <CompactStepper
          label="cycle length"
          value={cycleLength}
          min={15}
          max={90}
          onChange={(n) => {
            markEdited();
            setCycleLength(n);
          }}
        />
      </Row>

      <Row label="Period length" hint="Typical days of bleeding (1–15)">
        <CompactStepper
          label="period length"
          value={periodLength}
          min={1}
          max={15}
          onChange={(n) => {
            markEdited();
            setPeriodLength(n);
          }}
        />
      </Row>

      <View style={styles.field}>
        <Text style={[type.headline, { color: c.text }]}>Timezone</Text>
        <Text style={[type.footnote, { color: c.muted }]}>Sets when each day begins for your logs and cycle.</Text>
        <SoftPress
          role="button"
          accessibilityLabel={`Timezone ${timezone}. Change timezone`}
          onPress={() => setPickerOpen(true)}
          style={({ pressed }) => [styles.tzButton, pressed ? c.depth.inset : c.depth.control]}
        >
          <Globe color={c.accentStrong} size={18} strokeWidth={1.8} />
          <Text style={[type.callout, { color: c.text, flex: 1 }]}>{timezone}</Text>
          <ChevronRight color={c.muted} size={18} />
        </SoftPress>
        {deviceTz && deviceTz !== timezone && (
          <Button
            label={`Use device timezone (${deviceTz})`}
            variant="plain"
            onPress={() => {
              markEdited();
              setTimezone(deviceTz);
            }}
          />
        )}
      </View>

      {update.isError && <ErrorText>{saveErrorMessage(update.error)}</ErrorText>}
      {savedBanner && !dirty && (
        <View style={styles.savedRow} accessibilityLiveRegion="polite">
          <Check color={c.success} size={16} strokeWidth={2.2} />
          <Text style={[type.footnote, { color: c.success }]}>Profile updated</Text>
        </View>
      )}

      <Button label="Save changes" disabled={!dirty} busy={update.isPending} onPress={save} />

      <SoftPress
        role="button"
        accessibilityLabel="Notifications"
        accessibilityHint="Share a single notification summary with your partner"
        onPress={() => router.push('/notifications')}
        style={({ pressed }) => [styles.tzButton, pressed ? c.depth.inset : c.depth.control]}
      >
        <Bell size={18} color={c.accentStrong} />
        <View style={styles.rowText}>
          <Text style={[type.headline, { color: c.text }]}>Notifications</Text>
          <Text style={[type.footnote, { color: c.muted }]}>Share one update at a time</Text>
        </View>
        <ChevronRight size={18} color={c.muted} />
      </SoftPress>

      <TimezoneModal
        visible={pickerOpen}
        selected={timezone}
        deviceTz={deviceTz}
        onSelect={(tz) => {
          markEdited();
          setTimezone(tz);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </Panel>
  );
}

function CompactStepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const c = useColors();
  return (
    <View style={styles.stepper}>
      <SoftPress
        role="button"
        accessibilityLabel={`Decrease ${label}`}
        accessibilityState={{ disabled: value <= min }}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
        style={[styles.stepBtn, c.depth.control, value <= min && { opacity: 0.4 }]}
      >
        <Minus color={c.text} size={16} />
      </SoftPress>
      <Text accessibilityLiveRegion="polite" style={[type.headline, styles.stepValue, { color: c.text }]}>
        {value}d
      </Text>
      <SoftPress
        role="button"
        accessibilityLabel={`Increase ${label}`}
        accessibilityState={{ disabled: value >= max }}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
        style={[styles.stepBtn, c.depth.control, value >= max && { opacity: 0.4 }]}
      >
        <Plus color={c.text} size={16} />
      </SoftPress>
    </View>
  );
}

function TimezoneModal({
  visible,
  selected,
  deviceTz,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selected: string;
  deviceTz: string | null;
  onSelect: (tz: string) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const all = useMemo(() => getAllTimezones([selected, deviceTz]), [selected, deviceTz]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((tz) => tz.toLowerCase().includes(q));
  }, [all, query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        style={[
          styles.modal,
          { backgroundColor: c.background, paddingTop: insets.top + spacing[3], paddingBottom: insets.bottom },
        ]}
      >
        <View style={styles.modalHeader}>
          <Text role="heading" style={[type.title, { color: c.text }]}>
            Choose timezone
          </Text>
          <Button label="Done" variant="plain" onPress={onClose} />
        </View>
        <TextInput
          accessibilityLabel="Search timezones"
          value={query}
          onChangeText={setQuery}
          placeholder="Search city or region (e.g. Colombo, London)"
          placeholderTextColor={c.muted}
          autoCorrect={false}
          style={[styles.input, type.body, { color: c.text, ...c.depth.inset, borderColor: c.border }]}
        />
        <FlatList
          data={filtered}
          keyExtractor={(item) => item}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.tzList}
          ListEmptyComponent={
            <Text style={[type.callout, { color: c.muted, textAlign: 'center', paddingTop: spacing[6] }]}>
              No matching timezone found.
            </Text>
          }
          renderItem={({ item }) => {
            const active = item === selected;
            return (
              <SoftPress
                role="button"
                accessibilityState={{ selected: active }}
                onPress={() => onSelect(item)}
                style={[styles.tzItem, active && { backgroundColor: c.accentTint }]}
              >
                <Text style={[type.body, { color: c.text, flex: 1 }]}>
                  {item}
                  {item === deviceTz ? ' (this device)' : ''}
                </Text>
                {active && <Check color={c.accentStrong} size={18} strokeWidth={2.2} />}
              </SoftPress>
            );
          }}
        />
      </View>
    </Modal>
  );
}

function PartnerSection({ partner }: { partner: Partner | undefined }) {
  const c = useColors();
  const profile = useProfile().data!;
  const invite = useCreateInvite();
  const disconnect = useDisconnect();
  const error = invite.error ?? disconnect.error;

  if (!partner) return <ErrorText>Can’t load your partner right now.</ErrorText>;

  if (partner.status === 'active') {
    const who = partner.name ?? 'your partner';
    return (
      <>
        <Text style={[type.body, { color: c.text }]}>Connected to {who}</Text>
        <Button
          label="Disconnect"
          variant="plain"
          busy={disconnect.isPending}
          onPress={() =>
            confirm(
              `Disconnect from ${who}?`,
              `${who} will stop seeing anything you share, and notes not yet delivered are cancelled. If you connect again, sharing starts off.`,
              'Disconnect',
              () => disconnect.mutate(),
            )
          }
        />
        {error && <ErrorText>{saveErrorMessage(error)}</ErrorText>}
      </>
    );
  }

  const until =
    partner.status === 'pending' &&
    new Intl.DateTimeFormat('en-GB', {
      weekday: 'short',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: profile.timezone,
    }).format(new Date(partner.expiresAt));

  return (
    <>
      {partner.status === 'pending' ? (
        <>
          <Text style={[type.callout, { color: c.muted }]}>
            Give this code to your partner. It works once, until {until}.
          </Text>
          <Text
            selectable
            accessibilityLabel={`Invite code ${partner.code.split('').join(' ')}`}
            style={[styles.code, { color: c.text, backgroundColor: c.accentTint }]}
          >
            {partner.code}
          </Text>
          <Button
            label="Share code"
            variant="tint"
            onPress={() => Share.share({ message: `My Owluna invite code: ${partner.code}` })}
          />
          <Button label="Make a new code" variant="plain" busy={invite.isPending} onPress={() => invite.mutate()} />
        </>
      ) : (
        <>
          <Text style={[type.callout, { color: c.muted }]}>Invite your partner to see what you choose to share.</Text>
          <Button label="Invite partner" variant="tint" busy={invite.isPending} onPress={() => invite.mutate()} />
        </>
      )}
      {error && <ErrorText>{saveErrorMessage(error)}</ErrorText>}
    </>
  );
}

function AppLockCard() {
  const c = useColors();
  const [on, setOn] = useState<boolean | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    getAppLock().then(setOn);
  }, []);

  const toggle = async (next: boolean) => {
    setMessage(null);
    if (await setAppLock(next)) setOn(next);
    else setMessage('Set up a fingerprint or screen lock on your phone first.');
  };

  return (
    <Panel icon={ShieldCheck} title="Privacy">
      <Row label="App lock" hint="Ask for your fingerprint or phone PIN when Owluna opens">
        <Switch
          accessibilityLabel="App lock"
          value={on ?? false}
          disabled={on === null}
          onValueChange={toggle}
          trackColor={{ false: `${c.muted}66`, true: c.accent }}
          thumbColor={on ? c.accentStrong : undefined}
        />
      </Row>
      {message && <ErrorText>{message}</ErrorText>}
    </Panel>
  );
}

function Row({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={[type.headline, { color: c.text }]}>{label}</Text>
        <Text style={[type.callout, { color: c.muted }]}>{hint}</Text>
      </View>
      {children}
    </View>
  );
}

function ErrorText({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <Text role="alert" style={[type.footnote, { color: c.error }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing[5], gap: spacing[5] },
  field: { gap: spacing[2] },
  input: { minHeight: 48, borderWidth: 1, borderRadius: radius.input, paddingHorizontal: spacing[4] },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  stepBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 42, textAlign: 'center' },
  tzButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 48,
    borderRadius: radius.input,
    paddingHorizontal: spacing[4],
  },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  modal: { flex: 1, paddingHorizontal: spacing[5], gap: spacing[4] },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tzList: { paddingBottom: spacing[8] },
  tzItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 48,
    paddingHorizontal: spacing[4],
    borderRadius: radius.input,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    minHeight: 48,
  },
  rowText: { flex: 1, gap: spacing[1] },
  code: {
    fontFamily: 'NunitoSans_700Bold',
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 3,
    textAlign: 'center',
    paddingVertical: spacing[3],
    borderRadius: radius.input,
    overflow: 'hidden',
  },
});
