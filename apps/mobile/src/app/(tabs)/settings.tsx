import { Heading, Panel } from '@/components/surface';
import { ThemePicker } from '@/components/theme-picker';
import { HeartHandshake, ShieldCheck, SlidersHorizontal, Users, Palette } from 'lucide-react-native';
import { radius, spacing } from "@owluna/shared";
import { useEffect, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { getAppLock, setAppLock } from "@/lib/app-lock";
import { confirm } from "@/lib/confirm";
import {
  saveErrorMessage,
  useCreateInvite,
  useDisconnect,
  usePartner,
  useSetSharing,
  useSharing,
  type Partner,
  type Sharing,
} from "@/lib/queries";
import { useProfile, useSession } from "@/lib/session";
import { type, useColors } from "@/lib/theme";

const SWITCHES: [keyof Sharing, string, string][] = [
  ["share_cycle", "Cycle", "your period dates and estimates"],
  ["share_pain", "Pain", "your pain level"],
  ["share_symptoms", "Symptoms", "your symptoms"],
];

export default function Settings() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { signOut } = useSession();
  const partner = usePartner();
  const sharing = useSharing();
  const setSharing = useSetSharing();
  const connected = partner.data?.status === "active";
  const name =
    (partner.data?.status === "active" && partner.data.name) || "your partner";

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[
        styles.screen,
        { paddingTop: insets.top + spacing[4] },
      ]}
    >
      <Heading title="Settings" icon={SlidersHorizontal} />
      <Panel title="Appearance" icon={Palette}>
        <ThemePicker />
      </Panel>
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
                {...(Platform.OS === "web" && { activeThumbColor: c.accentStrong })}
                thumbColor={sharing.data?.[key] ? c.accentStrong : undefined}
              />
            </Row>
          ))}
          <Text style={[type.callout, { color: c.text }]}>
            Your notes are never shared.
          </Text>
          {setSharing.isError && (
            <ErrorText>{saveErrorMessage(setSharing.error)}</ErrorText>
          )}
          {sharing.isError && !sharing.data && (
            <ErrorText>Can’t load your sharing settings right now.</ErrorText>
          )}
        </Panel>
      )}

      <Panel icon={HeartHandshake} title="Partner">
        {partner.isPending ? (
          <ActivityIndicator color={c.accentStrong} />
        ) : (
          <PartnerSection partner={partner.data} />
        )}
      </Panel>

      {Platform.OS !== "web" && <AppLockCard />}

      <Button label="Sign out" variant="plain" onPress={() => signOut()} />
    </ScrollView>
  );
}

function PartnerSection({ partner }: { partner: Partner | undefined }) {
  const c = useColors();
  const profile = useProfile().data!;
  const invite = useCreateInvite();
  const disconnect = useDisconnect();
  const error = invite.error ?? disconnect.error;

  if (!partner)
    return <ErrorText>Can’t load your partner right now.</ErrorText>;

  if (partner.status === "active") {
    const who = partner.name ?? "your partner";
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
              "Disconnect",
              () => disconnect.mutate(),
            )
          }
        />
        {error && <ErrorText>{saveErrorMessage(error)}</ErrorText>}
      </>
    );
  }

  const until =
    partner.status === "pending" &&
    new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: profile.timezone,
    }).format(new Date(partner.expiresAt));

  return (
    <>
      {partner.status === "pending" ? (
        <>
          <Text style={[type.callout, { color: c.muted }]}>
            Give this code to your partner. It works once, until {until}.
          </Text>
          <Text
            selectable
            accessibilityLabel={`Invite code ${partner.code.split("").join(" ")}`}
            style={[
              styles.code,
              { color: c.text, backgroundColor: c.accentTint },
            ]}
          >
            {partner.code}
          </Text>
          <Button
            label="Share code"
            variant="tint"
            onPress={() =>
              Share.share({ message: `My Owluna invite code: ${partner.code}` })
            }
          />
          <Button
            label="Make a new code"
            variant="plain"
            busy={invite.isPending}
            onPress={() => invite.mutate()}
          />
        </>
      ) : (
        <>
          <Text style={[type.callout, { color: c.muted }]}>
            Invite your partner to see what you choose to share.
          </Text>
          <Button
            label="Invite partner"
            variant="tint"
            busy={invite.isPending}
            onPress={() => invite.mutate()}
          />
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
    else setMessage("Set up a fingerprint or screen lock on your phone first.");
  };

  return (
    <Panel icon={ShieldCheck} title="Privacy">
      <Row
        label="App lock"
        hint="Ask for your fingerprint or phone PIN when Owluna opens"
      >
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

function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: ReactNode;
}) {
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[4],
    minHeight: 48,
  },
  rowText: { flex: 1, gap: spacing[1] },
  code: {
    fontFamily: "NunitoSans_700Bold",
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 3,
    textAlign: "center",
    paddingVertical: spacing[3],
    borderRadius: radius.input,
    overflow: "hidden",
  },
});
