import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Poster } from '@/components/demo';
import { NewRoutineSheet } from '@/components/new-routine-sheet';
import { SetTable } from '@/components/set-table';
import { SetTimer, useBigTimer } from '@/components/set-timer';
import { DashRing } from '@/components/charts';
import { Icon } from '@/components/icon';
import { BodyMap } from '@/components/body-map';
import { Button, Card, Columns, Confirm, IconButton, LinkRow, Row, Screen, T } from '@/components/ui';
import { getExercise, type Exercise } from '@/data/exercises';
import { READY_ROUTINES } from '@/data/routines';
import { amount, clock, plural, weightNumber } from '@/lib/format';
import { saveToHealth } from '@/lib/health';
import { useLayout, useNow } from '@/lib/hooks';
import { DEFAULT_REST } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { partLevels, TRAINER_NAME } from '@/lib/trainer';
import { estimateMinutes, nextSession, suggest, timedReps } from '@/lib/training';
import type { SetEntry, Workout } from '@/lib/types';

/** A rest nobody came back from stops counting after this long. */
const REST_LAPSES = 5 * 60_000;

export default function WorkoutTab() {
  const active = useStore((s) => s.active);
  return active ? <Live key={active.id} workout={active} /> : <Idle />;
}

function Idle() {
  const t = useTheme();
  const { two, wide } = useLayout();
  // Two narrow columns, as on an open foldable, have no room for the figures.
  const stacked = two && !wide;
  const [adding, setAdding] = useState(false);
  const plan = useStore((s) => s.plan)!;
  const workouts = useStore((s) => s.workouts);
  const allRoutines = useStore((s) => s.routines);
  const { start } = useStore.getState();
  const next = nextSession(plan, workouts).index;
  const routines = allRoutines.filter((r) => !r.deletedAt);
  const about = (items: { exerciseId: string }[], minutes: number) => `${plural(items.length, 'exercise')} · about ${minutes} min`;

  return (
    <Screen tab>
      <Row>
        <T v="title" header style={{ flex: 1 }}>Workout</T>
        <Pressable accessibilityRole="button" accessibilityLabel="New routine" onPress={() => setAdding(true)} style={({ pressed }) => [styles.add, { backgroundColor: t.accent, opacity: pressed ? 0.8 : 1 }]}>
          <Icon name="plus" size={24} color={t.onAccent} />
        </Pressable>
      </Row>
      <NewRoutineSheet open={adding} onClose={() => setAdding(false)} />
      <Columns>
        <>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            {!stacked && (
              <DashRing size={84} fraction={1} dashes={16} stroke={5} round color={t.accent} track={t.raised}>
                <Icon name="spark" size={30} color={t.accent} />
              </DashRing>
            )}
            <View style={{ flex: 1, gap: 10, alignItems: 'flex-start' }}>
              <View style={{ gap: 2 }}>
                <T v="heading" header>{TRAINER_NAME}</T>
                <T v="small">Pick muscles and a time, and get a session made for today.</T>
              </View>
              <Button label="Build me a session" onPress={() => router.push('/trainer')} style={{ minHeight: 46, borderRadius: 23 }} />
            </View>
          </Card>
          <Row>
            <T v="heading" header style={{ flex: 1 }}>This week’s plan</T>
            <Button kind="quiet" label="Change" onPress={() => router.push('/plan')} style={{ minHeight: 44 }} />
          </Row>
          <View>
            {plan.sessions.map((s, i) => {
              const up = i === next;
              const last = i === plan.sessions.length - 1;
              return (
                <View key={s.title} style={{ flexDirection: 'row', gap: 12, paddingBottom: last ? 0 : 12 }}>
                  <View style={{ width: 20, justifyContent: 'center' }}>
                    {/* Reaches past the gap, so the line joins up from one session to the next. */}
                    <View style={[styles.link, { backgroundColor: t.raised, top: i ? 0 : '50%', bottom: last ? '50%' : -12 }]} />
                    <View style={[styles.node, { backgroundColor: up ? t.accent : t.bg, borderColor: up ? t.accent : t.muted }]} />
                  </View>
                  <Card style={[styles.session, up && { borderColor: t.accent, borderWidth: 2 }]}>
                    {!up && !stacked && <BodyMap levels={partLevels(s.items)} height={68} />}
                    <View style={{ flex: 1, gap: 2, alignItems: 'flex-start' }}>
                      {up && <T v="small" tone="soft">Up next</T>}
                      <T v={up ? 'title' : 'strong'} style={up && { fontSize: 24, lineHeight: 29 }}>{s.title}</T>
                      <T v="small">{plural(s.items.length, 'exercise')}, {estimateMinutes(s.items)} min</T>
                      {up && <Button icon="play" label="Start" onPress={() => start(s)} style={{ minHeight: 46, borderRadius: 23, marginTop: 8 }} />}
                    </View>
                    {up ? !stacked && <BodyMap levels={partLevels(s.items)} height={126} /> : (
                      <Pressable accessibilityRole="button" accessibilityLabel={`Start ${s.title}`} onPress={() => start(s)} style={({ pressed }) => [styles.play, { backgroundColor: t.raised, opacity: pressed ? 0.7 : 1 }]}>
                        <Icon name="play" size={18} color={t.text} />
                      </Pressable>
                    )}
                  </Card>
                </View>
              );
            })}
          </View>
        </>
        <>
          <T v="heading" header>Your routines</T>
          <Card style={{ paddingVertical: 6, gap: 4 }}>
            {!routines.length && <T v="small" style={{ paddingVertical: 10 }}>Make your own, or open a ready-made one below and add it to yours.</T>}
            {routines.map((r) => <LinkRow key={r.id} title={r.title.trim() || 'My routine'} detail={r.items.length ? about(r.items, estimateMinutes(r.items, r.restSeconds)) : 'No exercises yet'} onPress={() => router.push({ pathname: '/routine/[id]', params: { id: r.id } })} />)}
            <LinkRow icon="share" title="Add a shared routine" onPress={() => router.push('/shared')} />
          </Card>
          <T v="heading" header>Ready-made</T>
          <View style={styles.ready}>
            {READY_ROUTINES.map((r) => (
              <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/ready/[id]', params: { id: r.id } })} style={({ pressed }) => ({ width: stacked ? '100%' : '50%', padding: 6, opacity: pressed ? 0.8 : 1 })}>
                <Card style={{ flex: 1, padding: 14, gap: 10, backgroundColor: '#000' }}>
                  <BodyMap levels={partLevels(r.items)} height={104} />
                  <View>
                    <T v="strong">{r.title}</T>
                    <T v="small">{r.level}, {estimateMinutes(r.items, r.restSeconds)} min</T>
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        </>
      </Columns>
    </Screen>
  );
}

function Live({ workout }: { workout: Workout }) {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const t = useTheme();
  const now = useNow(1000);
  const restEndsAt = useStore((s) => s.restEndsAt);
  const workouts = useStore((s) => s.workouts);
  const profile = useStore((s) => s.profile)!;
  const running = useStore((s) => s.running);
  const { two } = useLayout();
  const focus = useBigTimer() && !two;
  const { finish, discard, setRest, removeExercise, editSet, startSet, startRest, setTimer } = useStore.getState();
  const [chosen, setChosen] = useState<number | null>(null);
  const [asking, setAsking] = useState<'discard' | 'finish' | null>(null);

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
  useEffect(() => {
    if (count > previousCount.current) setChosen(count - 1);
    previousCount.current = count;
  }, [count]);

  const end = () => {
    const saved = finish();
    if (saved && useStore.getState().health) void saveToHealth(saved).catch(() => undefined);
    if (saved) router.push({ pathname: '/history/[id]', params: { id: saved.id, done: '1' } });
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
        {!focus && <IconButton icon="trash" label="Discard workout" onPress={() => setAsking('discard')} />}
        <Button label="Finish" disabled={!doneSets} onPress={() => (doneSets < allSets ? setAsking('finish') : end())} style={{ minHeight: 46 }} />
      </Row>
      {focus && exercise ? (
        <Focus exercise={exercise} sets={entry.sets} timedId={timed?.s.id} onEdit={() => setTimer({ timerSmall: true })} />
      ) : (
      <Columns lead>
        <>
          {exercise && (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={`${exercise.name}, open demo and form cues`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })}>
                <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 }}>
                  <View style={styles.thumb}><Poster exercise={exercise} compact /></View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <T v="heading">{exercise.name}</T>
                    <T v="small" tone="soft">{exercise.muscles.map((m) => m.name).join(' · ')}</T>
                    <T v="small" tone="muted">Tap for demo and form cues</T>
                  </View>
                </Card>
              </Pressable>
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
          {workout.exercises.map((e, i) => {
            const ex = getExercise(e.exerciseId)!;
            const done = e.sets.filter((s) => s.done).length;
            return (
              <Row key={`${e.exerciseId}-${i}`} style={{ gap: 6 }}>
                <Pressable accessibilityRole="button" accessibilityState={{ selected: i === index }} onPress={() => setChosen(i)} style={[styles.pick, { backgroundColor: i === index ? t.tint : 'transparent' }]}>
                  <T v="strong" tone={i === index ? 'soft' : 'text'} style={{ flex: 1 }}>{ex.name}</T>
                  <T v="small" tone={done === e.sets.length ? 'accent' : 'muted'}>{done}/{e.sets.length}</T>
                </Pressable>
                {i === index && done === 0 && count > 1 && <IconButton icon="close" label={`Remove ${ex.name}`} onPress={() => { removeExercise(i); setChosen(null); }} />}
              </Row>
            );
          })}
          <Button kind="quiet" icon="plus" label="Add exercise" onPress={() => router.push('/add-exercise')} style={{ marginTop: 8 }} />
        </Card>
      </Columns>
      )}
      <Confirm open={asking === 'discard'} onClose={() => setAsking(null)} onConfirm={discard} title="Discard this workout?" message="The sets you logged will be deleted." action="Discard" />
      <Confirm open={asking === 'finish'} onClose={() => setAsking(null)} onConfirm={end} title="Finish early?" message={`${plural(allSets - doneSets, 'set')} left. Exercises you haven’t started won’t be saved.`} action="Finish" />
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
        <Poster exercise={exercise} whole />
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
  add: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  // On the glow, black drops out of the picture. Where that isn't supported it stays a rounded card.
  hero: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#000', mixBlendMode: 'screen' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: '30%', minHeight: 84, borderRadius: 18, borderWidth: 2, overflow: 'hidden', paddingHorizontal: 11, paddingVertical: 9, justifyContent: 'space-between' },
  thumb: { width: 112, height: 92, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000' },
  link: { position: 'absolute', left: 9, width: 2 },
  node: { width: 20, height: 20, borderRadius: 6, borderWidth: 2 },
  session: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#000' },
  play: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  ready: { flexDirection: 'row', flexWrap: 'wrap', margin: -6 },
  pick: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
});
