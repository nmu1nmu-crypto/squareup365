import type { SupabaseClient } from '@supabase/supabase-js';

/** Google sign-in is offered only on Android. google.android.ts has the real version. */
export const googleAvailable = false;
export async function signInWithGoogle(_client: SupabaseClient): Promise<boolean> {
  return false;
}
