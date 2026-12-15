import { Alert, Platform } from 'react-native';

/** Asks before a destructive action. */
export function confirm(title: string, message: string, action: string, onConfirm: () => void) {
  // Alert does nothing on the web preview, so fall back to the browser's own dialog there.
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
