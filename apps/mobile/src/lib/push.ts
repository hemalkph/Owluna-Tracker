import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

// Show the note alert even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Asks for notification permission the first time, then saves this phone's Expo push token.
 * Safe to call on every launch: the system only asks once and saving the same token is a no-op.
 */
export async function registerForPush() {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  // No token can exist until the app is linked to an EAS project.
  if (!projectId) return;

  // The channel must exist before asking, or Android 13+ never shows the prompt.
  // Its id matches channelId in the notify Edge Function.
  await Notifications.setNotificationChannelAsync('notes', {
    name: 'Notes',
    importance: AndroidImportance.HIGH,
  });

  let { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && canAskAgain) ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return;

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase
    .from('device_tokens')
    .upsert({ expo_push_token: token }, { onConflict: 'user_id,expo_push_token', ignoreDuplicates: true });
  if (error) throw error;
}

/** Tapping a note alert opens her notes. */
export function useOpenNotesOnTap(enabled: boolean) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (enabled && response?.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
      router.navigate('/notes');
    }
  }, [enabled, response]);
}
