import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SignInButton } from '@/components/sign-in-button';
import { Button, Card, Columns, IconButton, LinkRow, Row, Screen, T } from '@/components/ui';
import { quickSignIn } from '@/lib/account';
import { askCoach, coachAvailable, coachNotes, refreshPlan, type ChatMessage } from '@/lib/coach';
import { useBySession } from '@/lib/hooks';
import { dayNames, nameOf, sessionNames } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { TRAINER_NAME } from '@/lib/trainer';
import { useTheme } from '@/lib/theme';
import { daysOf, roundOf, weekRoutines } from '@/lib/week';

export default function Coach() {
  const t = useTheme();
  const workouts = useStore((s) => s.workouts);
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const week = weekRoutines(profile, routines);
  const bySession = useBySession();
  const { sessions } = roundOf({ profile, routines }, []);
  const consent = useStore((s) => s.coachConsent);
  const signedIn = useStore((s) => s.signedIn);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<'chat' | 'plan' | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const ready = coachAvailable && signedIn && consent;

  const run = async (kind: 'chat' | 'plan', job: () => Promise<void>) => {
    setBusy(kind);
    setStatus(null);
    try {
      await job();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(null);
    }
  };

  const send = () =>
    run('chat', async () => {
      const next: ChatMessage[] = [...messages, { role: 'user', content: draft.trim() }];
      const reply = await askCoach(next);
      // The draft is only cleared once the coach has answered, so a failed send can be retried.
      setMessages([...next, { role: 'assistant', content: reply }]);
      setDraft('');
    });

  /** Takes the agreement back. Nothing more is sent until they agree again. */
  const stop = () => {
    useStore.setState({ coachConsent: false });
    setMessages([]);
    setStatus(null);
  };

  const signIn = () => run('chat', async () => void (await quickSignIn()));

  return (
    <Screen>
      <Columns>
        <>
          <Card tinted>
            <T v="heading" header>{bySession ? 'Your training' : 'Your week'}</T>
            {coachNotes(workouts).map((n) => <T key={n}>{n}</T>)}
          </Card>
          <Card>
            <T v="heading" header>{bySession ? 'My sessions' : 'My week'}</T>
            {!week.length && <T v="small" tone="muted">{bySession ? 'No sessions yet.' : 'No days planned yet.'}</T>}
            {week.map((r) => (
              <Row key={r.id}>
                <T v="strong" style={{ flex: 1 }}>{nameOf(r)}</T>
                <T v="small" tone="muted">{bySession ? sessionNames(sessions.filter((d) => d.routine.id === r.id).map((d) => d.n)) : dayNames(daysOf(profile, r.id))}</T>
              </Row>
            ))}
            {ready && (
              <Button
                kind="quiet"
                icon="spark"
                label={busy === 'plan' ? (bySession ? 'Writing your sessions…' : 'Writing your week…') : bySession ? 'Write me new sessions' : 'Write me a new week'}
                disabled={busy !== null}
                onPress={() => run('plan', async () => setStatus((await refreshPlan()) ? `${bySession ? 'Your new sessions are' : 'Your new week is'} ready in Routines. Anything you had changed is still in your list.` : `That plan didn’t pass our checks, so I kept your current ${bySession ? 'sessions' : 'week'}.`))}
              />
            )}
          </Card>
        </>
        <Card>
          <T v="heading" header>Ask {TRAINER_NAME}</T>
          {!coachAvailable ? (
            <T>Chat isn’t switched on yet. Weight suggestions and plans already work without it.</T>
          ) : !signedIn ? (
            <>
              <T>The chat runs on our server, so it needs an account. The rest of the app works without one.</T>
              {SignInButton && <SignInButton onPress={() => void signIn()} />}
              <LinkRow title={SignInButton ? 'Use email instead' : 'Sign in'} onPress={() => router.push('/account')} />
            </>
          ) : !consent ? (
            <>
              <T>{TRAINER_NAME} chat uses AI: Claude, made by Anthropic, or GLM through OpenRouter when Claude isn’t available. They’re sent your goal, experience, training time, equipment, plan, recent sets and what you type here, but not your name or email.</T>
              <Button label="Agree and start" onPress={() => useStore.setState({ coachConsent: true })} />
            </>
          ) : (
            <>
              {!messages.length && <T tone="muted">Try “Why am I doing split squats?” or “My shoulder press has stalled, what now?”</T>}
              {messages.map((m, i) => (
                <View key={i} style={[styles.bubble, m.role === 'user' ? { alignSelf: 'flex-end', backgroundColor: t.tint } : { alignSelf: 'flex-start', backgroundColor: t.raised }]}>
                  <T tone="text">{m.content}</T>
                </View>
              ))}
              <Row>
                <TextInput accessibilityLabel={`Message to ${TRAINER_NAME}`} value={draft} onChangeText={setDraft} multiline maxLength={1000} placeholder="Ask about training" placeholderTextColor={t.muted} style={[styles.input, { color: t.text, backgroundColor: t.inset, borderColor: t.line }]} />
                <IconButton icon="send" label="Send" active onPress={() => draft.trim() && busy === null && void send()} />
              </Row>
              {busy === 'chat' && <T v="small" tone="muted">Thinking…</T>}
              <Pressable accessibilityRole="button" disabled={busy !== null} onPress={stop} style={styles.stop}>
                <T v="small" tone="muted">Stop sharing with {TRAINER_NAME}</T>
              </Pressable>
            </>
          )}
          {status && <T v="small" tone="soft">{status}</T>}
          <T v="small" tone="muted">General training advice only. For pain, injury or a health condition, see a professional.</T>
        </Card>
      </Columns>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stop: { minHeight: 44, justifyContent: 'center' },
  bubble: { maxWidth: '88%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  input: { flex: 1, minHeight: 48, maxHeight: 140, borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
});
