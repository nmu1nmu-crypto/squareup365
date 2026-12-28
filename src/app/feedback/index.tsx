import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FeedbackSignIn } from '@/components/feedback';
import { Icon } from '@/components/icon';
import { Button, Field, Screen, Segmented, T } from '@/components/ui';
import { canSend, NAME_LENGTH, NOTE_LENGTH, sendFeedback, type FeedbackKind } from '@/lib/feedback';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const KINDS: { value: FeedbackKind; label: string }[] = [{ value: 'exercise', label: 'Exercise' }, { value: 'equipment', label: 'Equipment' }, { value: 'app', label: 'The app' }];
const REQUEST = {
  exercise: { name: 'Which exercise is missing?', nameHint: 'For example, Zercher squat', note: 'How do you do it?', noteHint: 'What you hold and how you move' },
  equipment: { name: 'Which equipment is missing?', nameHint: 'For example, a sled', note: 'What do you use it for?', noteHint: 'The exercises you’d like to do with it' },
};
const BLANK = { name: '', note: '' };

/** One form for asking for an exercise or equipment, or telling us about the app. A search that found nothing fills in `kind` and `name`. */
export default function SendFeedback() {
  const t = useTheme();
  const params = useLocalSearchParams<{ kind?: string; name?: string }>();
  const [kind, setKind] = useState<FeedbackKind>(KINDS.find((k) => k.value === params.kind)?.value ?? 'exercise');
  // Kept apart, so looking at another choice doesn't lose what was typed.
  const [drafts, setDrafts] = useState({ exercise: BLANK, equipment: BLANK, app: BLANK, [kind]: { name: params.name ?? '', note: '' } });
  const [state, setState] = useState<'writing' | 'sending' | 'sent'>('writing');
  const [problem, setProblem] = useState<string | null>(null);
  const signedIn = useStore((s) => s.signedIn);
  const { name, note } = drafts[kind];
  const write = (change: Partial<typeof BLANK>) => setDrafts({ ...drafts, [kind]: { ...drafts[kind], ...change } });

  const send = async () => {
    setState('sending');
    setProblem(null);
    try {
      await sendFeedback(kind, name, note);
      setState('sent');
    } catch (e) {
      setProblem((e as Error).message);
      setState('writing');
    }
  };

  if (!signedIn) return <FeedbackSignIn />;
  if (state === 'sent')
    return (
      <Screen
        footer={
          <View style={styles.form}>
            <Button label="Done" onPress={() => router.back()} />
            <Button kind="quiet" label="What you’ve sent" onPress={() => router.dismissTo('/feedback/sent')} />
          </View>
        }>
        <Stack.Screen options={{ title: '' }} />
        <View style={styles.thanks} accessibilityLiveRegion="polite">
          <View style={[styles.tick, { backgroundColor: t.accent }]}><Icon name="check" size={44} color={t.onAccent} /></View>
          <T v="title" header>Thank you</T>
          <T style={{ textAlign: 'center', fontSize: 16, lineHeight: 24 }}>We read everything. We can’t add every request, but you can follow yours under What you’ve sent.</T>
        </View>
      </Screen>
    );

  return (
    <Screen
      footer={
        <View style={styles.form}>
          <T v="small" tone={problem ? 'danger' : 'body'} style={{ textAlign: 'center' }}>{problem ?? 'We won’t see your name or email.'}</T>
          <Button icon="send" label={state === 'sending' ? 'Sending…' : 'Send'} disabled={state === 'sending' || !canSend(kind, name, note)} onPress={() => void send()} />
        </View>
      }>
      <View style={[styles.form, { gap: 20 }]}>
        <View style={{ gap: 8 }}>
          <T v="strong">What’s it about?</T>
          <Segmented label="What it’s about" options={KINDS} value={kind} onChange={(k) => { setKind(k); setProblem(null); }} />
        </View>
        {kind === 'app' ? (
          <View style={{ gap: 8 }}>
            <Question text="What would you like to tell us?" />
            <Field label="What would you like to tell us?" placeholder="An idea, a problem, or something you like" value={note} onChangeText={(v) => write({ note: v })} multiline maxLength={NOTE_LENGTH} style={{ minHeight: 168 }} />
            <T v="small" tone="muted">We also get your app version and phone model, to help fix problems.</T>
          </View>
        ) : (
          <>
            <View style={{ gap: 8 }}>
              <Question text={REQUEST[kind].name} />
              <Field key={kind} label={REQUEST[kind].name} placeholder={REQUEST[kind].nameHint} value={name} onChangeText={(v) => write({ name: v })} maxLength={NAME_LENGTH} returnKeyType="done" />
            </View>
            <View style={{ gap: 8 }}>
              <Question text={REQUEST[kind].note} optional />
              <Field key={kind} label={`${REQUEST[kind].note} Optional`} placeholder={REQUEST[kind].noteHint} value={note} onChangeText={(v) => write({ note: v })} multiline maxLength={NOTE_LENGTH} />
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}

function Question({ text, optional }: { text: string; optional?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}>
      <T v="heading" style={{ fontSize: 17, lineHeight: 23 }}>{text}</T>
      {optional && <T v="small" tone="muted">optional</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', maxWidth: 620, alignSelf: 'center', gap: 10 },
  thanks: { alignItems: 'center', alignSelf: 'center', maxWidth: 420, gap: 12, paddingTop: 110 },
  tick: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
