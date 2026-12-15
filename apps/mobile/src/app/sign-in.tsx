import { APP_NAME, colors, radius, spacing } from '@owluna/shared';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';

import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export default function SignIn() {
  const c = colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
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

  const input = [styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border }];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: c.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: c.text }]}>{APP_NAME}</Text>
        <Text style={[styles.tagline, { color: c.muted }]}>Loved in every phase.</Text>
      </View>

      <View style={styles.form}>
        <View style={styles.field}>
          <Text nativeID="email-label" style={[styles.label, { color: c.text }]}>
            Email
          </Text>
          <TextInput
            accessibilityLabelledBy="email-label"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            inputMode="email"
            textContentType="emailAddress"
            returnKeyType="next"
            style={input}
          />
        </View>

        <View style={styles.field}>
          <Text nativeID="password-label" style={[styles.label, { color: c.text }]}>
            Password
          </Text>
          <TextInput
            accessibilityLabelledBy="password-label"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
            style={input}
          />
        </View>

        {message && (
          <Text accessibilityLiveRegion="polite" role="alert" style={[styles.message, { color: c.error }]}>
            {message}
          </Text>
        )}

        <Pressable
          role="button"
          accessibilityState={{ disabled: !canSubmit, busy }}
          disabled={!canSubmit}
          onPress={submit}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: c.primary, opacity: canSubmit ? 1 : 0.5 },
            pressed && styles.pressed,
          ]}>
          {busy ? (
            <ActivityIndicator color={c.onPrimary} />
          ) : (
            <Text style={[styles.buttonText, { color: c.onPrimary }]}>Sign in</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: spacing[5], gap: spacing[10] },
  header: { alignItems: 'center', gap: spacing[2] },
  title: { fontFamily: 'Lora_600SemiBold', fontSize: 34, lineHeight: 40 },
  tagline: { fontFamily: 'NunitoSans_400Regular', fontSize: 15, lineHeight: 22 },
  form: { gap: spacing[4], width: '100%', maxWidth: 420, alignSelf: 'center' },
  field: { gap: spacing[2] },
  label: { fontFamily: 'NunitoSans_600SemiBold', fontSize: 13, lineHeight: 18 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.input,
    paddingHorizontal: spacing[4],
    fontFamily: 'NunitoSans_400Regular',
    fontSize: 16,
  },
  message: { fontFamily: 'NunitoSans_600SemiBold', fontSize: 13, lineHeight: 18 },
  button: {
    minHeight: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing[2],
  },
  pressed: { transform: [{ scale: 0.97 }] },
  buttonText: { fontFamily: 'NunitoSans_700Bold', fontSize: 17, lineHeight: 24 },
});
