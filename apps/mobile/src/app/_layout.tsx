import { JournalProvider } from '@/lib/journal';
import { ThemeFade } from '@/components/motion';
import { PersonalProvider } from '@/lib/personal';
import { Preferences, ThemeContext } from '@/lib/preferences';
import { NunitoSans_400Regular } from '@expo-google-fonts/nunito-sans/400Regular';
import { NunitoSans_600SemiBold } from '@expo-google-fonts/nunito-sans/600SemiBold';
import { NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans/700Bold';
import { NunitoSans_800ExtraBold } from '@expo-google-fonts/nunito-sans/800ExtraBold';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useContext, useEffect, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { CenteredMessage } from '@/components/centered-message';
import { useAppLock } from '@/lib/app-lock';
import { useOfflineSync } from '@/lib/offline-queue';
import { registerForPush, useOpenNotesOnTap } from '@/lib/push';
import { SessionProvider, useProfile, useSession } from '@/lib/session';
import { encryptedStorage } from '@/lib/supabase';
import { useColors } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

const WEEK = 7 * 24 * 60 * 60 * 1000;

const queryClient = new QueryClient({
  defaultOptions: {
    // Cached data must outlive the persisted copy, or offline starts would come up empty.
    queries: { gcTime: WEEK },
    // Saves run straight away and fail offline, so the form can tell her and keep its values.
    mutations: { networkMode: 'always' },
  },
});

// Her cached logs are encrypted like her session. The web preview keeps no cache.
const persister =
  Platform.OS === 'web' ? null : createAsyncStoragePersister({ storage: encryptedStorage, key: 'owluna.query-cache' });

function QueryProvider({ children }: { children: ReactNode }) {
  if (!persister) return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: WEEK }}>
      {children}
    </PersistQueryClientProvider>
  );
}

export default function RootLayout() {
  return (
    <Preferences>
      <QueryProvider>
        <SessionProvider>
          <PersonalGate />
        </SessionProvider>
      </QueryProvider>
    </Preferences>
  );
}

function PersonalGate() {
  const id = useSession().session?.user.id;
  return (
    <PersonalProvider key={id ?? 'guest'} user={id}>
      <JournalProvider user={id}>
        <Gate />
      </JournalProvider>
    </PersonalProvider>
  );
}

function Gate() {
  const [fontsLoaded, fontError] = useFonts({
    NunitoSans_400Regular,
    NunitoSans_600SemiBold,
    NunitoSans_700Bold,
    NunitoSans_800ExtraBold,
  });
  const { session, loading, signOut } = useSession();
  const profile = useProfile();
  const lock = useAppLock(!!session);
  const { reduced } = useContext(ThemeContext);
  const c = useColors();

  const signedIn = !!session;
  const isWellness = profile.data?.role === 'wellness';
  // Partner accounts and accounts without a profile don't belong in this app.
  const wrongAccount = signedIn && profile.isSuccess && !isWellness;
  const onboarded = !!profile.data?.onboarded_at;
  // Ask about notifications only once she has finished onboarding, never at first launch.
  const pushReady = signedIn && isWellness && onboarded && !lock.locked;

  useEffect(() => {
    if (pushReady) registerForPush().catch((e) => console.warn('Push registration failed', e));
  }, [pushReady]);
  useOpenNotesOnTap(pushReady);
  useOfflineSync(queryClient, signedIn && isWellness && onboarded);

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

  // With a cached profile she can keep using the app offline; only a first load needs the network.
  if (signedIn && profile.isError && !profile.data) {
    return (
      <CenteredMessage
        message="Can’t reach Owluna right now. Check your connection and try again."
        action="Try again"
        onAction={() => profile.refetch()}
      />
    );
  }

  return (
    <>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          animation: reduced ? 'none' : 'default',
          headerShown: false,
          headerStyle: { backgroundColor: c.background },
          headerTintColor: c.text,
          headerTitleStyle: { fontFamily: 'NunitoSans_700Bold' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.background },
        }}
      >
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="log/[date]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="journal" options={{ headerShown: true, title: 'Pain journal' }} />
          <Stack.Screen name="notifications" options={{ headerShown: true, title: 'Notifications' }} />
          <Stack.Screen name="periods" options={{ headerShown: true, title: 'Periods' }} />
          <Stack.Screen name="care" options={{ presentation: 'modal' }} />
          <Stack.Screen name="note/[id]" options={{ headerShown: true, title: 'Note' }} />
        </Stack.Protected>
      </Stack>
      <ThemeFade background={c.background} />
      {lock.locked && <CenteredMessage message="Owluna is locked." action="Unlock" onAction={lock.unlock} />}
    </>
  );
}
