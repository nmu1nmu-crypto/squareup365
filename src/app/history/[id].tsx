import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { SetTable } from '@/components/set-table';
import { HealthMore } from '@/components/health-more';
import { Button, Card, RoundButton, Row, Screen, Segmented, T } from '@/components/ui';
import { Icon } from '@/components/icon';
import { Sheet, SheetRow } from '@/components/sheet';
import { DeleteWorkout } from '@/components/workout-row';
import { getExercise } from '@/data/exercises';
import { bestLabel, clock, distance, longDate, plural, volume } from '@/lib/format';
import { rateWorkout, useDistance, useWorkoutStats } from '@/lib/health-sync';
import { useLayout } from '@/lib/hooks';
import { earnedIn } from '@/lib/progress';
import { EMPTY_TITLE, itemsOf } from '@/lib/routine';
import { goalsOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { listed, workoutVolume } from '@/lib/training';
import type { Unit } from '@/lib/types';

/** Summary after finishing, and the editor for past workouts. */
export default function WorkoutDetail() {
  const { id, done } = useLocalSearchParams<{ id: string; done?: string }>();
  const { two } = useLayout();
  const workout = useStore((s) => s.workouts.find((w) => w.id === id && !w.deletedAt));
  const t = useTheme();
  const workouts = useStore((s) => s.workouts);
  const profile = useStore((s) => s.profile)!;
  const { unit } = profile;
  const routines = useStore((s) => s.routines);
  const active = useStore((s) => s.active);
  const [asking, setAsking] = useState(false);
  const [menu, setMenu] = useState(false);
  if (!workout) return <Redirect href="/history" />;
  const earned = earnedIn(workout, workouts, goalsOf(profile).week);
  const mine = routines.find((r) => r.id === workout.routineId && listed(r));
  const pick = (act: () => void) => () => {
    setMenu(false);
    act();
  };
  const again = () => {
    useStore.getState().start({ title: workout.title, items: itemsOf(workout), restSeconds: workout.restSeconds, routineId: mine?.id });
    router.dismissTo('/');
  };
  const save = () => {
    const id = useStore.getState().createRoutine({ title: workout.title === EMPTY_TITLE ? '' : workout.title, items: itemsOf(workout), restSeconds: workout.restSeconds });
    router.push({ pathname: '/routine/[id]', params: { id } });
  };
  // From a workout that was just trained, with no exercises logged.
  const timeOnly = !workout.exercises.length;
  const repeats = !active && !timeOnly;
  const sets = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

  return (
    <Screen>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="small" tone="muted">{longDate(workout.finishedAt!)}</T>
          <T v="title" header>{done ? 'Workout done' : workout.title}</T>
        </View>
        <RoundButton icon="more" label="Workout options" onPress={() => setMenu(true)} />
      </Row>
      <Row style={{ alignItems: 'stretch' }}>
        <Card style={{ flex: 1, gap: 2, padding: 14 }}><T v="small" tone="muted">Time</T><T v="number">{clock(workout.finishedAt! - workout.startedAt - (workout.pausedMs ?? 0))}</T></Card>
        {!timeOnly && <Card style={{ flex: 1, gap: 2, padding: 14 }}><T v="small" tone="muted">Volume</T><T v="number">{volume(workoutVolume(workout), unit)}</T></Card>}
        {!timeOnly && <Card style={{ flex: 1, gap: 2, padding: 14 }}><T v="small" tone="muted">Logged</T><T v="number">{plural(sets, 'set')}</T></Card>}
      </Row>
      <Rating key={workout.id} id={workout.id} score={workout.effort ?? null} />
      <Measured from={workout.startedAt} to={workout.finishedAt!} unit={unit} />
      {earned.awards.length + earned.bests.length > 0 && (
        <Card tinted>
          {earned.awards.map((a) => (
            <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="trophy" size={24} color={t.accent} />
              <View style={{ flex: 1 }}>
                <T v="strong">{a.title}</T>
                <T v="small">{a.detail}</T>
              </View>
            </View>
          ))}
          {earned.bests.map((b) => (
            <Row key={b.exerciseId}>
              <T style={{ flex: 1 }}>New best: {getExercise(b.exerciseId)?.name}</T>
              <T v="strong">{bestLabel(b, unit)}</T>
            </Row>
          ))}
        </Card>
      )}
      <T v="small" tone="muted">{timeOnly ? 'Saved with the time only, so no exercises are listed.' : 'Something wrong? Edit any set below and your history updates.'}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -8 }}>
        {workout.exercises.map((e, i) => {
          const ex = getExercise(e.exerciseId);
          return ex ? (
            <View key={`${e.exerciseId}-${i}`} style={{ width: two ? '50%' : '100%', padding: 8, gap: 8 }}>
              <T v="heading" header>{ex.name}</T>
              <SetTable workoutId={workout.id} index={i} exercise={ex} sets={e.sets} />
            </View>
          ) : null;
        })}
      </View>
      {done && !mine && !timeOnly && <Button kind="quiet" icon="list" label="Save as a routine" onPress={save} />}
      {done && <Button label="Done" onPress={() => router.dismissTo('/')} />}
      <Sheet open={menu} onClose={() => setMenu(false)} title={workout.title}>
        <View>
          {repeats && <SheetRow first icon="repeat" title="Do it again" detail="Starts now, with last time’s numbers" onPress={pick(again)} />}
          {!timeOnly && <SheetRow first={!repeats} icon="list" title="Save as a new routine" onPress={pick(save)} />}
          <SheetRow first={timeOnly} icon="trash" title="Delete workout" onPress={pick(() => setAsking(true))} />
        </View>
      </Sheet>
      <DeleteWorkout open={asking} id={workout.id} onClose={() => setAsking(false)} />
    </Screen>
  );
}

const FEELS = ['Easy', 'Easy', 'Easy', 'Moderate', 'Moderate', 'Moderate', 'Hard', 'Hard', 'All out', 'All out'];
const SCORES = FEELS.map((_, i) => ({ value: i + 1, label: `${i + 1}` }));

/** How hard the whole workout felt. Tapping the same number again clears it. */
function Rating({ id, score }: { id: string; score: number | null }) {
  const [inHealth, setInHealth] = useState(false);
  const latest = useRef(0);
  const rate = async (next: number) => {
    const mine = ++latest.current;
    const value = next === score ? null : next;
    setInHealth(false);
    const saved = await rateWorkout(id, value);
    if (mine === latest.current) setInHealth(saved && value !== null);
  };
  return (
    <Card>
      <Row>
        <T v="strong" style={{ flex: 1 }}>How hard did it feel?</T>
        <T v="strong" tone="soft">{score ? `${score}, ${FEELS[score - 1].toLowerCase()}` : ''}</T>
      </Row>
      <Segmented label="How hard it felt, from 1 to 10" options={SCORES} value={score ?? 0} onChange={(v) => void rate(v)} />
      <T v="small" tone="muted">{inHealth ? 'Saved to Apple Health too.' : score ? 'Tap the number again to clear it.' : '1 is very easy and 10 is all you had.'}</T>
    </Card>
  );
}

/** What a watch or heart rate strap measured during the workout. Nothing is shown when nothing was measured. */
function Measured({ from, to, unit }: { from: number; to: number; unit: Unit }) {
  const stats = useWorkoutStats(from, to);
  const metres = useDistance(from, to);
  return (
    <>
      {(stats || metres !== null) && (
        <Card>
          {metres !== null && (
            <Row>
              <T style={{ flex: 1 }}>Distance walked and run</T>
              <T v="strong">{distance(metres, unit)}</T>
            </Row>
          )}
          {stats && <><Row>
            <T style={{ flex: 1 }}>Average heart rate</T>
            <T v="strong">{Math.round(stats.average)} bpm</T>
          </Row>
          <Row>
            <T style={{ flex: 1 }}>Highest heart rate</T>
            <T v="strong">{Math.round(stats.highest)} bpm</T>
          </Row>
          </>}
          {stats && stats.kcal !== null && (
            <Row>
              <T style={{ flex: 1 }}>Active calories</T>
              <T v="strong">{Math.round(stats.kcal)} kcal</T>
            </Row>
          )}
          <T v="small" tone="muted">From Apple Health. It stays on this device.</T>
        </Card>
      )}
      <HealthMore text="Share your workouts, heart rate, calories and distance to see them here when you train with a watch, and save how hard each workout felt." />
    </>
  );
}
