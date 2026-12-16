import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { ThemeContext } from './preferences';
import { encryptedStorage } from './supabase';

export const activities = [
  'A quiet minute',
  'Warm drink',
  'Rest my eyes',
  'Favorite song',
  'Cozy blanket',
  'Take a stretch',
  'Warm shower',
  'Heating pad',
  'Quiet company',
];
type Personal = {
  insights: boolean;
  comfortAt: number;
  companion: boolean;
  vibration: boolean;
  motion: boolean;
  tap: boolean;
  showNote: boolean;
  favorites: string[];
  comforts: string[];
  nickname: number | null;
};
const initial: Personal = {
  insights: true,
  comfortAt: 7,
  companion: true,
  vibration: true,
  motion: true,
  tap: false,
  showNote: true,
  favorites: [],
  comforts: activities.slice(0, 3),
  nickname: null,
};
const storage = Platform.OS === 'web' ? AsyncStorage : encryptedStorage;
const PersonalContext = createContext<{
  prefs: Personal;
  change: (patch: Partial<Personal>) => void;
  comfort: boolean;
  setComfort: (value: boolean) => void;
  failed: boolean;
  feedback: () => void;
} | null>(null);

export function PersonalProvider({ user, children }: { user?: string; children: ReactNode }) {
  const theme = useContext(ThemeContext);
  const [prefs, set] = useState<Personal | null>(null);
  const [failed, fail] = useState(false);
  const [comfort, setComfort] = useState(false);
  const key = 'owluna.personal.' + user;
  useEffect(() => {
    if (!user) return;
    let live = true;
    storage
      .getItem(key)
      .then((raw) => {
        if (live) set({ ...initial, ...(raw ? JSON.parse(raw) : {}) });
      })
      .catch(() => {
        if (live) {
          set(initial);
          fail(true);
        }
      });
    return () => {
      live = false;
    };
  }, [key, user]);
  if (user && !prefs) return null;
  const current = prefs ?? initial;
  function change(patch: Partial<Personal>) {
    if (!user) return;
    const next = { ...current, ...patch };
    set(next);
    fail(false);
    storage.setItem(key, JSON.stringify(next)).catch(() => fail(true));
  }
  const feedback = () => {
    if (current.vibration && !comfort && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };
  return (
    <PersonalContext.Provider value={{ prefs: current, change, comfort, setComfort, feedback, failed }}>
      <ThemeContext.Provider value={{ ...theme, reduced: theme.reduced || comfort || !current.motion, comfort }}>
        {children}
      </ThemeContext.Provider>
    </PersonalContext.Provider>
  );
}

export function usePersonal() {
  const value = useContext(PersonalContext);
  if (!value) throw new Error('Missing PersonalProvider');
  return value;
}

export function toggle(items: string[], value: string) {
  return items.includes(value) ? items.filter((item) => item !== value) : [value, ...items];
}
