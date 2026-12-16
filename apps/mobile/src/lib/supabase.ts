import type { Database } from '@owluna/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in apps/mobile/.env');
}

// Escapes non-ASCII as \uXXXX, which keeps the stored JSON valid, so each char is one byte
// and we need neither TextEncoder nor TextDecoder.
const toBytes = (json: string) =>
  Uint8Array.from(
    json.replace(/[^\x00-\x7f]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`),
    (ch) => ch.charCodeAt(0),
  );

const keyName = (name: string) => `${name}.key`;

// Serialize writes and removals per slot so simultaneous first saves share a key.
const pending = new Map<string, Promise<void>>();
function updateSlot(name: string, write: () => Promise<void>) {
  const previous = pending.get(name) ?? Promise.resolve();
  const next = previous.then(write, write).finally(() => {
    if (pending.get(name) === next) pending.delete(name);
  });
  pending.set(name, next);
  return next;
}

async function slotKey(name: string) {
  const hex = await SecureStore.getItemAsync(keyName(name));
  if (hex) return AESEncryptionKey.import(hex, 'hex');
  const secret = await AESEncryptionKey.generate();
  await SecureStore.setItemAsync(keyName(name), await secret.encoded('hex'));
  return secret;
}

// The session is AES-GCM encrypted in AsyncStorage and only its key goes to the Android
// Keystore, because a session is larger than SecureStore is meant to hold.
export const encryptedStorage = {
  async getItem(name: string, strict = false) {
    const [sealed, hex] = await Promise.all([AsyncStorage.getItem(name), SecureStore.getItemAsync(keyName(name))]);
    if (!sealed) return null;
    if (!hex) {
      if (strict) throw new Error('Device key unavailable');
      return null;
    }
    try {
      const bytes = await aesDecryptAsync(
        AESSealedData.fromCombined(sealed),
        await AESEncryptionKey.import(hex, 'hex'),
      );
      let json = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        json += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      return json;
    } catch (error) {
      if (strict) throw error;
      return null; // key and data no longer match, e.g. after a reinstall: treat as signed out
    }
  },
  setItem(name: string, value: string) {
    return updateSlot(name, async () => {
      const sealed = await aesEncryptAsync(toBytes(value), await slotKey(name));
      await AsyncStorage.setItem(name, (await sealed.combined('base64')) as string);
    });
  },
  removeItem(name: string) {
    return updateSlot(name, async () => {
      await AsyncStorage.removeItem(name);
      await SecureStore.deleteItemAsync(keyName(name));
    });
  },
};

const native = Platform.OS !== 'web';

export const supabase = createClient<Database>(url, key, {
  auth: {
    // The web preview keeps the default localStorage, since SecureStore does not exist there.
    ...(native && { storage: encryptedStorage }),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh tokens only while the app is in front, as Supabase recommends for React Native.
if (native) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
