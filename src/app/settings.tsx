import type { User } from '@supabase/supabase-js';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppleButton } from '@/components/apple-button';
import { Button, Card, Columns, Confirm, LinkRow, Row, Screen, Segmented, Switchy, T } from '@/components/ui';
import { signInWithApple } from '@/lib/apple';
import { connectHealth, healthAvailable } from '@/lib/health';
import { pullWeights } from '@/lib/health-sync';
import { DAYS, EXPERIENCE, GOALS, PLACES, REST_OPTIONS, THEME_OPTIONS, UNITS } from '@/lib/options';
import { DEFAULT_REST, experienceOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { sync } from '@/lib/sync';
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
            <Row>
              <T v="strong" style={{ flex: 1 }}>Daily line on Today</T>
              <Switchy label="Daily line on Today" value={!profile.hideQuotes} onChange={(on) => updateProfile({ hideQuotes: !on })} />
            </Row>
          </Card>
          <Card>
            <T v="heading" header>Training</T>
            <T v="strong">Goal</T>
            <Segmented label="Goal" options={GOALS.map((g) => ({ value: g.value, label: g.value[0].toUpperCase() + g.value.slice(1) }))} value={profile.goal} onChange={(goal) => updateProfile({ goal })} />
            <T v="strong">Where you train</T>
            <Segmented label="Where you train" options={PLACES} value={profile.place} onChange={(place) => updateProfile({ place })} />
            <T v="strong">Days a week</T>
            <Segmented label="Days a week" options={DAYS} value={profile.daysPerWeek} onChange={(daysPerWeek) => updateProfile({ daysPerWeek })} />
            <T v="strong">Lifting experience</T>
            <Segmented label="Lifting experience" options={EXPERIENCE} value={experienceOf(profile)} onChange={(experience) => updateProfile({ experience })} />
            <T v="strong">Rest between sets</T>
            <Segmented label="Rest between sets" options={REST_OPTIONS} value={profile.restSeconds ?? DEFAULT_REST} onChange={(restSeconds) => updateProfile({ restSeconds })} />
            <T v="strong">Weights in</T>
            <Segmented label="Weight unit" options={UNITS} value={profile.unit} onChange={(unit) => updateProfile({ unit })} />
            <LinkRow icon="exercises" title="Your equipment" detail="What you have at each place" onPress={() => router.push('/equipment')} />
            <LinkRow icon="trophy" title="Goals" detail="Workouts a week, month and year" onPress={() => router.push('/goals')} />
          </Card>
        </>
        <>
          <Health />
          <Account />
          <Card>
            <T v="heading" header>Data on this device</T>
            <T v="small">Everything you log is saved here and works without internet.</T>
            <Button kind="danger" icon="trash" label="Erase data on this device" onPress={() => setErasing(true)} />
          </Card>
          <Card style={{ paddingVertical: 6 }}>
            <LinkRow icon="lock" title="Privacy and terms" onPress={() => router.push('/legal')} />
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
        message="Workouts, routines, measurements and settings are deleted from this device. Anything already backed up to your account stays there."
        action="Erase"
      />
    </Screen>
  );
}

function Health() {
  const on = useStore((s) => s.health);
  const { setHealth } = useStore.getState();
  const [status, setStatus] = useState<string | null>(null);
  if (!healthAvailable()) return null;

  const turn = async (next: boolean) => {
    setStatus(null);
    if (!next) return setHealth(false);
    try {
      if (!(await connectHealth())) return setStatus('Apple Health didn’t connect. Try again.');
      setHealth(true);
      await pullWeights();
    } catch {
      setStatus('Apple Health didn’t connect. Try again.');
    }
  };
  return (
    <Card>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="heading" header>Apple Health</T>
          <T v="small">Saves finished workouts and brings in your body weight.</T>
        </View>
        <Switchy label="Apple Health" value={on} onChange={(v) => void turn(v)} />
      </Row>
      {on && <T v="small" tone="muted">To change what’s shared, open the Health app, tap your picture, then Apps. Weights from Health stay on this device.</T>}
      {status && <T v="small" tone="soft">{status}</T>}
    </Card>
  );
}

function Account() {
  const t = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_, session) => setUser(session?.user ?? null));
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
      setStatus(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const byApple = user?.app_metadata.providers?.includes('apple');
  const input = [styles.input, { color: t.text, backgroundColor: t.inset, borderColor: t.line }];

  return (
    <Card>
      <T v="heading" header>Account</T>
      {user ? (
        <>
          <T>{byApple ? 'Signed in with Apple' : `Signed in as ${user.email}`}</T>
          {byApple && user.email && <T v="small" tone="muted">{user.email}</T>}
          <Button kind="quiet" label="Back up now" disabled={busy} onPress={() => run(async () => { await sync(); return 'Backed up.'; })} />
          <Button kind="quiet" label="Sign out" disabled={busy} onPress={() => run(async () => { await client.auth.signOut(); return null; })} />
          <Button kind="danger" label="Delete account" disabled={busy} onPress={() => setDeleting(true)} />
        </>
      ) : !sent ? (
        <>
          <T v="small">Sign in to back up your workouts and use them on another device.</T>
          {AppleButton && (
            <>
              <AppleButton onPress={() => !busy && void run(async () => { if (!(await signInWithApple())) return null; await sync(); return 'Signed in and backed up.'; })} />
              <T v="small" tone="muted">Or use your email</T>
            </>
          )}
          <TextInput accessibilityLabel="Email" value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={t.muted} autoCapitalize="none" autoComplete="email" inputMode="email" style={input} />
          <Button kind={AppleButton ? 'quiet' : 'primary'} label="Email me a code" disabled={busy || !email.includes('@')} onPress={() => run(async () => { const { error } = await client.auth.signInWithOtp({ email: email.trim() }); if (error) throw error; setSent(true); return null; })} />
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
        message={`Your account and every workout, here and in the cloud, are deleted for good.${byApple ? ' To unlink your Apple Account too, open iPhone or iPad Settings, tap your name, then Sign in with Apple.' : ''}`}
        action="Delete"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  input: { height: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontFamily: FONT.body, fontSize: 16 },
});
