import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

// Show alerts even while the app is open; keep care-response updates quiet.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const quiet = notification.request.content.data?.quiet === true;
    return {
      shouldPlaySound: !quiet,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    };
  },
});

/**
 * Asks for notification permission the first time, then saves this phone's Expo push token.
 * Safe to call on every launch: the system only asks once and saving the same token is a no-op.
 */
export async function registerForPush() {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  // No token can exist until the app is linked to an EAS project.
  if (!projectId) return;

  // Channels must exist before asking, or Android 13+ never shows the prompt.
  // Their ids match channelId in the notify Edge Function.
  await Notifications.setNotificationChannelAsync('notes', {
    name: 'Notes',
    importance: AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync('care', {
    name: 'Care updates',
    importance: AndroidImportance.DEFAULT,
    sound: null,
    enableVibrate: false,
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

/** Tapping a push notification opens the matching screen (Notes by default, or Care updates). */
export function useOpenNotesOnTap(enabled: boolean) {
  const response = Notifications.useLastNotificationResponse();
  const client = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const sub = Notifications.addNotificationReceivedListener((notification) => {
      const screen = notification.request.content.data?.screen;
      if (screen !== 'home') {
        void client.invalidateQueries({ queryKey: [screen === 'care' ? 'care_requests' : 'notes'] });
      }
    });
    return () => sub.remove();
  }, [enabled, client]);
  useEffect(() => {
    if (!enabled || response?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const screen = response.notification.request.content.data?.screen;
    if (screen !== 'home') {
      void client.invalidateQueries({ queryKey: [screen === 'care' ? 'care_requests' : 'notes'] });
    }
    router.navigate(screen === 'home' ? '/' : screen === 'care' ? '/care' : '/notes');
    Notifications.clearLastNotificationResponse();
  }, [enabled, response, client]);
}

const reminderId = 'owluna-daily-check-in';

export async function reminderHour(): Promise<number | null> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const hour = scheduled.find((n) => n.identifier === reminderId)?.content.data?.hour;
  return typeof hour === 'number' ? hour : null;
}

export async function setReminder(hour: number | null) {
  if (hour === null) {
    await Notifications.cancelScheduledNotificationAsync(reminderId);
    return;
  }
  await Notifications.setNotificationChannelAsync('daily', {
    name: 'Gentle reminders',
    importance: AndroidImportance.LOW,
    sound: null,
    enableVibrate: false,
  });
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Permission denied');
  await Notifications.scheduleNotificationAsync({
    identifier: reminderId,
    content: {
      title: 'Owluna',
      body: 'A moment for yourself, whenever you’re ready.',
      sound: false,
      data: { screen: 'home', quiet: true, hour },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: 'daily' },
  });
}
