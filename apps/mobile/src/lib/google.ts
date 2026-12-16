import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';

import { supabase } from './supabase';

// The Web client ID from Google Cloud: Google signs the ID token for it, and Supabase checks that.
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

/** False until the Google client ID is set, so the button stays hidden. */
export const googleAvailable = !!webClientId;

if (webClientId) GoogleSignin.configure({ webClientId });

/** Shows Android's account picker and signs in with the chosen account. Returns an error to show, or null. */
export async function signInWithGoogle(): Promise<string | null> {
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return null; // she closed the picker
    const token = response.data.idToken;
    if (!token) return 'Google didn’t confirm the account. Please try again.';

    const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token });
    if (!error) return null; // the root layout moves on by itself
    await forgetGoogleAccount(); // so the picker asks again instead of reusing this account
    // Sign-ups are off, so a Google account without an Owluna account lands here.
    if (error.code === 'signup_disabled') return 'This Google account isn’t set up for Owluna.';
    if (isAuthRetryableFetchError(error)) return 'Can’t reach Owluna right now. Check your connection and try again.';
    return 'Couldn’t sign you in with Google. Please try again.';
  } catch (e) {
    if (isErrorWithCode(e) && e.code === statusCodes.IN_PROGRESS) return null;
    if (isErrorWithCode(e) && e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE)
      return 'Google sign in needs Google Play services on this phone.';
    return 'Couldn’t sign you in with Google. Please try again.';
  }
}

/** Clears the remembered Google account, so the next sign in shows the picker again. */
export async function forgetGoogleAccount() {
  if (!googleAvailable) return;
  await GoogleSignin.signOut().catch(() => {});
}
