import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { getExercise, type Exercise } from '@/data/exercises';
import { amount, clock, plural, weightNumber } from '@/lib/format';
import { logWorkout } from '@/lib/health-sync';
import { useLayout, useNow } from '@/lib/hooks';
import { DEFAULT_REST } from '@/lib/setup';
import { EMPTY_TITLE, itemsOf } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { TRAINER_NAME } from '@/lib/trainer';
import { suggest, timedReps } from '@/lib/training';
import type { SetEntry, Workout } from '@/lib/types';
import { offerUndo } from '@/lib/undo';
import { MovingPoster } from './demo';
import { SetTable } from './set-table';
import { Sheet, SheetRow } from './sheet';
import { SetTimer, useBigTimer } from './set-timer';
import { SwipeList, SwipeRow } from './swipe-row';
import { Button, Card, Columns, Confirm, IconButton, Row, Screen, T } from './ui';

/** A rest nobody came back from stops counting after this long. */
const REST_LAPSES = 5 * 60_000;

/** The workout in progress. It takes over Today until it is finished or discarded. */
export function LiveWorkout({ workout }: { workout: Workout }) {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const t = useTheme();
  const now = useNow(1000);
  const restEndsAt = useStore((s) => s.restEndsAt);
  const workouts = useStore((s) => s.workouts);
  const profile = useStore((s) => s.profile)!;
  const running = useStore((s) => s.running);
  const { width, two, wide } = useLayout();
  const focus = useBigTimer() && !two;
  const { finish, discard, setRest, removeExercise, insertExercise, postponeExercise, createRoutine, editSet, startSet, startRest, setTimer } = useStore.getState();
  const [chosen, setChosen] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [menu, setMenu] = useState<'workout' | 'exercise' | 'discard' | null>(null);

  const count = workout.exercises.length;
  const doneSets = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const allSets = workout.exercises.reduce((n, e) => n + e.sets.length, 0);
  const firstOpen = workout.exercises.findIndex((e) => e.sets.some((s) => !s.done));
  const index = Math.min(chosen ?? Math.max(0, firstOpen), count - 1);
  const entry = workout.exercises[index];
  const exercise = entry && getExercise(entry.exerciseId)!;
  const complete = entry?.sets.every((s) => s.done);

  // The set being timed, wherever it is. It goes stale if you tick or remove that set in the table.
  const timed = workout.exercises.flatMap((e, x) => e.sets.map((s, n) => ({ x, n, s, of: e.sets.length }))).find((p) => p.s.id === running?.setId && !p.s.done);
  // Otherwise the next set to do: in this exercise, or the first one still open.
  const upIn = complete ? firstOpen : index;
  const up = workout.exercises[upIn]?.sets.findIndex((s) => !s.done) ?? -1;
  const stale = (running !== null && !timed) || (restEndsAt !== null && now - restEndsAt > REST_LAPSES);
  useEffect(() => {
    if (stale) useStore.setState({ running: null, restEndsAt: null, restStartedAt: null });
  }, [stale]);

  // A hold or cardio set has a time to reach. With two sides, the clock runs through both.
  const timing = timed && getExercise(workout.exercises[timed.x].exerciseId);
  const target = timing?.timed ? timed!.s.reps * (timing.perSide ? 2 : 1) : undefined;
  const passed = target && running ? Math.floor((now - running.startedAt) / 1000 / (timing!.perSide ? target / 2 : target)) : 0;
  useEffect(() => {
    // Half way with two sides means swap, then once more at the end.
    if (passed > 0 && passed <= (timing?.perSide ? 2 : 1) && Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [passed, timing?.perSide]);
  const goal = !target ? '' : target && passed >= (timing!.perSide ? 2 : 1) ? ', time reached' : timing!.perSide ? (passed ? ', other side' : `, ${amount(timing!, timed!.s.reps)} a side`) : `, aim for ${amount(timing!, timed!.s.reps)}`;

  const advance = () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (timed) {
      editSet(null, timed.x, timed.n, { done: true, ...(timing?.timed && running && { reps: timedReps(timing, running.startedAt) }) });
      // Stay on this exercise, so its effort can be rated.
      setChosen(timed.x);
      if (doneSets + 1 < allSets) startRest();
      else setRest(null);
      return;
    }
    if (up < 0) return end();
    if (upIn !== index) {
      setRest(null);
      return setChosen(upIn);
    }
    startSet(workout.exercises[index].sets[up].id);
  };
  const action = timed ? `Finish set ${timed.n + 1}` : up < 0 ? 'Finish workout' : upIn !== index ? 'Next exercise' : `Start set ${up + 1}`;

  // Newly added exercises open straight away.
  const previousCount = useRef(count);
  const newest = workout.exercises[count - 1]?.sets[0].id;
  const previousNewest = useRef(newest);
  useEffect(() => {
    // One brought back by Undo goes to its old place, so the last one hasn't changed.
    if (count > previousCount.current && newest !== previousNewest.current) setChosen(count - 1);
    previousCount.current = count;
    previousNewest.current = newest;
  }, [count, newest]);

  const end = () => {
    const saved = finish();
    if (!saved) return;
    logWorkout(saved);
    router.push({ pathname: '/history/[id]', params: { id: saved.id, done: '1' } });
  };

  const remove = (i: number) => {
    const gone = workout.exercises[i];
    removeExercise(i);
    setChosen(null);
    offerUndo(`${getExercise(gone.exerciseId)!.name} removed`, () => insertExercise(i, gone));
  };
  const pick = (act: () => void) => () => {
    setMenu(null);
    act();
  };
  const saveRoutine = () => {
    const id = createRoutine({ title: workout.title === EMPTY_TITLE ? '' : workout.title, items: itemsOf(workout), restSeconds: workout.restSeconds });
    router.push({ pathname: '/routine/[id]', params: { id } });
  };

  return (
    <Screen
      tab
      panel={count > 0 && <SetTimer setLabel={timed ? `Set ${timed.n + 1} of ${timed.of}${goal}` : ''} target={target} startedAt={workout.startedAt} restSeconds={workout.restSeconds ?? profile.restSeconds ?? DEFAULT_REST} action={action} onAction={advance} />}>
      <Row>
        <View style={{ flex: 1 }}>
          <T v={focus ? 'strong' : 'small'} tone={focus ? 'text' : 'muted'}>{workout.title}</T>
          {focus ? <T v="small">Exercise {index + 1} of {count}</T> : <T v="title" header>{clock(now - workout.startedAt)}</T>}
        </View>
        <IconButton icon="more" label="Workout options" onPress={() => setMenu('workout')} />
        <Button label="Finish" disabled={!doneSets} onPress={() => (doneSets < allSets ? setAsking(true) : end())} style={{ minHeight: 46 }} />
      </Row>
      {focus && exercise ? (
        <Focus exercise={exercise} sets={entry.sets} timedId={timed?.s.id} onEdit={() => setTimer({ timerSmall: true })} />
      ) : (
      <Columns lead>
        <>
          {exercise && (
            <>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${exercise.name}, open demo and form cues`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={[styles.thumb, (width < 380 || (two && !wide)) && { width: 124 }]}><MovingPoster exercise={exercise} compact whole /></View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <T v="heading">{exercise.name}</T>
                    <T v="small" tone="soft">{exercise.muscles.map((m) => m.name).join(' · ')}</T>
                  </View>
                </Pressable>
                <IconButton icon="more" label={`Change ${exercise.name}`} onPress={() => setMenu('exercise')} />
              </Card>
              <SetTable workoutId={null} index={index} exercise={exercise} sets={entry.sets} />
            </>
          )}
          {exercise && (
            <Card>
              <T v="strong">{TRAINER_NAME}</T>
              <T v="small">{complete ? 'All sets done. Rate the effort on each one so I can set next time’s weight.' : suggest(exercise, entry.targetReps, workouts, { ...profile, place: workout.place }).reason}</T>
              {complete && index < count - 1 && <Button icon="chevron" label="Next exercise" onPress={() => setChosen(index + 1)} />}
            </Card>
          )}
        </>
        <Card style={{ gap: 4 }}>
          <Row>
            <T v="strong">{plural(count, 'exercise')}</T>
            <T v="small" tone="muted">{doneSets} of {allSets} sets</T>
          </Row>
          <SwipeList style={{ gap: 4 }}>
            {workout.exercises.map((e, i) => {
              const ex = getExercise(e.exerciseId)!;
              const done = e.sets.filter((s) => s.done).length;
              return (
                <SwipeRow key={`${e.exerciseId}-${i}`} actions={[{ icon: 'trash', label: 'Remove', danger: true, onPress: () => remove(i) }]}>
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: i === index }} onPress={() => setChosen(i)} style={[styles.pick, { backgroundColor: i === index ? t.tint : 'transparent' }]}>
                    <T v="strong" tone={i === index ? 'soft' : 'text'} style={{ flex: 1 }}>{ex.name}</T>
                    <T v="small" tone={done === e.sets.length ? 'accent' : 'muted'}>{done}/{e.sets.length}</T>
                  </Pressable>
                </SwipeRow>
              );
            })}
          </SwipeList>
          <Button kind="quiet" icon="plus" label="Add exercise" onPress={() => router.push('/add-exercise')} style={{ marginTop: 8 }} />
        </Card>
      </Columns>
      )}
      <Sheet open={menu !== null} onClose={() => setMenu(null)} title={menu === 'exercise' && exercise ? exercise.name : menu === 'discard' ? 'Discard this workout?' : workout.title} detail={menu === 'discard' ? 'The sets you logged will be deleted.' : undefined}>
        {menu === 'discard' ? (
          <>
            <Button kind="danger" icon="trash" label="Discard" onPress={pick(discard)} />
            <Button kind="quiet" label="Keep going" onPress={() => setMenu(null)} />
          </>
        ) : menu === 'exercise' && exercise ? (
          <View>
            <SheetRow first icon="swap" title="Swap for another" detail="If it’s busy or doesn’t suit you" onPress={pick(() => { setChosen(index); router.push({ pathname: '/add-exercise', params: { live: String(index), swap: exercise.id } }); })} />
            {!complete && index < count - 1 && <SheetRow icon="down" title="Do it later" detail="Moves it to the end" onPress={pick(() => { postponeExercise(index); setChosen(index); setRest(null); })} />}
            <SheetRow icon="figure" title="See how to do it" onPress={pick(() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } }))} />
            <SheetRow icon="trash" title="Remove from this workout" onPress={pick(() => remove(index))} />
          </View>
        ) : (
          <View>
            <SheetRow first icon="plus" title="Add exercise" onPress={pick(() => router.push('/add-exercise'))} />
            {count > 0 && <SheetRow icon="list" title="Save as a new routine" detail="With the exercises you have now" onPress={pick(saveRoutine)} />}
            <SheetRow icon="trash" title="Discard workout" onPress={() => setMenu('discard')} />
          </View>
        )}
      </Sheet>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={end} title="Finish early?" message={`${plural(allSets - doneSets, 'set')} left. Exercises you haven’t started won’t be saved.`} action="Finish" />
    </Screen>
  );
}

/** What you need mid-set, above the big timer: the move, and where you are in it. */
function Focus({ exercise, sets, timedId, onEdit }: { exercise: Exercise; sets: SetEntry[]; timedId?: string; onEdit: () => void }) {
  const t = useTheme();
  const { height } = useLayout();
  const unit = useStore((s) => s.profile!.unit);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${exercise.name}, open demo and form cues`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })} style={[styles.hero, { height: Math.max(92, height * 0.6 - 308) }]}>
        <MovingPoster exercise={exercise} whole />
      </Pressable>
      <View>
        <T v="title" header style={{ fontSize: 26, lineHeight: 31 }}>{exercise.name}</T>
        <T v="small" tone="soft">{exercise.muscles.map((m) => m.name).join(', ')}</T>
      </View>
      <View style={styles.tiles}>
        {sets.map((s, i) => {
          const now = s.id === timedId;
          const load = exercise.load === 'bodyweight' || !s.kg ? amount(exercise, s.reps) : `${weightNumber(s.kg, unit)} × ${s.reps}`;
          const state = s.done ? 'Done' : now ? 'Now' : 'To do';
          return (
            <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Set ${i + 1}, ${load}, ${state}. Edit sets`} onPress={onEdit} style={[styles.tile, { backgroundColor: t.card, borderColor: now ? t.accent : t.line }]}>
              {now && <View style={[StyleSheet.absoluteFill, { backgroundColor: t.tint }]} />}
              <T v="label" tone="body">Set {i + 1}</T>
              <T v="number" numberOfLines={1} style={{ fontSize: 20 }}>{load}</T>
              <T v="label" tone={s.done ? 'accent' : now ? 'soft' : 'body'}>{state}</T>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // On the glow, black drops out of the picture. Where that isn't supported it stays a rounded card.
  hero: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#000', mixBlendMode: 'screen' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: '30%', minHeight: 84, borderRadius: 18, borderWidth: 2, overflow: 'hidden', paddingHorizontal: 11, paddingVertical: 9, justifyContent: 'space-between' },
  // The shape of the clips, so someone lying down fits from head to feet.
  thumb: { width: 148, aspectRatio: 720 / 428, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000' },
  pick: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
});
