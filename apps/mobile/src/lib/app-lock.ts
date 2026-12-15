import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

const PREF_KEY = 'owluna.app-lock';
const supported = Platform.OS !== 'web';

export async function getAppLock() {
  return supported && (await SecureStore.getItemAsync(PREF_KEY)) === 'on';
}

/** Settings (Task 6) calls this. Returns false when the phone has no fingerprint, face or PIN set up. */
export async function setAppLock(on: boolean) {
  if (!supported) return false;
  if (on && (await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return false;
  if (on) await SecureStore.setItemAsync(PREF_KEY, 'on');
  else await SecureStore.deleteItemAsync(PREF_KEY);
  return true;
}

async function prompt() {
  // Without any screen lock on the phone there is nothing to ask for, so never lock her out.
  if ((await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return true;
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Unlock Owluna',
    disableDeviceFallback: false, // her phone PIN works too
  });
  return result.success;
}

/**
 * Locks on cold start and whenever the app comes back from the background, if she turned
 * the lock on. `ready` is false until the setting has been read.
 */
export function useAppLock(signedIn: boolean) {
  const [checked, setChecked] = useState(false);
  const [locked, setLockedState] = useState(false);
  const lockedRef = useRef(false);
  const busy = useRef(false);

  const setLocked = (value: boolean) => {
    lockedRef.current = value;
    setLockedState(value);
  };

  const unlock = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (await prompt()) setLocked(false);
    } finally {
      busy.current = false;
    }
  };

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    getAppLock().then((on) => {
      if (cancelled) return;
      setLocked(on);
      setChecked(true);
      if (on) unlock();
    });

    // Only 'background' counts: the fingerprint prompt itself makes the app 'inactive' on iOS.
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'background' && (await getAppLock())) setLocked(true);
      if (state === 'active' && lockedRef.current) unlock();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- unlock only reads refs and setters
  }, [signedIn]);

  // Not ready while signed in but the setting is unread, so her screens never flash before the lock.
  return { ready: !signedIn || checked, locked: signedIn && locked, unlock };
}
