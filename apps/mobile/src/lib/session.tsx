import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { setReminder, cancelFollowUp } from './push';
import { forgetGoogleAccount } from './google';
import { clearOfflineQueue } from './offline-queue';
import { supabase } from './supabase';

type SessionState = {
  session: Session | null;
  loading: boolean;
  /** Why she was signed out, shown on the sign-in screen. */
  notice: string | null;
  signOut: (notice?: string) => Promise<void>;
  clearNotice: () => void;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    // Fires INITIAL_SESSION first, so this also covers the session restored from storage.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') {
        queryClient.clear(); // never leave her data cached for the next account
        cancelFollowUp().catch(() => {});
        setReminder(null).catch(() => {});
        clearOfflineQueue().catch(() => {});
      }
      setSession(next);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const signOut = async (message?: string) => {
    setNotice(message ?? null);
    // Local scope: signing out here must not sign the same account out on other devices.
    await supabase.auth.signOut({ scope: 'local' });
    await forgetGoogleAccount();
  };

  return (
    <SessionContext.Provider value={{ session, loading, notice, signOut, clearNotice: () => setNotice(null) }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}

/** Her own profile row, or null when the account has none. */
export function useProfile(enabled = true) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['profile', userId],
    enabled: enabled && !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}
