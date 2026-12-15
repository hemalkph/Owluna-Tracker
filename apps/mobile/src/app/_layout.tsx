import { Lora_600SemiBold } from '@expo-google-fonts/lora/600SemiBold';
import { Lora_600SemiBold_Italic } from '@expo-google-fonts/lora/600SemiBold_Italic';
import { NunitoSans_400Regular } from '@expo-google-fonts/nunito-sans/400Regular';
import { NunitoSans_600SemiBold } from '@expo-google-fonts/nunito-sans/600SemiBold';
import { NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans/700Bold';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { CenteredMessage } from '@/components/centered-message';
import { useAppLock } from '@/lib/app-lock';
import { SessionProvider, useProfile, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <StatusBar style="auto" />
        <Gate />
      </SessionProvider>
    </QueryClientProvider>
  );
}

function Gate() {
  const [fontsLoaded, fontError] = useFonts({
    Lora_600SemiBold,
    Lora_600SemiBold_Italic,
    NunitoSans_400Regular,
    NunitoSans_600SemiBold,
    NunitoSans_700Bold,
  });
  const { session, loading, signOut } = useSession();
  const profile = useProfile();
  const lock = useAppLock(!!session);

  const signedIn = !!session;
  const isWellness = profile.data?.role === 'wellness';
  // Partner accounts and accounts without a profile don't belong in this app.
  const wrongAccount = signedIn && profile.isSuccess && !isWellness;

  useEffect(() => {
    if (!wrongAccount) return;
    signOut(profile.data ? 'This account is for the Owluna dashboard.' : 'This account isn’t set up for Owluna yet.');
  }, [wrongAccount, profile.data, signOut]);

  // On a font error we still continue with system fonts rather than staying on the splash.
  const ready =
    (fontsLoaded || !!fontError) && !loading && lock.ready && (!signedIn || profile.isSuccess || profile.isError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready || wrongAccount) return null;

  if (signedIn && profile.isError) {
    return (
      <CenteredMessage
        message="Can’t reach Owluna right now. Check your connection and try again."
        action="Try again"
        onAction={() => profile.refetch()}
      />
    );
  }

  const onboarded = !!profile.data?.onboarded_at;

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarded}>
          <Stack.Screen name="index" />
        </Stack.Protected>
      </Stack>
      {lock.locked && <CenteredMessage message="Owluna is locked." action="Unlock" onAction={lock.unlock} />}
    </>
  );
}
