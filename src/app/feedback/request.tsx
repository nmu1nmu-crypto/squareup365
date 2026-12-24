import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FeedbackRows } from '@/components/feedback';
import { Card, Screen, T } from '@/components/ui';
import { answer, ANSWERS, dayOf, loadAsked, STATUS_LABEL, useFeedback, type FeedbackStatus } from '@/lib/feedback';
import { useTheme } from '@/lib/theme';

/** One request: how many asked, what they wrote, and the owner's answer to all of them. */
export default function FeedbackRequest() {
  const t = useTheme();
  const { kind, topic } = useLocalSearchParams<{ kind: string; topic: string }>();
  const loaded = useFeedback((s) => s.asked !== null);
  const request = useFeedback((s) => s.asked?.find((a) => a.kind === kind && a.topic === topic));
  // Shown at once, and put back if the server doesn't take it.
  const [choice, setChoice] = useState<FeedbackStatus | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    if (!loaded) loadAsked().catch((e: Error) => setProblem(e.message));
  }, [loaded]);

  if (!request)
    return (
      <Screen>
        <T tone="muted">{problem ?? (loaded ? 'This request isn’t there any more.' : 'Loading…')}</T>
      </Screen>
    );
  const status = choice ?? request.status;
  const pick = (next: FeedbackStatus) => {
    setChoice(next);
    setProblem(null);
    void answer(request, next).catch((e: Error) => setProblem(e.message)).finally(() => setChoice(null));
  };
  return (
    <Screen>
      <Stack.Screen options={{ title: request.name ?? '' }} />
      <View style={styles.narrow}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <T v="title" tone="accent" style={{ fontSize: 44, lineHeight: 50 }}>{request.people}</T>
          <View style={{ flex: 1 }}>
            <T v="strong">{request.people === 1 ? 'person' : 'people'} asked for this</T>
            <T v="small">Last asked {dayOf(request.last_at)}</T>
          </View>
        </Card>
        {request.notes.length > 0 && (
          <View style={{ gap: 8 }}>
            <T v="heading" header style={styles.inset}>What they wrote</T>
            <FeedbackRows>{request.notes.map((n, i) => <T key={i} style={{ paddingVertical: 12 }}>{n}</T>)}</FeedbackRows>
          </View>
        )}
        <View style={{ gap: 8 }}>
          <T v="heading" header style={styles.inset}>Your answer</T>
          <View accessibilityRole="radiogroup" accessibilityLabel="Your answer" style={styles.answers}>
            {ANSWERS.map((a) => {
              const on = a === status;
              return (
                <Pressable key={a} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: choice !== null }} aria-checked={on} disabled={choice !== null} onPress={() => pick(a)} style={[styles.answer, { backgroundColor: on ? t.accent : t.raised }]}>
                  <T v="strong" tone={on ? 'onAccent' : 'text'} style={{ fontSize: 14 }}>{STATUS_LABEL[a]}</T>
                </Pressable>
              );
            })}
          </View>
          <T v="small" tone={problem ? 'danger' : 'muted'} style={styles.inset}>{problem ?? 'Everyone who asked sees this under What you’ve sent.'}</T>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  narrow: { width: '100%', maxWidth: 620, alignSelf: 'center', gap: 20 },
  inset: { paddingHorizontal: 6 },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  answer: { flexGrow: 1, flexBasis: '40%', minHeight: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
