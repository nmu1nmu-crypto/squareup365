import type { AuthError } from '@supabase/supabase-js';
import { signInWithApple } from './apple';
import { connectHealth } from './health';
import { healthAnswered, pullMeasures } from './health-sync';
import { useStore } from './store';
import { supabase } from './supabase';
import { ownedBy, sync, WrongAccountError } from './sync';

/** Whether people must sign in to use the app. Set it to false to show "Not now" on the welcome screen. */
const SIGN_IN_REQUIRED = true;

/** Never required in a build with no server, such as the browser preview, because nobody could get in. */
export const signInRequired = SIGN_IN_REQUIRED && supabase !== null;

export const needsWelcome = (s: { welcomed: boolean; signedIn: boolean }, required = signInRequired): boolean => !s.welcomed || (required && !s.signedIn);

/** The server's own wording is for developers, so people get ours. */
function explain(error: AuthError, otherwise: string): Error {
  if (error.name === 'AuthRetryableFetchError') return new Error('Couldn’t reach the server. Check your connection and try again.');
  if (error.status === 429) return new Error('Too many tries. Wait a minute, then try again.');
  return new Error(otherwise);
}

/** Checks the new session belongs with the data on this device, then remembers it. */
async function accept(): Promise<void> {
  const { data } = await supabase!.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Sign-in didn’t finish. Try again.');
  if (!ownedBy(useStore.getState(), id)) {
    await supabase!.auth.signOut({ scope: 'local' });
    useStore.setState({ signedIn: false });
    throw new WrongAccountError();
  }
  useStore.setState({ signedIn: true, accountId: id });
  void sync().catch(() => undefined);
}

/** False means the person closed Apple's sheet. */
export async function appleSignIn(): Promise<boolean> {
  if (!(await signInWithApple())) return false;
  await accept();
  return true;
}

export async function sendCode(email: string): Promise<void> {
  const { error } = await supabase!.auth.signInWithOtp({ email: email.trim() });
  if (error) throw explain(error, 'Couldn’t send a code to that address. Check it and try again.');
}

export async function codeSignIn(email: string, code: string): Promise<void> {
  const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  if (error) throw explain(error, 'That code didn’t work. Check it, or ask for a new one.');
  await accept();
}

/** Works with no signal too: the device forgets the sign-in even if the server can't be told. Data stays here. */
export async function signOut(): Promise<void> {
  useStore.setState({ signedIn: false });
  await supabase?.auth.signOut({ scope: 'local' });
}

/** Clears this device. Anything backed up stays in the account. */
export async function eraseDevice(): Promise<void> {
  useStore.getState().reset();
  await supabase?.auth.signOut({ scope: 'local' });
}

/** Records the answer about backup, and brings back anything saved before. Waits a few seconds at most. */
export async function answerBackup(yes: boolean): Promise<void> {
  useStore.setState({ backup: yes });
  if (!yes) return;
  // A sync that began before the answer stops early, so go again if it did.
  const restore = async () => {
    await sync();
    if (!useStore.getState().ownerId) await sync();
  };
  await new Promise<void>((done) => {
    const limit = setTimeout(done, 8000);
    void restore().catch(() => undefined).finally(() => { clearTimeout(limit); done(); });
  });
}

/** Shows Apple's permission sheet and brings in body measurements. False means nothing changed: iOS 27 reports an error when someone taps Don't Allow on its last page. */
export async function turnOnHealth(): Promise<boolean> {
  try {
    if (!(await connectHealth())) return false;
    useStore.getState().setHealth(true);
    healthAnswered();
    await pullMeasures().catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}
