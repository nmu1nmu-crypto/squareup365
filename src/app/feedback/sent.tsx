import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FeedbackRows, FeedbackSignIn, KIND_ICON, StatusChip } from '@/components/feedback';
import { Icon } from '@/components/icon';
import { Button, Screen, T } from '@/components/ui';
import { dayOf, loadSent, useFeedback, type FeedbackKind } from '@/lib/feedback';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const KIND_LABEL: Record<FeedbackKind, string> = { exercise: 'Exercise', equipment: 'Equipment', app: 'The app' };

/** Everything this person asked for or told us, and what happened to it. */
export default function SentFeedback() {
  const t = useTheme();
  const sent = useFeedback((s) => s.sent);
  const signedIn = useStore((s) => s.signedIn);
  const [problem, setProblem] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    if (signedIn) loadSent().then(() => setProblem(null), (e: Error) => setProblem(e.message));
  }, [signedIn]));
  if (!signedIn) return <FeedbackSignIn />;

  return (
    <Screen footer={<Button icon="chat" label={sent?.length ? 'Send more feedback' : 'Send feedback'} onPress={() => router.dismissTo('/feedback')} style={styles.narrow} />}>
      <View style={[styles.narrow, { gap: 16 }]}>
        {problem && <T tone="muted">{problem}</T>}
        {!sent && !problem && <T tone="muted">Loading…</T>}
        {sent?.length === 0 && <T tone="muted">Nothing yet. Ask for an exercise or equipment, or tell us about the app.</T>}
        {!!sent?.length && (
          <FeedbackRows>
            {sent.map((f) => (
              <View key={f.id} style={styles.row}>
                <View style={[styles.tile, { backgroundColor: t.tint }]}><Icon name={KIND_ICON[f.kind]} color={t.accent} /></View>
                <View style={styles.words}>
                  <View style={styles.name}>
                    <T v="strong" numberOfLines={3}>{f.name ?? f.note}</T>
                    <T v="small">{KIND_LABEL[f.kind]}, {dayOf(f.created_at)}</T>
                  </View>
                  <StatusChip status={f.status} />
                </View>
              </View>
            ))}
          </FeedbackRows>
        )}
        {!!sent?.length && <T v="small" tone="muted" style={{ paddingHorizontal: 6 }}>Need an answer? Use Contact support in Profile.</T>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  narrow: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  // On a narrow screen the answer goes under the name.
  words: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6 },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 130 },
  tile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
