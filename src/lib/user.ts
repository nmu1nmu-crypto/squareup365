import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { authClient } from './auth-client';
import { useStore } from './store';
import { supabase } from './supabase';

/** Who is signed in, or null. */
export function useUser(): User | null {
  const [user, setUser] = useState<User | null>(null);
  const replaying = useStore((s) => s.replaying);
  useEffect(() => {
    const client = authClient();
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [replaying]);
  return user;
}

/** The account holder's own names, to take out of anything sent to the AI. */
export async function myNames(): Promise<string[]> {
  const user = (await supabase?.auth.getSession())?.data.session?.user;
  const { full_name, name, given_name, family_name } = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const whole = [full_name, name, given_name, family_name].filter((n): n is string => typeof n === 'string');
  return [...new Set([...whole, ...whole.flatMap((n) => n.split(/\s+/)), user?.email ?? ''])].filter((n) => n.length > 2);
}

export const usesApple = (user: User | null) => !!user?.app_metadata?.providers?.includes('apple');
