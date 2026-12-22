import { AppleAuthenticationScope, signInAsync } from 'expo-apple-authentication';
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';
import { supabase } from './supabase';

/** Shows Apple's sign-in sheet, then signs in to our server with Apple's proof. False means the person cancelled. */
export async function signInWithApple(): Promise<boolean> {
  if (!supabase) return false;
  // Apple signs the hash and the server checks it against the original, so a stolen proof can't be used again.
  const nonce = randomUUID();
  const hashed = await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce);
  let token: string | null;
  try {
    token = (await signInAsync({ requestedScopes: [AppleAuthenticationScope.EMAIL], nonce: hashed })).identityToken;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return false;
    throw new Error('Apple sign-in didn’t work. Check you’re signed in to iCloud on this device, or use an email code.');
  }
  if (!token) throw new Error('Apple sign-in didn’t finish. Try again.');
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token, nonce });
  if (error) {
    // The server's own wording is for developers. It stays in the server log.
    throw new Error(error.name === 'AuthRetryableFetchError' ? 'Couldn’t reach the server. Check your connection and try again.' : 'Apple sign-in isn’t working right now. Try again later, or use an email code in Settings.');
  }
  return true;
}
