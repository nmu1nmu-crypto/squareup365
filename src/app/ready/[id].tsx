import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Poster } from '@/components/demo';
import { Button, Card, Chip, Columns, LinkRow, Row, Screen, T } from '@/components/ui';
import { BODY_PART_LABEL, BODY_PARTS, getExercise } from '@/data/exercises';
import { READY_ROUTINES } from '@/data/routines';
import { kitLabel } from '@/data/equipment';
import { dose } from '@/lib/format';
import { copyOf } from '@/lib/routine';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { partLevels } from '@/lib/trainer';
import { estimateMinutes, listed } from '@/lib/training';

export default function ReadyRoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useStore((s) => s.profile)!;
  const active = useStore((s) => s.active);
  const { start, createRoutine } = useStore.getState();
  const mine = useStore((s) => s.routines.find((x) => x.readyId === id && listed(x)));
  const r = READY_ROUTINES.find((x) => x.id === id);
  if (!r) return <Redirect href="/ready" />;

  const exercises = r.items.map((i) => ({ ...i, ex: getExercise(i.exerciseId)! }));
  const levels = partLevels(r.items);
  const worked = BODY_PARTS.filter((p) => levels[p]).sort((a, b) => levels[b]! - levels[a]!);
  // One item from each group is enough, so list the plainest one.
  const kit = [...new Set(exercises.flatMap((e) => e.ex.needs.map((group) => group[0])))].map((k) => (k === 'bench' ? 'Bench or sturdy chair' : kitLabel(k)));
  const missing = exercises.filter((e) => !fits(e.ex, profile));

  return (
    <Screen
      footer={
        <Row>
          <Button kind="quiet" icon={mine ? 'edit' : 'plus'} label={mine ? 'Open mine' : 'Add to mine'} style={{ flex: 1 }} onPress={() => router.replace({ pathname: '/routine/[id]', params: { id: mine?.id ?? createRoutine(copyOf(r)) } })} />
          <Button icon="play" label={active ? 'Workout in progress' : 'Start'} disabled={!!active} style={{ flex: 1 }} onPress={() => { start({ ...r, routineId: r.id }); router.dismissTo('/'); }} />
        </Row>
      }>
      <Stack.Screen options={{ title: r.title }} />
      <Columns>
        <>
          <View style={{ gap: 6 }}>
            <T v="title" header>{r.title}</T>
            <T>{r.note}</T>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[r.level, `About ${estimateMinutes(r.items, r.restSeconds)} min`, r.often].map((x) => <Chip key={x} label={x} />)}
          </View>
          <Card style={{ backgroundColor: '#000' }}>
            <BodyMap levels={levels} height={330} />
            <T v="small" tone="muted">Brightest: {worked.slice(0, 3).map((p) => BODY_PART_LABEL[p].toLowerCase()).join(', ')}.</T>
          </Card>
        </>
        <>
          <Card>
            <T v="strong">You’ll need</T>
            <T v="small">{kit.length ? kit.join(', ') : 'Nothing but floor space.'}</T>
            {missing.length > 0 && <T v="small" tone="soft">Your equipment here doesn’t cover {missing.map((m) => m.ex.name.toLowerCase()).join(', ')}. Add this to yours to swap {missing.length === 1 ? 'it' : 'them'}.</T>}
          </Card>
          <Card style={{ gap: 6 }}>
            <T v="strong">Exercises</T>
            {exercises.map((e) => (
              <View key={e.exerciseId} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={styles.thumb}><Poster exercise={e.ex} compact /></View>
                <View style={{ flex: 1 }}>
                  <LinkRow title={e.ex.name} detail={`${dose(e.ex, e.sets, e.reps)}${e.ex.perSide ? ' a side' : ''}`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })} />
                </View>
              </View>
            ))}
            <T v="small" tone="muted">{r.restSeconds} seconds rest between sets. Add it to yours to change anything.</T>
          </Card>
        </>
      </Columns>
    </Screen>
  );
}

const styles = StyleSheet.create({ thumb: { width: 84, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' } });
