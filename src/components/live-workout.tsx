import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { getExercise, type Exercise } from '@/data/exercises';
import { amount, plural, setsLabel, weight, weightNumber } from '@/lib/format';
import { logWorkout } from '@/lib/health-sync';
import { useLayout, useWorkoutNow } from '@/lib/hooks';
import { did, spot } from '@/lib/practice';
import { DEFAULT_REST } from '@/lib/setup';
import { EMPTY_TITLE, itemsOf } from '@/lib/routine';
import { practising, restDue, useStore } from '@/lib/store';
import { endsRound, nextInRun, runAt } from '@/lib/superset';
import { useTheme } from '@/lib/theme';
import { minutesLeft, timedReps } from '@/lib/training';
import type { SetEntry, Workout, WorkoutExercise } from '@/lib/types';
import { offerUndo } from '@/lib/undo';
import { MovingPoster, Poster } from './demo';
import { FormGuide } from './form-guide';
import { removeWithUndo, SetRows } from './set-table';
import { Sheet, SheetRow } from './sheet';
import { Joined } from './superset';
import { Icon } from './icon';
import { SetTimer, useBigTimer } from './set-timer';
import { SwipeList, SwipeRow } from './swipe-row';
import { Bar, Button, Card, Columns, Confirm, IconButton, Row, Screen, Stepper, T } from './ui';

/** A rest nobody came back from stops counting after this long. */
const REST_LAPSES = 5 * 60_000;

/** The workout in progress. It takes over Today until it is finished or discarded. */
export function LiveWorkout({ workout }: { workout: Workout }) {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const t = useTheme();
  const now = useWorkoutNow(1000);
  const paused = useStore((s) => s.pausedAt !== null);
  // Time paused, here or on the watch before the workout was moved, doesn't count.
  const began = workout.startedAt + (workout.pausedMs ?? 0);
  const restEndsAt = useStore((s) => s.restEndsAt);
  const profile = useStore((s) => s.profile)!;
  const running = useStore((s) => s.running);
  const { width, height, two, wide } = useLayout();
  const just = !!profile.justTrain;
  const focus = useBigTimer() && !two;
  // Side by side on an open foldable, the list has little room.
  const narrow = two && !wide;
  const { finish, discard, setRest, removeExercise, insertExercise, postponeExercise, createRoutine, editSet, addSet, startSet, startRest, setTimer, updateProfile, tickExercise, resume } = useStore.getState();
  const [chosen, setChosen] = useState<number | null>(null);
  // After a set the workout leads the way through a superset, until you pick an exercise yourself.
  const [leading, setLeading] = useState(true);
  const [asking, setAsking] = useState(false);
  const [menu, setMenu] = useState<'workout' | 'exercise' | 'discard' | 'end' | null>(null);
  // The exercise whose video is enlarged, with its form guide.
  const [guided, setGuided] = useState<string | null>(null);

  const count = workout.exercises.length;
  const doneSets = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const allSets = workout.exercises.reduce((n, e) => n + e.sets.length, 0);
  const started = workout.exercises.filter((e) => e.sets.some((s) => s.done)).length;
  const firstOpen = workout.exercises.findIndex((e) => e.sets.some((s) => !s.done));
  const index = Math.min(chosen ?? nextInRun(workout.exercises, firstOpen) ?? 0, count - 1);
  const entry = workout.exercises[index];
  const exercise = entry && getExercise(entry.exerciseId)!;
  const complete = entry?.sets.every((s) => s.done);

  // The set being timed, wherever it is. It goes stale if you tick or remove that set in the table.
  const timed = workout.exercises.flatMap((e, x) => e.sets.map((s, n) => ({ x, n, s, of: e.sets.length }))).find((p) => p.s.id === running?.setId && !p.s.done);
  const run = entry ? runAt(workout.exercises, index) : [];
  // Otherwise the next set to do: in this exercise or its superset, or the first one still open.
  const turn = nextInRun(workout.exercises, index);
  const upIn = (complete || leading) && turn !== null ? turn : complete ? (nextInRun(workout.exercises, firstOpen) ?? firstOpen) : index;
  const up = workout.exercises[upIn]?.sets.findIndex((s) => !s.done) ?? -1;
  // Where "Next exercise" goes once this one is finished.
  const then = run.length > 1 ? nextInRun(withOneMore(workout.exercises, index), index) : null;
  const nextIn = upIn !== index ? upIn : then !== null && then !== index ? then : workout.exercises.findIndex((e, i) => i !== index && !run.includes(i) && e.sets.some((s) => !s.done));
  const rest = workout.restSeconds ?? profile.restSeconds ?? DEFAULT_REST;
  // With one clock there are no sets or rests to time, so switching to it ends them.
  const stale = (just && (running !== null || restEndsAt !== null)) || (running !== null && !timed) || (restEndsAt !== null && now - restEndsAt > REST_LAPSES);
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

  const load = timed && timing && !timing.timed ? (timing.load === 'bodyweight' || !timed.s.kg ? amount(timing, timed.s.reps) : `${weight(timed.s.kg, profile.unit)} × ${timed.s.reps}`) : undefined;

  /** In the middle of a superset's round the next exercise comes straight away. Otherwise it's time to rest. */
  const afterSet = (x: number) => {
    resume();
    const list = useStore.getState().active!.exercises;
    setLeading(true);
    const straightOn = !endsRound(list, x);
    // With a rest, stay on this exercise, so its effort can be rated.
    setChosen(straightOn ? nextInRun(list, x) : x);
    if (!straightOn && list.some((e) => e.sets.some((s) => !s.done))) return startRest();
    useStore.setState({ running: null });
    setRest(null);
  };
  const choose = (i: number) => {
    setLeading(false);
    setChosen(i);
  };
  const advance = () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Going on with the workout ends a pause, which moves the clocks.
    resume();
    if (timed) {
      editSet(null, timed.x, timed.n, { done: true, ...(timing?.timed && running && { reps: timedReps(timing, useStore.getState().running!.startedAt) }) });
      return afterSet(timed.x);
    }
    if (up < 0) return end();
    if (upIn !== index) {
      if (run.includes(upIn)) {
        setChosen(upIn);
        return startSet(workout.exercises[upIn].sets[up].id);
      }
      setRest(null);
      return setChosen(upIn);
    }
    startSet(workout.exercises[index].sets[up].id);
  };
  const action = timed ? `Finish set ${timed.n + 1}` : up < 0 ? 'Finish workout' : upIn !== index && !run.includes(upIn) ? 'Next exercise' : `Start set ${up + 1}`;

  // When the rest runs out, as the voice says "Next set", that set starts by itself, in the next exercise if this one is done.
  const startNext = useRef(() => {});
  useEffect(() => {
    startNext.current = () => {
      // Back after a long time away: that rest is dropped instead (see stale).
      if (up < 0 || restEndsAt === null || Date.now() - restEndsAt > REST_LAPSES) return;
      setChosen(upIn);
      // With the phone locked this runs on coming back, but the set began when the rest ended.
      startSet(workout.exercises[upIn].sets[up].id, restEndsAt);
    };
  });
  const due = useStore(restDue);
  useEffect(() => {
    if (due === null) return;
    const timer = setTimeout(() => startNext.current(), Math.max(0, due - Date.now()));
    return () => clearTimeout(timer);
  }, [due]);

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

  const end = (keep?: 'all' | 'time') => {
    // Nothing is kept of a practice workout.
    if (practising()) return did('finish');
    const saved = finish(keep);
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
  const guide = (id: string) => {
    setGuided(guided === id ? null : id);
    did('video');
  };
  const big = !!exercise && guided === exercise.id;
  const pick = (act: () => void) => () => {
    setMenu(null);
    act();
  };
  const saveRoutine = () => {
    const id = createRoutine({ title: workout.title === EMPTY_TITLE ? '' : workout.title, items: itemsOf(workout), restSeconds: workout.restSeconds });
    router.push({ pathname: '/routine/[id]', params: { id } });
  };

  // The exercise you're on stays in view while the list scrolls. A phone on its side is too short for both.
  const keeps = !just && !focus && !!exercise && height >= 600;
  const current = exercise && (
    <Card style={[styles.current, keeps && { flexShrink: 1 }]}>
      {/* The same picture grows in place, so the clip plays on without starting again. */}
      <View style={big ? styles.topBig : styles.top}>
        <Pressable ref={spot('video')} accessibilityRole="button" accessibilityLabel={guideLabel(exercise, big)} accessibilityState={{ expanded: big }} onPress={() => guide(exercise.id)} style={[styles.thumb, (width < 380 || narrow) && { width: 124 }, big && { width: '100%', maxWidth: height * 0.5 * CLIP, alignSelf: 'center' }]}>
          <MovingPoster exercise={exercise} compact whole paused={paused || restEndsAt !== null} asked={big} />
          <GrowMark big={big} />
        </Pressable>
        <View style={[{ gap: 6, justifyContent: 'space-between' }, !big && { flex: 1 }]}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <T v="heading" header style={{ flex: 1, fontSize: 18, lineHeight: 22 }}>{exercise.name}</T>
              <Pressable ref={spot('change')} accessibilityRole="button" accessibilityLabel={`Change ${exercise.name}`} hitSlop={10} onPress={() => { setMenu('exercise'); did('change'); }} style={({ pressed }) => [styles.more, { opacity: pressed ? 0.6 : 1 }]}>
                <Icon name="more" size={20} color={t.body} />
              </Pressable>
            </View>
            <T v="small" tone="soft" style={{ fontSize: 12.5, lineHeight: 17 }}>{exercise.muscles.map((m) => m.name).join(' · ')}{exercise.perSide && exercise.load !== 'bodyweight' ? ' · Each side' : ''}</T>
          </View>
          {!big && <Stepper label="sets" value={entry.sets.length} suffix={entry.sets.length === 1 ? ' set' : ' sets'} min={1} max={20} onChange={(n) => (n > entry.sets.length ? addSet(null, index) : removeWithUndo(null, index, entry.sets, entry.sets.length - 1))} style={styles.sets} />}
        </View>
      </View>
      <SetsPart key={index} keeps={keeps} at={timed?.x === index ? timed.n : entry.sets.findIndex((s) => !s.done)} of={entry.sets.length} guide={big && <FormGuide exercise={exercise} />} note={run.length > 1 && <T v="small" tone="soft" style={{ paddingHorizontal: 4 }}>{`Superset with ${run.filter((i) => i !== index).map((i) => getExercise(workout.exercises[i].exerciseId)!.name).join(' and ')}. Rest after each round.`}</T>}>
        <SetRows timedId={timed?.s.id} workoutId={null} index={index} exercise={exercise} sets={entry.sets} onDone={() => afterSet(index)} />
      </SetsPart>
    </Card>
  );

  return (
    <Screen
      tab
      tight={!focus}
      keep={keeps ? { content: current, leave: big ? 64 : 150 } : null}
      panel={just ? <SetTimer setLabel="" startedAt={began} restSeconds={rest} action="End workout" onAction={() => setMenu('end')} /> : count > 0 && <SetTimer setLabel={timed ? `Set ${timed.n + 1} of ${timed.of}${goal}` : ''} load={load} target={target} startedAt={began} restSeconds={rest} action={action} onAction={advance} />}
      header={
        <>
          <Row>
            <View style={{ flex: 1 }}>
              <T v="strong" tone="text" header={!focus} numberOfLines={focus ? undefined : 1} style={!focus && { fontSize: 17, lineHeight: 22 }}>{workout.title}</T>
              {focus ? <T v="small">Exercise {index + 1} of {count}{run.length > 1 && (upIn !== index && restEndsAt !== null ? `, next ${getExercise(workout.exercises[upIn].exerciseId)!.name}` : `, superset ${run.indexOf(index) + 1} of ${run.length}`)}</T> : count > 0 && <T v="small" numberOfLines={1}>{just ? (doneSets ? `${started} of ${plural(count, 'exercise')} done` : 'Train at your own pace') : doneSets < allSets ? `${doneSets} of ${allSets} sets · about ${minutesLeft(workout, rest)} min left` : `All ${plural(allSets, 'set')} done`}</T>}
            </View>
            <IconButton ref={spot('options')} icon="more" label="Workout options" onPress={() => { setMenu('workout'); if (!practising()) useStore.setState({ trainTipSeen: true }); }} />
            {!just && <Button ref={spot('finish')} label="Finish" disabled={!doneSets} onPress={() => (doneSets < allSets && !practising() ? setAsking(true) : end())} style={{ minHeight: 46, paddingHorizontal: 14 }} />}
          </Row>
          {!focus && !just && count > 0 && <Bar fraction={doneSets / allSets} height={4} />}
        </>
      }>
      {focus && exercise ? (
        <Focus exercise={exercise} sets={entry.sets} timedId={timed?.s.id} onEdit={() => setTimer({ timerSmall: true })} guided={big} onGuide={() => guide(exercise.id)} />
      ) : (
      <Columns lead={!just} tight single={keeps}>
        {!just && !keeps && current}
        <Card style={styles.list}>
          <Row style={{ paddingLeft: 8, minHeight: 28 }}>
            <T v="strong" numberOfLines={1} style={{ flex: 1 }}>{plural(count, 'exercise')}</T>
            {count > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel="Add exercise" hitSlop={8} onPress={() => router.push('/add-exercise')} style={({ pressed }) => [styles.add, { opacity: pressed ? 0.6 : 1 }]}>
                <Icon name="plus" size={16} color={t.soft} />
                <T v="small" tone="soft" style={{ fontWeight: '600' }}>{narrow ? 'Add' : 'Add exercise'}</T>
              </Pressable>
            )}
          </Row>
          <SwipeList>
            {workout.exercises.map((e, i) => (
              <SwipeRow compact key={`${e.exerciseId}-${i}`} actions={[{ icon: 'trash', label: 'Remove', danger: true, onPress: () => remove(i) }]}>
                <Joined list={workout.exercises} index={i}>{just ? <JustPick entry={e} guided={guided === e.exerciseId} onGuide={() => guide(e.exerciseId)} onTick={(done) => tickExercise(i, done)} /> : <Pick entry={e} chosen={i === index} next={i === nextIn} narrow={narrow} onPress={() => choose(i)} />}</Joined>
              </SwipeRow>
            ))}
          </SwipeList>
          {!count && <Button kind="quiet" icon="plus" label="Add exercise" onPress={() => router.push('/add-exercise')} />}
        </Card>
      </Columns>
      )}
      <Sheet open={menu !== null} onClose={() => setMenu(null)} title={menu === 'exercise' && exercise ? exercise.name : menu === 'discard' ? 'Discard this workout?' : menu === 'end' ? `You trained for ${plural(Math.max(1, Math.round((now - began) / 60_000)), 'minute')}` : workout.title} detail={menu === 'discard' ? 'The sets you logged will be deleted.' : menu === 'end' ? 'What should go in your history?' : undefined}>
        {menu === 'discard' ? (
          <>
            <Button kind="danger" icon="trash" label="Discard" onPress={pick(discard)} />
            <Button kind="quiet" label="Keep going" onPress={() => setMenu(null)} />
          </>
        ) : menu === 'end' ? (
          <>
            {count > 0 && (doneSets
              ? <Choice main title={started === count ? `All ${plural(count, 'exercise')}` : `The ${started === 1 ? 'exercise' : `${started} exercises`} you did`} detail={`${plural(doneSets, 'set')} at the weights in your list`} onPress={pick(() => end())} />
              : <Choice main title={`All ${plural(count, 'exercise')}, as planned`} detail={`${plural(allSets, 'set')} at the weights in your list`} onPress={pick(() => end('all'))} />)}
            <Choice main={!count} title="Only the time" detail="Your weights stay as they were last time" onPress={pick(() => end('time'))} />
            <Button kind="quiet" label="Keep training" onPress={() => setMenu(null)} />
          </>
        ) : menu === 'exercise' && exercise ? (
          <View>
            <SheetRow ref={spot('swap')} first icon="swap" title="Swap for another" detail="If it’s busy or doesn’t suit you" onPress={pick(() => { setChosen(index); router.push({ pathname: '/add-exercise', params: { live: String(index), swap: exercise.id } }); })} />
            {!complete && index < count - 1 && <SheetRow ref={spot('later')} icon="down" title="Do it later" detail="Moves it to the end" onPress={pick(() => { postponeExercise(index); setChosen(index); setRest(null); })} />}
            <SheetRow icon="trash" title="Remove from this workout" onPress={pick(() => remove(index))} />
          </View>
        ) : (
          <View>
            {just
              ? <SheetRow first icon="list" title="Track my sets" detail="Bring back weights, reps and rest" onPress={pick(() => updateProfile({ justTrain: false }))} />
              : <SheetRow first icon="workout" title="Just train" detail="One clock, no sets to tick" onPress={pick(() => updateProfile({ justTrain: true }))} />}
            {count > 0 && <SheetRow icon="list" title="Save as a new routine" detail="With the exercises you have now" onPress={pick(saveRoutine)} />}
            {!just && <SheetRow icon={profile.hideEffort ? 'eye' : 'hide'} title={profile.hideEffort ? 'Show effort' : 'Hide effort'} detail={profile.hideEffort ? 'Rate how hard each set was' : 'If you’d rather not rate your sets'} onPress={pick(() => updateProfile({ hideEffort: !profile.hideEffort }))} />}
            {!just && <SheetRow icon={profile.muteRest ? 'sound' : 'mute'} title={profile.muteRest ? 'Turn on rest voice' : 'Turn off rest voice'} detail="Speaks at 10 seconds and at 1 second" onPress={pick(() => updateProfile({ muteRest: !profile.muteRest }))} />}
            <SheetRow icon="trash" title="Discard workout" onPress={() => setMenu('discard')} />
          </View>
        )}
      </Sheet>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={() => end()} title="Finish early?" message={`${plural(allSets - doneSets, 'set')} left. Exercises you haven’t started won’t be saved.`} action="Finish" />
    </Screen>
  );
}

/** The list as it will be once this exercise's next set is done. */
const withOneMore = (list: WorkoutExercise[], index: number) =>
  list.map((e, i) => {
    const next = e.sets.findIndex((s) => !s.done);
    return i === index ? { ...e, sets: e.sets.map((s, n) => (n === next ? { ...s, done: true } : s)) } : e;
  });

/** One exercise in the list: its picture, what to aim for, and how far you are. */
function Pick({ entry, chosen, next, narrow, onPress }: { narrow: boolean; entry: WorkoutExercise; chosen: boolean; next: boolean; onPress: () => void }) {
  const t = useTheme();
  const unit = useStore((s) => s.profile!.unit);
  const ex = getExercise(entry.exerciseId)!;
  const of = entry.sets.length;
  const done = entry.sets.filter((s) => s.done).length;
  const complete = done === of;
  const detail = setsLabel(ex, entry.sets, unit);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${ex.name}, ${detail}, ${complete ? 'done' : `${done} of ${plural(of, 'set')} done`}${next ? ', next' : ''}`} accessibilityState={{ selected: chosen }} onPress={onPress} style={[styles.pick, chosen && { backgroundColor: t.tint }]}>
      <View style={[styles.small, narrow && { width: 46, height: 28 }, complete && !chosen && { opacity: 0.55 }]}><Poster exercise={ex} compact /></View>
      <View style={{ flex: 1 }}>
        <T v="strong" tone={chosen ? 'soft' : complete ? 'body' : 'text'} numberOfLines={1} style={{ lineHeight: 20 }}>{ex.name}</T>
        <T v="small" tone={chosen ? 'body' : 'muted'} numberOfLines={1} style={{ fontSize: 12.5, lineHeight: 17 }}>{detail}</T>
      </View>
      {complete ? (
        <Icon name="check" size={20} color={t.accent} />
      ) : next && !done ? (
        <View style={[styles.next, { backgroundColor: t.raised }]}><T v="label" tone="body">Next</T></View>
      ) : of > 5 ? (
        <T v="small" tone="muted">{done}/{of}</T>
      ) : (
        <View style={{ flexDirection: 'row', gap: 3 }}>{entry.sets.map((s) => <View key={s.id} style={[styles.mark, { backgroundColor: s.done ? t.accent : '#4A4F5A' }]} />)}</View>
      )}
    </Pressable>
  );
}

/**
 * The sets under the picture. Kept in view, the card is as tall as its sets need. With more than fit, they scroll by
 * themselves under the picture, and the set that's up (`at`) is brought into view.
 */
function SetsPart({ keeps, at, of, guide, note, children }: { keeps: boolean; /** -1 when all are done. */ at: number; of: number; guide: ReactNode; note: ReactNode; children: ReactNode }) {
  const scroll = useRef<ScrollViewInstance>(null);
  const rows = useRef({ y: 0, height: 0, of: 0 });
  const view = useRef({ y: 0, height: 0 });
  const wanted = useRef<number | null>(null);
  const before = useRef(of);
  const guided = !!guide;
  const show = () => {
    const n = wanted.current;
    const { y, height, of: laidOut } = rows.current;
    // Wait until both are measured, with a set that was just added in place.
    if (n === null || !view.current.height || !height || laidOut !== of) return;
    wanted.current = null;
    const each = height / of;
    const top = y + each * n;
    const end = view.current.y + view.current.height;
    if (top >= view.current.y && top + each <= end) return;
    // Half of the next set shows, so it's clear there are more.
    scroll.current?.scrollTo({ y: Math.max(0, top + each * (n < of - 1 ? 1.5 : 1) - view.current.height) });
  };
  const want = (n: number) => {
    // Someone reading the steps shouldn't be moved away from them.
    if (guided || n < 0) return;
    wanted.current = n;
    show();
  };
  const go = useEffectEvent(want);
  useEffect(() => go(at), [at]);
  useEffect(() => {
    if (of > before.current) go(of - 1);
    before.current = of;
  }, [of]);
  if (!keeps) return <>{guide}{children}{note}</>;
  return (
    <ScrollView
      ref={scroll}
      onLayout={(e) => { view.current.height = e.nativeEvent.layout.height; want(at); }}
      onScroll={(e) => { view.current.y = e.nativeEvent.contentOffset.y; }}
      scrollEventThrottle={32}
      alwaysBounceVertical={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
      style={{ flexGrow: 0, flexShrink: 1 }}
      contentContainerStyle={{ gap: 6 }}>
      {guide}
      <View onLayout={(e) => { rows.current = { y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height, of }; show(); }}>{children}</View>
      {note}
    </ScrollView>
  );
}

/** What the video does when tapped. */
const guideLabel = (ex: Exercise, big: boolean) => `${ex.name}, ${big ? 'make the video smaller' : 'enlarge the video and show how to do it'}`;

/** Marks a video that can be made bigger or smaller. */
function GrowMark({ big }: { big: boolean }) {
  return <View pointerEvents="none" style={styles.grow}><Icon name={big ? 'shrink' : 'expand'} size={big ? 18 : 13} color="#F4F5F7" /></View>;
}

/** One exercise when you're just training: tick it off if you like, or tap its picture to see how to do it. */
function JustPick({ entry, guided, onGuide, onTick }: { entry: WorkoutExercise; guided: boolean; onGuide: () => void; onTick: (done: boolean) => void }) {
  const t = useTheme();
  const { height } = useLayout();
  const unit = useStore((s) => s.profile!.unit);
  const ex = getExercise(entry.exerciseId)!;
  const done = entry.sets.every((s) => s.done);
  const some = entry.sets.filter((s) => s.done).length;
  // Sets ticked before switching to one clock still count.
  const detail = some && !done ? `${some} of ${plural(entry.sets.length, 'set')} done` : setsLabel(ex, entry.sets, unit);
  return (
    <View style={{ paddingHorizontal: 6 }}>
      <View style={styles.just}>
        {!guided && (
          <Pressable accessibilityRole="button" accessibilityLabel={guideLabel(ex, false)} accessibilityState={{ expanded: false }} onPress={onGuide} hitSlop={6} style={[styles.small, done && { opacity: 0.55 }]}><Poster exercise={ex} compact /></Pressable>
        )}
        <Pressable accessibilityRole="checkbox" accessibilityLabel={`${ex.name}, ${detail}`} accessibilityState={{ checked: done }} aria-checked={done} onPress={() => { onTick(!done); if (!done && Platform.OS !== 'web') void Haptics.selectionAsync(); }} style={({ pressed }) => [styles.justTick, { opacity: pressed ? 0.7 : 1 }]}>
          <View style={{ flex: 1 }}>
            <T v="strong" tone={done ? 'body' : 'text'} numberOfLines={1} style={{ lineHeight: 20 }}>{ex.name}</T>
            <T v="small" tone="muted" numberOfLines={1} style={{ fontSize: 12.5, lineHeight: 17 }}>{detail}</T>
          </View>
          <View style={[styles.circle, { borderColor: done ? t.accent : '#5A606C' }, done && { backgroundColor: t.accent }]}>{done && <Icon name="check" size={16} color={t.onAccent} />}</View>
        </Pressable>
      </View>
      {guided && (
        <View style={{ gap: 8, paddingBottom: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={guideLabel(ex, true)} accessibilityState={{ expanded: true }} onPress={onGuide} style={[styles.thumb, { width: '100%', maxWidth: height * 0.5 * CLIP, alignSelf: 'center' }]}>
            <MovingPoster exercise={ex} whole asked />
            <GrowMark big />
          </Pressable>
          <FormGuide exercise={ex} />
        </View>
      )}
    </View>
  );
}

/** One way to save a workout that was just trained. */
function Choice({ title, detail, main, onPress }: { title: string; detail: string; main?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.choice, { backgroundColor: main ? t.accent : t.raised, opacity: pressed ? 0.8 : 1 }]}>
      <T v="strong" tone={main ? 'onAccent' : 'text'} style={{ fontSize: 16, lineHeight: 22 }}>{title}</T>
      <T v="small" tone={main ? 'onAccent' : 'body'}>{detail}</T>
    </Pressable>
  );
}

/** What you need mid-set, above the big timer: the move, and where you are in it. Tapping the video swaps the sets for the form guide. */
function Focus({ exercise, sets, timedId, onEdit, guided, onGuide }: { exercise: Exercise; sets: SetEntry[]; timedId?: string; onEdit: () => void; guided: boolean; onGuide: () => void }) {
  const t = useTheme();
  const { height } = useLayout();
  const unit = useStore((s) => s.profile!.unit);
  const still = useStore((s) => s.restEndsAt !== null || s.pausedAt !== null);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${exercise.name}, ${guided ? 'hide' : 'show'} how to do it`} accessibilityState={{ expanded: guided }} onPress={onGuide} style={[styles.hero, { height: Math.max(92, height * 0.6 - 308) }]}>
        <MovingPoster exercise={exercise} whole paused={still} asked={guided} />
      </Pressable>
      <View>
        <T v="title" header style={{ fontSize: 26, lineHeight: 31 }}>{exercise.name}</T>
        <T v="small" tone="soft">{exercise.muscles.map((m) => m.name).join(', ')}</T>
      </View>
      {guided ? <FormGuide exercise={exercise} /> : <View style={styles.tiles}>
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
      </View>}
    </>
  );
}

/** The shape of the clips. */
const CLIP = 720 / 428;

const styles = StyleSheet.create({
  // On the glow, black drops out of the picture. Where that isn't supported it stays a rounded card.
  hero: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#000', mixBlendMode: 'screen' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: '30%', minHeight: 84, borderRadius: 18, borderWidth: 2, overflow: 'hidden', paddingHorizontal: 11, paddingVertical: 9, justifyContent: 'space-between' },
  // The shape of the clips, so someone lying down fits from head to feet.
  thumb: { width: 148, aspectRatio: CLIP, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000' },
  current: { padding: 10, gap: 6, borderRadius: 22 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  topBig: { gap: 10 },
  grow: { position: 'absolute', right: 6, bottom: 6, padding: 5, borderRadius: 9, backgroundColor: 'rgba(7,8,10,0.7)' },
  just: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10 },
  justTick: { flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 4 },
  circle: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  choice: { borderRadius: 18, paddingHorizontal: 16, paddingVertical: 11, minHeight: 66, justifyContent: 'center' },
  more: { width: 28, height: 22, alignItems: 'flex-end', justifyContent: 'center' },
  sets: { justifyContent: 'space-between', borderRadius: 12, borderWidth: 0 },
  list: { paddingVertical: 6, paddingHorizontal: 5, gap: 2, borderRadius: 22 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4 },
  pick: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingLeft: 6, paddingRight: 10, paddingVertical: 4 },
  small: { width: 62, height: 37, borderRadius: 9, overflow: 'hidden', backgroundColor: '#000' },
  next: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  mark: { width: 12, height: 6, borderRadius: 3 },
});
