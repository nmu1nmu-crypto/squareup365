import { router } from 'expo-router';
import { Fragment } from 'react';
import { ExerciseRow } from '@/components/exercise-row';
import { Button, Card, Columns, LinkRow, Screen, T } from '@/components/ui';
import { EXERCISES } from '@/data/exercises';
import { READY_ROUTINES } from '@/data/routines';
import { infoOf } from '@/lib/routine';
import { useStore } from '@/lib/store';

const WARM_UP = EXERCISES.filter((e) => e.stretch === 'before');
/** Kept out of the short all-over stretch below, which already covers the hips, shoulders and calves. */
const MORE = [
  { title: 'More for your hips', ids: ['deep-squat-hold', 'butterfly-stretch', 'pigeon-stretch'] },
  { title: 'More for your shoulders', ids: ['sleeper-stretch', 'puppy-pose'] },
  { title: 'More for your ankles', ids: ['bent-knee-calf-stretch'] },
].map((m) => ({ title: m.title, list: EXERCISES.filter((e) => m.ids.includes(e.id)) }));
const HOLDS = EXERCISES.filter((e) => e.stretch === 'after' && !MORE.some((m) => m.list.includes(e)));
const STIFF = READY_ROUTINES.filter((r) => r.joint || r.id === 'mobility-upper-back');
const WARM_UP_ROUTINE = READY_ROUTINES.find((r) => r.id === 'mobility-warm-up')!;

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
            <T v="heading" header>Feeling stiff?</T>
            {STIFF.map((r) => <LinkRow key={r.id} icon="figure" title={r.title} detail={infoOf(r.items, r.restSeconds)} onPress={() => router.push({ pathname: '/ready/[id]', params: { id: r.id } })} />)}
          </Card>
          <Card style={{ gap: 6 }}>
            <T v="heading" header>Before training</T>
            <T v="small" tone="muted">Open one to add it to your current workout. You can also put them in your own routines.</T>
            <LinkRow icon="figure" title={WARM_UP_ROUTINE.title} detail={infoOf(WARM_UP_ROUTINE.items, WARM_UP_ROUTINE.restSeconds)} onPress={() => router.push({ pathname: '/ready/[id]', params: { id: WARM_UP_ROUTINE.id } })} />
            {WARM_UP.map((e) => <ExerciseRow key={e.id} exercise={e} sets={1} />)}
          </Card>
        </>
        <Card style={{ gap: 6 }}>
          <T v="heading" header>After training</T>
          <T v="small" tone="muted">Once through takes about 10 minutes.</T>
          {HOLDS.map((e) => <ExerciseRow key={e.id} exercise={e} sets={1} />)}
          <Button icon={active ? 'plus' : 'play'} label={active ? (missing.length ? 'Add these to your workout' : 'All in your workout') : 'Start stretching'} disabled={!missing.length} onPress={start} style={{ marginTop: 10 }} />
          {MORE.map((m) => (
            <Fragment key={m.title}>
              <T v="strong" header style={{ marginTop: 14 }}>{m.title}</T>
              {m.list.map((e) => <ExerciseRow key={e.id} exercise={e} sets={1} />)}
            </Fragment>
          ))}
        </Card>
      </Columns>
    </Screen>
  );
}
