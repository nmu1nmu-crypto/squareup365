import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Poster } from '@/components/demo';
import { SetTable } from '@/components/set-table';
import { Button, Card, Columns, Confirm, IconButton, Row, Screen, T } from '@/components/ui';
import { getExercise } from '@/data/exercises';
import { clock, plural } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { nextSession, suggest } from '@/lib/training';
import type { Workout } from '@/lib/types';

export default function WorkoutTab() {
  const active = useStore((s) => s.active);
  return active ? <Live key={active.id} workout={active} /> : <Idle />;
}

function Idle() {
  const plan = useStore((s) => s.plan)!;
  const workouts = useStore((s) => s.workouts);
  const { start } = useStore.getState();
  const next = nextSession(plan, workouts).index;
  return (
    <Screen tab>
      <T v="title" header>Workout</T>
      <T>Start your next session, or pick another one from this week’s plan.</T>
      {plan.sessions.map((s, i) => (
        <Card key={s.title} tinted={i === next}>
          <Row>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="heading" header>{s.title}</T>
              <T v="small" tone="muted">{s.items.map((x) => getExercise(x.exerciseId)!.name).join(', ')}</T>
            </View>
          </Row>
          <Button kind={i === next ? 'primary' : 'quiet'} icon="play" label={i === next ? 'Start next session' : `Start ${s.title}`} onPress={() => start(s)} />
        </Card>
      ))}
    </Screen>
  );
}

function Live({ workout }: { workout: Workout }) {
  useKeepAwake();
  const t = useTheme();
  const now = useNow(1000);
  const restEndsAt = useStore((s) => s.restEndsAt);
  const workouts = useStore((s) => s.workouts);
  const { finish, discard, setRest, removeExercise } = useStore.getState();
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
  const rest = restEndsAt ? restEndsAt - now : 0;

  // Newly added exercises open straight away.
  const previousCount = useRef(count);
  useEffect(() => {
    if (count > previousCount.current) setChosen(count - 1);
    previousCount.current = count;
  }, [count]);

  const end = () => {
    const saved = finish();
    if (saved) router.push({ pathname: '/history/[id]', params: { id: saved.id, done: '1' } });
  };

  return (
    <Screen tab>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="small" tone="muted">{workout.title}</T>
          <T v="title" header>{clock(now - workout.startedAt)}</T>
        </View>
        <IconButton icon="trash" label="Discard workout" onPress={() => setAsking('discard')} />
        <Button label="Finish" disabled={!doneSets} onPress={() => (doneSets < allSets ? setAsking('finish') : end())} style={{ minHeight: 46 }} />
      </Row>
      <Columns>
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
          {rest > 0 && (
            <Card tinted>
              <Row>
                <View>
                  <T v="small" tone="soft">Rest</T>
                  <T v="title">{clock(rest + 999)}</T>
                </View>
                <Row>
                  <Button kind="quiet" label="+30s" onPress={() => setRest(restEndsAt! + 30_000)} style={{ minHeight: 46 }} />
                  <Button kind="quiet" label="Skip" onPress={() => setRest(null)} style={{ minHeight: 46 }} />
                </Row>
              </Row>
            </Card>
          )}
          {exercise && (
            <Card>
              <T v="strong">Coach</T>
              <T v="small">{complete ? 'All sets done. Rate the effort on each one so I can set next time’s weight.' : suggest(exercise, entry.targetReps, workouts, workout.place).reason}</T>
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
      <Confirm open={asking === 'discard'} onClose={() => setAsking(null)} onConfirm={discard} title="Discard this workout?" message="The sets you logged will be deleted." action="Discard" />
      <Confirm open={asking === 'finish'} onClose={() => setAsking(null)} onConfirm={end} title="Finish early?" message={`${plural(allSets - doneSets, 'set')} left. Exercises you haven’t started won’t be saved.`} action="Finish" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 112, height: 92, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000' },
  pick: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
});
