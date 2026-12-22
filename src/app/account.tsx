import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppleButton } from '@/components/apple-button';
import { Button, Card, Columns, Confirm, Row, Screen, Switchy, T } from '@/components/ui';
import { appleSignIn, codeSignIn, eraseDevice, sendCode, signInRequired, signOut } from '@/lib/account';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { sync } from '@/lib/sync';
import { FONT, useTheme } from '@/lib/theme';
import { usesApple, useUser } from '@/lib/user';

export default function AccountScreen() {
  const [erasing, setErasing] = useState(false);
  return (
    <Screen>
      <Columns>
        <Account />
        <Card>
          <T v="heading" header>Data on this device</T>
          <T v="small">Everything you log is saved here and works without internet.</T>
          <Button kind="danger" icon="trash" label="Erase data on this device" onPress={() => setErasing(true)} />
        </Card>
      </Columns>
      <Confirm
        open={erasing}
        onClose={() => setErasing(false)}
        onConfirm={() => void eraseDevice()}
        title="Erase everything here?"
        message={`Workouts, routines, measurements and settings are deleted from this device. Anything already backed up to your account stays there.${signInRequired ? ' You’ll need to sign in again.' : ''}`}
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
  const user = useUser();
  const backup = useStore((s) => !!s.backup);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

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
  const byApple = usesApple(user);
  const input = [styles.input, { color: t.text, backgroundColor: t.inset, borderColor: t.line }];

  return (
    <Card>
      <T v="heading" header>Account</T>
      {user ? (
        <>
          <T>{byApple ? 'Signed in with Apple' : `Signed in as ${user.email}`}</T>
          {byApple && user.email && <T v="small" tone="muted">{user.email}</T>}
          <Row>
            <View style={{ flex: 1 }}>
              <T v="strong">Backup</T>
              <T v="small" tone="muted">{backup ? 'New workouts are copied to your account.' : 'Off. New workouts stay on this device.'}</T>
            </View>
            <Switchy label="Backup" value={backup} onChange={(on) => void run(async () => { useStore.setState({ backup: on }); if (!on) return null; await sync(); return 'Backed up.'; })} />
          </Row>
          {backup && <Button kind="quiet" label="Back up now" disabled={busy} onPress={() => run(async () => { await sync(); return 'Backed up.'; })} />}
          <Button kind="quiet" label="Sign out" disabled={busy} onPress={() => run(async () => { await signOut(); return null; })} />
          <Button kind="danger" label="Delete account" disabled={busy} onPress={() => setDeleting(true)} />
        </>
      ) : !sent ? (
        <>
          <T v="small">Sign in to back up your workouts and use them on another device.</T>
          {AppleButton && (
            <>
              <AppleButton onPress={() => !busy && void run(async () => { await appleSignIn(); return null; })} />
              <T v="small" tone="muted">Or use your email</T>
            </>
          )}
          <TextInput accessibilityLabel="Email" value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={t.muted} autoCapitalize="none" autoComplete="email" inputMode="email" style={input} />
          <Button kind={AppleButton ? 'quiet' : 'primary'} label="Email me a code" disabled={busy || !email.includes('@')} onPress={() => run(async () => { await sendCode(email); setSent(true); return null; })} />
        </>
      ) : (
        <>
          <T v="small">Enter the code sent to {email.trim()}.</T>
          <TextInput accessibilityLabel="Code" value={code} onChangeText={setCode} placeholder="Code" placeholderTextColor={t.muted} autoComplete="one-time-code" inputMode="numeric" style={input} />
          <Button label="Sign in" disabled={busy || code.trim().length < 6} onPress={() => run(async () => { await codeSignIn(email, code); setSent(false); setCode(''); return null; })} />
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
          await eraseDevice();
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
