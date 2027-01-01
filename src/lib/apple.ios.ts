import type { SupabaseClient } from '@supabase/supabase-js';
import { AppleAuthenticationScope, signInAsync } from 'expo-apple-authentication';
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';

/** Shows Apple's sign-in sheet, then signs in to our server with Apple's proof. False means the person cancelled. */
export async function signInWithApple(client: SupabaseClient): Promise<boolean> {
  // Apple signs the hash and the server checks it against the original, so a stolen proof can't be used again.
  const nonce = randomUUID();
  const hashed = await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce);
  let token: string | null;
  try {
    token = (await signInAsync({ requestedScopes: [AppleAuthenticationScope.EMAIL], nonce: hashed })).identityToken;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return false;
    throw new Error('Apple sign-in didn’t work. Check you’re signed in to iCloud on this device, or use your email.');
  }
  if (!token) throw new Error('Apple sign-in didn’t finish. Try again.');
  const { error } = await client.auth.signInWithIdToken({ provider: 'apple', token, nonce });
  if (error) {
    // The server's own wording is for developers. It stays in the server log.
    throw new Error(error.name === 'AuthRetryableFetchError' ? 'Couldn’t reach the server. Check your connection and try again.' : 'Apple sign-in isn’t working right now. Try again later, or use your email.');
  }
  return true;
}

/**
 * Shows Apple's sheet once more before an account is deleted. The one-time code lets our server end the link with the
 * person's Apple Account. Null when Apple can't give one, because that must never stop someone deleting their account.
 */
export async function appleCode(): Promise<string | null> {
  try {
    return (await signInAsync()).authorizationCode;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') throw new Error('Your account wasn’t deleted, because Apple’s sheet was closed.');
    return null;
  }
}
