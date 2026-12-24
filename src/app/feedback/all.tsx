import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FeedbackRows, StatusChip } from '@/components/feedback';
import { Icon } from '@/components/icon';
import { Row, Screen, Segmented, T } from '@/components/ui';
import { answer, dayOf, inOrder, loadAsked, useFeedback, type Asked, type FeedbackKind } from '@/lib/feedback';
import { useTheme } from '@/lib/theme';

const KINDS: { value: FeedbackKind; label: string }[] = [{ value: 'exercise', label: 'Exercises' }, { value: 'equipment', label: 'Equipment' }, { value: 'app', label: 'The app' }];

/** The owner's list of what everyone asked for and said. The server refuses it to anyone else. */
export default function AllFeedback() {
  const t = useTheme();
  const asked = useFeedback((s) => s.asked);
  const [kind, setKind] = useState<FeedbackKind>('exercise');
  const [problem, setProblem] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    loadAsked().then(() => setProblem(null), (e: Error) => setProblem(e.message));
  }, []));
  const shown = asked && inOrder(asked.filter((a) => a.kind === kind));

  return (
    <Screen>
      <View style={styles.narrow}>
        <Segmented label="Kind of feedback" options={KINDS} value={kind} onChange={setKind} />
        {problem && <T tone="muted">{problem}</T>}
        {!shown && !problem && <T tone="muted">Loading…</T>}
        {shown?.length === 0 && <T tone="muted">Nothing here yet.</T>}
        {!!shown?.length && (
          <FeedbackRows>
            {shown.map((a) => (kind === 'app' ? <Message key={a.topic} message={a} onProblem={setProblem} /> : <Request key={a.topic} request={a} />))}
          </FeedbackRows>
        )}
        <Row style={{ justifyContent: 'flex-start', gap: 8, paddingHorizontal: 6 }}>
          <Icon name="lock" size={16} color={t.muted} />
          <T v="small">Only your account can open this page.</T>
        </Row>
      </View>
    </Screen>
  );
}

function Request({ request: a }: { request: Asked }) {
  const t = useTheme();
  const people = a.people === 1 ? 'person' : 'people';
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/feedback/request', params: { kind: a.kind, topic: a.topic } })} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={{ width: 48, alignItems: 'center' }}>
        <T v="number" style={{ fontSize: 24 }}>{a.people}</T>
        <T v="label" tone="muted" style={{ fontWeight: '400' }}>{people}</T>
      </View>
      <View style={styles.words}>
        <View style={styles.name}>
          <T v="strong">{a.name}</T>
          <T v="small">Last asked {dayOf(a.last_at)}</T>
        </View>
        {a.status !== 'sent' && <StatusChip status={a.status} />}
      </View>
      <Icon name="chevron" size={18} color={t.muted} />
    </Pressable>
  );
}

function Message({ message: a, onProblem }: { message: Asked; onProblem: (text: string | null) => void }) {
  const t = useTheme();
  const read = a.status === 'read';
  const day = dayOf(a.last_at);
  const from = [day[0].toUpperCase() + day.slice(1), a.device, a.app_version && `version ${a.app_version}`].filter(Boolean).join(', ');
  return (
    <View style={styles.row}>
      <View style={{ flex: 1, gap: 4 }}>
        <T tone="text">{a.notes[0]}</T>
        <T v="small">{from}</T>
      </View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel="Read"
        accessibilityState={{ checked: read }}
        aria-checked={read}
        onPress={() => answer(a, read ? 'sent' : 'read').then(() => onProblem(null), (e: Error) => onProblem(e.message))}
        style={({ pressed }) => [styles.tick, { backgroundColor: read ? t.accent : t.raised, opacity: pressed ? 0.7 : 1 }]}>
        <Icon name="check" size={20} color={read ? t.onAccent : t.body} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  narrow: { width: '100%', maxWidth: 620, alignSelf: 'center', gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  // On a narrow screen the answer goes under the name.
  words: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6 },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 130 },
  tick: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
