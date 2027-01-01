import type { SupabaseClient } from '@supabase/supabase-js';

/** Sign in with Apple is offered only on iOS. apple.ios.ts has the real version. False means the person cancelled. */
export async function signInWithApple(_client: SupabaseClient): Promise<boolean> {
  return false;
}

/** Only iOS can ask Apple for this. */
export async function appleCode(): Promise<string | null> {
  return null;
}
