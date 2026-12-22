import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppleButton } from '@/components/apple-button';
import { Button, Card, Columns, IconButton, Row, Screen, T } from '@/components/ui';
import { signInWithApple } from '@/lib/apple';
import { askCoach, coachAvailable, coachNotes, refreshPlan, type ChatMessage } from '@/lib/coach';
import { useStore } from '@/lib/store';
import { sync } from '@/lib/sync';
import { TRAINER_NAME } from '@/lib/trainer';
import { FONT, useTheme } from '@/lib/theme';

export default function Coach() {
  const t = useTheme();
  const workouts = useStore((s) => s.workouts);
  const plan = useStore((s) => s.plan)!;
  const consent = useStore((s) => s.coachConsent);
  const signedIn = useStore((s) => s.ownerId !== null);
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

  const appleSignIn = () => run('chat', async () => { if (await signInWithApple()) await sync(); });

  return (
    <Screen>
      <Columns>
        <>
          <Card tinted>
            <T v="heading" header>Your week</T>
            {coachNotes(workouts).map((n) => <T key={n}>{n}</T>)}
          </Card>
          <Card>
            <T v="heading" header>This plan</T>
            <T v="small" tone="muted">{plan.source === 'coach' ? 'Written by AI and checked against your equipment.' : 'Built from your goal, days and equipment.'}</T>
            {plan.sessions.map((s) => (
              <Row key={s.title}>
                <T v="strong">{s.title}</T>
                <T v="small" tone="muted">{s.items.length} exercises</T>
              </Row>
            ))}
            {ready && (
              <Button
                kind="quiet"
                icon="spark"
                label={busy === 'plan' ? 'Writing your week…' : 'Write me a new week'}
                disabled={busy !== null}
                onPress={() => run('plan', async () => setStatus((await refreshPlan()) ? 'Your new week is ready.' : 'That plan didn’t pass our checks, so I kept your current one.'))}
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
              <T>Sign in {AppleButton ? '' : 'from Settings '}to chat with {TRAINER_NAME}.</T>
              {AppleButton && <AppleButton onPress={() => void appleSignIn()} />}
              {AppleButton && <T v="small" tone="muted">To use an email code instead, go to Settings.</T>}
            </>
          ) : !consent ? (
            <>
              <T>{TRAINER_NAME} chat uses AI: Claude, made by Anthropic, or GLM through OpenRouter when Claude isn’t available. They’re sent your goal, equipment, recent sets and what you type here, but not your name or email.</T>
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
  bubble: { maxWidth: '88%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  input: { flex: 1, minHeight: 48, maxHeight: 140, borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: FONT.body, fontSize: 16 },
});
