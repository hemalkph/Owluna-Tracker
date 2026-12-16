import { SoftPress } from '@/components/motion';
import { APP_NAME, radius, spacing } from '@owluna/shared';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { Eye, EyeOff, MoonStar } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/button';
import { CycleTrack } from '@/components/cycle-dial';
import { googleAvailable, signInWithGoogle } from '@/lib/google';
import { type, useColors } from '@/lib/theme';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export default function SignIn() {
  const c = useColors();
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);
  const [visible, setVisible] = useState(false);
  const VisibilityIcon = visible ? EyeOff : Eye;
  const { notice, clearNotice } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const message = error ?? notice;
  const canSubmit = email.trim() !== '' && password !== '' && !busy;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    clearNotice();
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    // On success the root layout moves on by itself, so only failures need handling here.
    if (authError) {
      setError(
        authError.code === 'invalid_credentials'
          ? 'That email and password don’t match.'
          : isAuthRetryableFetchError(authError)
            ? 'Can’t reach Owluna right now. Check your connection and try again.'
            : 'Couldn’t sign you in. Please try again.',
      );
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    clearNotice();
    const failure = await signInWithGoogle();
    setError(failure);
    setBusy(false);
  };

  const input = [styles.input, type.body, { color: c.text }];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: c.background }}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.screen}>
        <View style={styles.header}>
          <CycleTrack size={112} period={0.2} progress={0.8}>
            <MoonStar color={c.accentStrong} size={44} strokeWidth={1.6} />
          </CycleTrack>
          <Text role="heading" style={[type.display, { color: c.text, marginTop: 10 }]}>
            {APP_NAME}
          </Text>
          <Text style={[type.callout, { color: c.muted }]}>Loved in every phase.</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={[type.callout, { color: c.text }]}>Email</Text>
            {/* Android draws no shadow on a TextInput itself, so the inset sits on a wrapper. */}
            <View style={[styles.password, c.depth.inset]}>
              <TextInput
                accessibilityLabel="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                inputMode="email"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordField.current?.focus()}
                style={[input, { flex: 1 }]}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[type.callout, { color: c.text }]}>Password</Text>
            <View style={[styles.password, c.depth.inset]}>
              <TextInput
                ref={passwordField}
                accessibilityLabel="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!visible}
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                style={[input, { flex: 1 }]}
              />
              <SoftPress
                role="button"
                accessibilityLabel={visible ? 'Hide password' : 'Show password'}
                onPress={() => setVisible(!visible)}
                style={styles.eye}
              >
                <VisibilityIcon size={20} color={c.muted} />
              </SoftPress>
            </View>
          </View>
          {message && (
            <Text accessibilityLiveRegion="polite" role="alert" style={[type.footnote, { color: c.error }]}>
              {message}
            </Text>
          )}
          <Button label="Sign in" disabled={!canSubmit} busy={busy} onPress={submit} />
          {googleAvailable && (
            <>
              <View style={styles.divider}>
                <View style={[styles.rule, { backgroundColor: c.border }]} />
                <Text style={[type.footnote, { color: c.muted }]}>or</Text>
                <View style={[styles.rule, { backgroundColor: c.border }]} />
              </View>
              <Button
                label="Continue with Google"
                variant="tint"
                disabled={busy}
                onPress={google}
                icon={<GoogleMark />}
              />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Google's own four-colour G, which its branding rules ask for on this button.
function GoogleMark() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  screen: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing[6],
    paddingVertical: 64,
    gap: spacing[10],
  },
  header: { alignItems: 'center', gap: spacing[1] },
  form: { gap: spacing[5], width: '100%', maxWidth: 400, alignSelf: 'center' },
  field: { gap: spacing[2] },
  input: { minHeight: 54, borderRadius: radius.input, paddingHorizontal: spacing[4] },
  password: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.input },
  eye: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
