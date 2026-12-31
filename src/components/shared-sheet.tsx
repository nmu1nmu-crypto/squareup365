import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { getExercise } from '@/data/exercises';
import { dose, plural } from '@/lib/format';
import { useIncoming, type Incoming } from '@/lib/incoming';
import { useTour } from '@/lib/practice';
import { infoOf, nameOf } from '@/lib/routine';
import type { Shared } from '@/lib/share';
import { openLink } from '@/lib/share-link';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { listed } from '@/lib/training';
import { offerOpen } from '@/lib/undo';
import { Poster } from './demo';
import { Sheet } from './sheet';
import { Button, Row, T } from './ui';

const close = () => useIncoming.setState({ link: null });

/** Shows a routine from a link over whatever is open, and offers to add it. Waits for the practice tour to end. */
export function SharedSheet() {
  const link = useIncoming((s) => s.link);
  const touring = useTour((s) => s.at !== null);
  // Kept while it fades out, so its words don't vanish.
  const [last, setLast] = useState<Incoming | null>(link);
  const [turn, setTurn] = useState(0);
  if (link && link !== last) {
    setLast(link);
    setTurn(turn + 1);
  }
  return last && <Found key={turn} link={last} open={!!link && !touring} />;
}

function Found({ link, open }: { link: Incoming; open: boolean }) {
  const t = useTheme();
  const code = 'code' in link ? link.code : null;
  const [answer, setAnswer] = useState<Shared | 'gone' | 'failed' | null>('shared' in link ? link.shared : 'bad' in link ? 'gone' : null);
  const [attempt, setAttempt] = useState(0);
  const routines = useStore((s) => s.routines);
  useEffect(() => {
    if (!code) return;
    let live = true;
    openLink(code).then(
      (r) => live && setAnswer(r ?? 'gone'),
      () => live && setAnswer('failed'),
    );
    return () => {
      live = false;
    };
  }, [code, attempt]);

  if (answer === null || answer === 'gone' || answer === 'failed') {
    const [title, detail] = answer === null ? ['Shared routine', 'Getting it now…'] : answer === 'gone' ? ['That routine isn’t here', 'The link may be incomplete, or the person who sent it has deleted their account. Ask them to send it again.'] : ['Couldn’t get the routine', 'Check your connection and try again.'];
    return (
      <Sheet open={open} onClose={close} title={title} detail={detail}>
        {answer === null && <ActivityIndicator color={t.accent} style={{ paddingVertical: 24 }} />}
        {answer === 'failed' && <Button label="Try again" onPress={() => { setAnswer(null); setAttempt(attempt + 1); }} />}
        <Button kind="quiet" label="Close" onPress={close} />
      </Sheet>
    );
  }

  const mine = routines.find((r) => listed(r) && nameOf(r) === answer.title && JSON.stringify(r.items) === JSON.stringify(answer.items));
  const see = (id: string) => router.push({ pathname: '/routine/[id]', params: { id } });
  const add = () => {
    const id = useStore.getState().importRoutine(answer);
    close();
    offerOpen(`${answer.title} added`, () => see(id));
  };
  return (
    <Sheet open={open} onClose={close} title={answer.title} detail={`Shared with you. ${infoOf(answer.items, answer.restSeconds)}`} cross footer={
      <>
        {mine ? <Button label="You have this one. Open it" onPress={() => { close(); see(mine.id); }} /> : <Button icon="plus" label="Add to my routines" onPress={add} />}
        <Button kind="quiet" label="Not now" onPress={close} />
      </>
    }>
      <View>
        {answer.items.map((i, n) => {
          const ex = getExercise(i.exerciseId);
          return (
            <Row key={n} style={[styles.row, n > 0 && { borderTopWidth: 1, borderColor: t.line }]}>
              <View style={styles.thumb}>{ex && <Poster exercise={ex} compact />}</View>
              <T style={{ flex: 1 }}>{ex?.name ?? answer.custom.find((c) => c.id === i.exerciseId)?.name}</T>
              <T v="strong">{dose(ex, i.sets, i.reps)}</T>
            </Row>
          );
        })}
      </View>
      {answer.missing > 0 && <T v="small" tone="soft">{plural(answer.missing, 'exercise')} left out, because this version of the app doesn’t have {answer.missing === 1 ? 'it' : 'them'}. Update the app and open the link again to get everything.</T>}
      {answer.custom.length > 0 && <T v="small">Includes {plural(answer.custom.length, 'exercise')} your friend made. {answer.custom.length === 1 ? 'It’s' : 'They’re'} added to your library too.</T>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 8, gap: 12 },
  thumb: { width: 60, height: 44, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
});
