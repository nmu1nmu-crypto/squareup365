import { GoogleSignin } from '@react-native-google-signin/google-signin';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';

/** The Web client in Google Cloud. Our server checks Google's proof was made for it. README has the setup. */
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
export const googleAvailable = !!supabase && !!webClientId;

/** Shows Google's account list, then signs in to our server with Google's proof. False means the person cancelled. */
export async function signInWithGoogle(client: SupabaseClient): Promise<boolean> {
  if (!webClientId) return false;
  let token: string | null;
  try {
    GoogleSignin.configure({ webClientId });
    await GoogleSignin.hasPlayServices();
    // Google remembers the last account and would skip the list, so nobody could change account.
    await GoogleSignin.signOut();
    const answer = await GoogleSignin.signIn();
    if (answer.type !== 'success') return false;
    token = answer.data.idToken;
  } catch {
    throw new Error('Google sign-in didn’t work on this device. Try again, or use your email.');
  }
  if (!token) throw new Error('Google sign-in didn’t finish. Try again.');
  const { error } = await client.auth.signInWithIdToken({ provider: 'google', token });
  if (error) {
    // The server's own wording is for developers. It stays in the server log.
    throw new Error(error.name === 'AuthRetryableFetchError' ? 'Couldn’t reach the server. Check your connection and try again.' : 'Google sign-in isn’t working right now. Try again later, or use your email.');
  }
  return true;
}
