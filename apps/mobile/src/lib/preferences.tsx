import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';

type Mode = 'system' | 'light' | 'dark';
const key = 'owluna.appearance';
export const ThemeContext = createContext<{
  mode: Mode;
  choose: (mode: Mode) => void;
  reduced: boolean;
  comfort?: boolean;
  failed: boolean;
}>({ mode: 'system', choose: () => {}, reduced: true, failed: false });

export function Preferences({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [failed, setFailed] = useState(false);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((saved) => setMode(saved === 'light' || saved === 'dark' ? saved : 'system'))
      .catch(() => setMode('system'));
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduced)
      .catch(() => setReduced(true));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  const choose = (next: Mode) => {
    setMode(next);
    setFailed(false);
    AsyncStorage.setItem(key, next).catch(() => setFailed(true));
  };
  if (!mode) return null;
  return <ThemeContext.Provider value={{ mode, choose, reduced, failed }}>{children}</ThemeContext.Provider>;
}
