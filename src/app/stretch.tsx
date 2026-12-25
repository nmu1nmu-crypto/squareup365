import { router } from 'expo-router';
import { ExerciseRow } from '@/components/exercise-row';
import { Button, Card, Columns, LinkRow, Screen, T } from '@/components/ui';
import { EXERCISES } from '@/data/exercises';
import { READY_ROUTINES } from '@/data/routines';
import { infoOf } from '@/lib/routine';
import { useStore } from '@/lib/store';

const WARM_UP = EXERCISES.filter((e) => e.stretch === 'before');
/** Kept out of the short all-over stretch below, which already has two for the hips. */
const MORE_HIPS = ['deep-squat-hold', 'butterfly-stretch', 'pigeon-stretch'];
const HOLDS = EXERCISES.filter((e) => e.stretch === 'after' && !MORE_HIPS.includes(e.id));
const HIP_HOLDS = EXERCISES.filter((e) => MORE_HIPS.includes(e.id));
const HIPS = READY_ROUTINES.find((r) => r.id === 'mobility-hips')!;

/** Warm-up moves and stretches. Plans never include them, so people do them from here or add them to a workout or routine. */
export default function Stretch() {
  const active = useStore((s) => s.active);
  const missing = HOLDS.filter((e) => !active?.exercises.some((x) => x.exerciseId === e.id));
  const start = () => {
    const { start, addExercise } = useStore.getState();
    if (active) missing.forEach((e) => addExercise(e.id));
    else start({ title: 'Stretch', restSeconds: 15, items: HOLDS.map((e) => ({ exerciseId: e.id, sets: 1, reps: e.target ?? 12 })) });
    router.dismissTo('/');
  };
  return (
    <Screen>
      <Columns>
        <>
          <Card tinted>
            <T v="heading" header>How to use this</T>
            <T><T v="strong">Before training,</T> do the moving ones for a few minutes to loosen up.</T>
            <T><T v="strong">After training,</T> or after a short walk on a rest day, hold the stretches while you are warm.</T>
            <T>You should feel a gentle pull, never pain. Don’t bounce, and keep breathing. If you have an injury, check with a physiotherapist first.</T>
          </Card>
          <Card style={{ gap: 6 }}>
            <T v="heading" header>Stiff hips?</T>
            <LinkRow icon="figure" title={HIPS.title} detail={infoOf(HIPS.items, HIPS.restSeconds)} onPress={() => router.push({ pathname: '/ready/[id]', params: { id: HIPS.id } })} />
          </Card>
          <Card style={{ gap: 6 }}>
            <T v="heading" header>Before training</T>
            <T v="small" tone="muted">Open one to add it to your current workout. You can also put them in your own routines.</T>
            {WARM_UP.map((e) => <ExerciseRow key={e.id} exercise={e} sets={1} />)}
          </Card>
        </>
        <Card style={{ gap: 6 }}>
          <T v="heading" header>After training</T>
          <T v="small" tone="muted">Once through takes about 10 minutes.</T>
          {HOLDS.map((e) => <ExerciseRow key={e.id} exercise={e} sets={1} />)}
          <Button icon={active ? 'plus' : 'play'} label={active ? (missing.length ? 'Add these to your workout' : 'All in your workout') : 'Start stretching'} disabled={!missing.length} onPress={start} style={{ marginTop: 10 }} />
          <T v="strong" header style={{ marginTop: 14 }}>More for your hips</T>
          {HIP_HOLDS.map((e) => <ExerciseRow key={e.id} exercise={e} sets={1} />)}
        </Card>
      </Columns>
    </Screen>
  );
}
