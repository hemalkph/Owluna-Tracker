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

/** Asks a non-destructive yes/no question (e.g. "Mark as period start?"). */
export function ask(
  title: string,
  message: string,
  confirmLabel: string,
  cancelLabel: string,
  onConfirm: () => void,
  onCancel?: () => void,
) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    else onCancel?.();
    return;
  }
  Alert.alert(
    title,
    message,
    [
      { text: cancelLabel, style: 'cancel', onPress: onCancel },
      { text: confirmLabel, onPress: onConfirm },
    ],
    { cancelable: true, onDismiss: onCancel },
  );
}
