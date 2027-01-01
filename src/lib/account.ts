import type { AuthError, SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { appleCode, signInWithApple } from './apple';
import { authClient } from './auth-client';
import { cancelReminder } from './check-in-alert';
import { forgetFeedback } from './feedback';
import { signInWithGoogle } from './google';
import { connectHealth } from './health';
import { healthAnswered, pullMeasures } from './health-sync';
import { clearShared } from './share-file';
import { useStore } from './store';
import { supabase } from './supabase';
import { backupInReplay, ownedBy, sync, WrongAccountError } from './sync';
import { usesApple } from './user';

/**
 * Whether people must sign in to use the app. With false the welcome screen offers "Not now", and only backup, AI and
 * feedback ask for an account. Apple's rule 5.1.1(v) wants it this way, because everything else works without one.
 */
const SIGN_IN_REQUIRED: boolean = false;

/** Never required in a build with no server, such as the browser preview, because nobody could get in. */
export const signInRequired = SIGN_IN_REQUIRED && supabase !== null;

/**
 * Where someone belongs: signing in, the setup questions, then privacy and Apple Health (also in `welcome`), then the app.
 * People who set up before this order have `welcomed` and go straight in.
 */
export function placeFor(s: { greeted: boolean; welcomed: boolean; signedIn: boolean; profile: object | null }, required = signInRequired): 'welcome' | 'onboarding' | '(tabs)' {
  if ((required && !s.signedIn) || !(s.greeted || s.welcomed)) return 'welcome';
  if (!s.profile) return 'onboarding';
  return s.welcomed ? '(tabs)' : 'welcome';
}

/** The server's own wording is for developers, so people get ours. */
function explain(error: AuthError, otherwise: string): Error {
  if (error.name === 'AuthRetryableFetchError') return new Error('Couldn’t reach the server. Check your connection and try again.');
  if (error.status === 429) return new Error('Too many tries. Wait a minute, then try again.');
  return new Error(otherwise);
}

/** Checks the new session belongs with the data on this device, then remembers it. */
async function accept(client: SupabaseClient): Promise<void> {
  const { data } = await client.auth.getSession();
  // The first-time screens were ended meanwhile, so this sign-in has nothing to do with the data here now.
  if (client !== authClient()) return;
  const id = data.session?.user.id;
  if (!id) throw new Error('Sign-in didn’t finish. Try again.');
  if (!ownedBy(useStore.getState(), id)) {
    await client.auth.signOut({ scope: 'local' });
    useStore.setState({ signedIn: false });
    throw new WrongAccountError();
  }
  useStore.setState({ signedIn: true, accountId: id });
  void sync().catch(() => undefined);
}

/** Apple on iPhone and iPad, Google on Android. False means the person closed its sheet. */
export async function quickSignIn(): Promise<boolean> {
  const client = authClient()!;
  if (!(await (Platform.OS === 'android' ? signInWithGoogle(client) : signInWithApple(client)))) return false;
  await accept(client);
  return true;
}

export async function sendCode(email: string): Promise<void> {
  const { error } = await authClient()!.auth.signInWithOtp({ email: email.trim() });
  if (error) throw explain(error, 'Couldn’t send a code to that address. Check it and try again.');
}

export async function codeSignIn(email: string, code: string): Promise<void> {
  const client = authClient()!;
  const { error } = await client.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  if (error) throw explain(error, 'That code didn’t work. Check it, or ask for a new one.');
  await accept(client);
}

/** Works with no signal too: the device forgets the sign-in even if the server can't be told. Data stays here. */
export async function signOut(): Promise<void> {
  useStore.setState({ signedIn: false });
  forgetFeedback();
  await authClient()?.auth.signOut({ scope: 'local' });
}

/** Clears this device. Anything backed up stays in the account. */
export async function eraseDevice(): Promise<void> {
  for (const { reminderId } of useStore.getState().aims) if (reminderId) void cancelReminder(reminderId);
  useStore.getState().reset();
  clearShared();
  forgetFeedback();
  await authClient()?.auth.signOut({ scope: 'local' });
}

/**
 * Deletes the account and its backup for good, then clears this device. Nothing here is touched if the server says no.
 * False means the app is still listed under the person's Apple Account, and only they can take it off.
 */
export async function deleteAccount(): Promise<boolean> {
  if (useStore.getState().replaying) throw new Error('Your real account can’t be deleted from the preview. End the preview first.');
  const byApple = usesApple((await supabase!.auth.getSession()).data.session?.user ?? null);
  const code = byApple ? await appleCode() : null;
  const { data, error } = await supabase!.functions.invoke('delete-account', { method: 'POST', body: { appleCode: code } });
  if (error) throw new Error('Couldn’t delete the account. Check your connection and try again.');
  await eraseDevice();
  return !byApple || data?.unlinked === true;
}

/** Whether this account already has a backup, so people coming back get it before any questions. No answer in 5 seconds counts as no. */
export async function hasBackup(): Promise<boolean> {
  if (useStore.getState().replaying) return backupInReplay(useStore.getState().accountId);
  const look = async () => {
    const id = (await supabase!.auth.getSession()).data.session?.user.id;
    return id !== undefined && (await supabase!.from('profiles').select('data').eq('user_id', id).maybeSingle()).data !== null;
  };
  return new Promise((done) => {
    const limit = setTimeout(done, 5000, false);
    void look().catch(() => false).then((found) => { clearTimeout(limit); done(found); });
  });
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
