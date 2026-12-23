import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { TrendChart } from '@/components/charts';
import { Demo, MuscleMap, TempoGuide } from '@/components/demo';
import { BackCareNote } from '@/components/back-care';
import { Button, Card, Chip, Columns, Row, Screen, Segmented, T } from '@/components/ui';
import { AddToRoutineSheet } from '@/components/week-sheets';
import { BODY_PART_LABEL, EXERCISES, getExercise } from '@/data/exercises';
import { amount, loadLabel, shortDate, weight } from '@/lib/format';
import { exerciseTrend } from '@/lib/progress';
import { isLocked, useEntitlement } from '@/lib/premium';
import { useStore } from '@/lib/store';
import { historyFor, suggest, targetReps } from '@/lib/training';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = getExercise(id);
  const profile = useStore((s) => s.profile)!;
  const workouts = useStore((s) => s.workouts);
  const active = useStore((s) => s.active);
  const entitlement = useEntitlement();
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<'muscles' | 'cues'>('muscles');

  if (!exercise) return <Redirect href="/exercises" />;
  if (!exercise.custom && isLocked(exercise, EXERCISES.indexOf(exercise), entitlement)) return <Redirect href="/premium" />;

  const trend = exerciseTrend(exercise.id, workouts);
  const last = historyFor(exercise.id, workouts)[0];
  const next = suggest(exercise, targetReps(exercise, profile.goal), workouts, profile);
  const lastSets = last?.entry.sets.filter((s) => s.done);

  return (
    <Screen>
      <Stack.Screen options={{ title: exercise.name }} />
      <Columns>
        <>
          <Demo exercise={exercise} />
          <View style={{ gap: 4 }}>
            <T v="title" header>{exercise.name}</T>
            <T v="small" tone="muted">{BODY_PART_LABEL[exercise.bodyPart]} · {exercise.custom ? 'Yours' : exercise.level} · {exercise.equipment}</T>
          </View>
          {exercise.custom ? <Button kind="quiet" icon="edit" label="Edit exercise" onPress={() => router.push({ pathname: '/custom-exercise', params: { id: exercise.id } })} /> : !exercise.timed && <TempoGuide exercise={exercise} />}
          {exercise.backCare && <BackCareNote />}
        </>
        <>
          <Segmented label="Details" value={tab} onChange={setTab} options={[{ value: 'muscles', label: 'Muscles worked' }, { value: 'cues', label: exercise.custom ? 'Notes' : 'Form cues' }]} />
          <Card>
            {tab === 'muscles' ? (
              <MuscleMap exercise={exercise} />
            ) : !exercise.cues.length ? (
              <T v="small" tone="muted">No notes yet. Tap Edit exercise to add some.</T>
            ) : (
              exercise.cues.map((cue, i) => (
                <View key={cue} style={{ flexDirection: 'row', gap: 12 }}>
                  <T v="strong" tone="accent" style={{ width: 16 }}>{i + 1}</T>
                  <T style={{ flex: 1 }}>{cue}</T>
                </View>
              ))
            )}
          </Card>
          {trend.length > 0 && (
            <Card>
              <T v="strong">{exercise.timed ? 'Longest set' : exercise.load === 'bodyweight' ? 'Most reps in a set' : 'Estimated one-rep max'}</T>
              <TrendChart points={trend} format={(v) => (exercise.load === 'bodyweight' ? amount(exercise, v) : weight(v, profile.unit))} label={`${exercise.name} progress`} />
            </Card>
          )}
          <Card>
            <Row>
              <T v="strong">{last ? 'Last time' : 'Your first set'}</T>
              {last && <T v="small" tone="muted">{shortDate(last.at)}</T>}
            </Row>
            {lastSets && <T>{lastSets.map((s) => (s.kg ? `${s.reps} × ${loadLabel(exercise, s.kg, profile.unit)}` : amount(exercise, s.reps))).join(', ')}</T>}
            <View style={{ flexDirection: 'row' }}>
              <Chip label={`Next: ${amount(exercise, next.reps)}${exercise.perSide ? ' a side' : ''} · ${loadLabel(exercise, next.kg, profile.unit)}`} />
            </View>
            <T v="small" tone="muted">{next.reason}</T>
            {active && !active.exercises.some((e) => e.exerciseId === exercise.id) && (
              <Button kind="quiet" icon="plus" label="Add to current workout" onPress={() => { useStore.getState().addExercise(exercise.id); router.dismissTo('/'); }} />
            )}
            <Button kind="quiet" icon="list" label="Add to a routine" onPress={() => setAdding(true)} />
          </Card>
        </>
      </Columns>
      <AddToRoutineSheet exerciseId={exercise.id} open={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}
