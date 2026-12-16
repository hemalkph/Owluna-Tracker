import { SoftPress } from '@/components/motion';
import { APP_NAME, radius, spacing } from '@owluna/shared';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { Eye, EyeOff, MoonStar } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { CycleTrack } from '@/components/cycle-dial';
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
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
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
