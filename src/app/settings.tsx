import { useEffect, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { Button, Card, Columns, Confirm, Screen, Segmented, T } from '@/components/ui';
import { DAYS, GOALS, PLACES, THEME_OPTIONS, UNITS } from '@/lib/options';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { sync, WrongAccountError } from '@/lib/sync';
import { FONT, useTheme } from '@/lib/theme';
import type { Body } from '@/lib/types';

const BODIES: { value: Body; label: string }[] = [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }];

export default function Settings() {
  const profile = useStore((s) => s.profile);
  const { updateProfile, reset } = useStore.getState();
  const [erasing, setErasing] = useState(false);
  if (!profile) return null;

  return (
    <Screen>
      <Columns>
        <>
          <Card>
            <T v="heading" header>Look</T>
            <T v="strong">Theme</T>
            <Segmented label="Theme" options={THEME_OPTIONS} value={profile.theme} onChange={(theme) => updateProfile({ theme })} />
            <T v="strong">Body in demos</T>
            <Segmented label="Body in demos" options={BODIES} value={profile.body} onChange={(body) => updateProfile({ body })} />
            <T v="small" tone="muted">Changes every clip and muscle map.</T>
          </Card>
          <Card>
            <T v="heading" header>Training</T>
            <T v="strong">Goal</T>
            <Segmented label="Goal" options={GOALS.map((g) => ({ value: g.value, label: g.value[0].toUpperCase() + g.value.slice(1) }))} value={profile.goal} onChange={(goal) => updateProfile({ goal })} />
            <T v="strong">Where you train</T>
            <Segmented label="Where you train" options={PLACES} value={profile.place} onChange={(place) => updateProfile({ place })} />
            <T v="strong">Days a week</T>
            <Segmented label="Days a week" options={DAYS} value={profile.daysPerWeek} onChange={(daysPerWeek) => updateProfile({ daysPerWeek })} />
            <T v="strong">Weights in</T>
            <Segmented label="Weight unit" options={UNITS} value={profile.unit} onChange={(unit) => updateProfile({ unit })} />
          </Card>
        </>
        <>
          <Account />
          <Card>
            <T v="heading" header>Data on this device</T>
            <T v="small">Your workouts are saved here and work without internet.</T>
            <Button kind="danger" icon="trash" label="Erase data on this device" onPress={() => setErasing(true)} />
          </Card>
        </>
      </Columns>
      <Confirm
        open={erasing}
        onClose={() => setErasing(false)}
        onConfirm={() => {
          void supabase?.auth.signOut();
          reset();
        }}
        title="Erase everything here?"
        message="Workouts, settings and your plan are deleted from this device. Anything already backed up to your account stays there."
        action="Erase"
      />
    </Screen>
  );
}

function Account() {
  const t = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_, session) => setUser(session?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase)
    return (
      <Card>
        <T v="heading" header>Account</T>
        <T v="small">Sign-in and backup turn on once the app is connected to its server.</T>
      </Card>
    );
  const client = supabase;

  const run = async (job: () => Promise<string | null>) => {
    setBusy(true);
    setStatus(null);
    try {
      setStatus(await job());
    } catch (e) {
      setStatus(e instanceof WrongAccountError ? 'This device holds another account’s workouts. Sign in to that account, or erase the data on this device first.' : e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const input = [styles.input, { color: t.text, backgroundColor: t.inset, borderColor: t.line }];

  return (
    <Card>
      <T v="heading" header>Account</T>
      {user ? (
        <>
          <T>Signed in as {user}</T>
          <Button kind="quiet" label="Back up now" disabled={busy} onPress={() => run(async () => { await sync(); return 'Backed up.'; })} />
          <Button kind="quiet" label="Sign out" disabled={busy} onPress={() => run(async () => { await client.auth.signOut(); return null; })} />
          <Button kind="danger" label="Delete account" disabled={busy} onPress={() => setDeleting(true)} />
        </>
      ) : !sent ? (
        <>
          <T v="small">Sign in to back up your workouts and use them on another device.</T>
          <TextInput accessibilityLabel="Email" value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={t.muted} autoCapitalize="none" autoComplete="email" inputMode="email" style={input} />
          <Button label="Email me a code" disabled={busy || !email.includes('@')} onPress={() => run(async () => { const { error } = await client.auth.signInWithOtp({ email: email.trim() }); if (error) throw error; setSent(true); return null; })} />
        </>
      ) : (
        <>
          <T v="small">Enter the code sent to {email.trim()}.</T>
          <TextInput accessibilityLabel="Code" value={code} onChangeText={setCode} placeholder="Code" placeholderTextColor={t.muted} autoComplete="one-time-code" inputMode="numeric" style={input} />
          <Button label="Sign in" disabled={busy || code.trim().length < 6} onPress={() => run(async () => { const { error } = await client.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' }); if (error) throw error; setSent(false); setCode(''); await sync(); return 'Signed in and backed up.'; })} />
          <Button kind="quiet" label="Use a different email" onPress={() => { setSent(false); setCode(''); }} />
        </>
      )}
      {status && <T v="small" tone="soft">{status}</T>}
      <Confirm
        open={deleting}
        onClose={() => setDeleting(false)}
        onConfirm={() => run(async () => {
          const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
          if (error) throw new Error('Couldn’t delete the account. Try again.');
          await client.auth.signOut({ scope: 'local' });
          useStore.getState().reset();
          return null;
        })}
        title="Delete your account?"
        message="Your account and every workout, here and in the cloud, are deleted for good."
        action="Delete"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  input: { height: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontFamily: FONT.body, fontSize: 16 },
});
