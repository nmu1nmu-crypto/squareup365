import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Demo, MuscleMap, TempoGuide } from '@/components/demo';
import { Button, Card, Chip, Columns, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, EXERCISES, getExercise } from '@/data/exercises';
import { loadLabel, shortDate } from '@/lib/format';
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
  const [tab, setTab] = useState<'muscles' | 'cues'>('muscles');

  if (!exercise) return <Redirect href="/exercises" />;
  if (isLocked(exercise, EXERCISES.indexOf(exercise), entitlement)) return <Redirect href="/premium" />;

  const last = historyFor(exercise.id, workouts)[0];
  const next = suggest(exercise, targetReps(exercise, profile.goal), workouts, profile.place);
  const lastSets = last?.entry.sets.filter((s) => s.done);

  return (
    <Screen>
      <Stack.Screen options={{ title: exercise.name }} />
      <Columns>
        <>
          <Demo exercise={exercise} />
          <View style={{ gap: 4 }}>
            <T v="title" header>{exercise.name}</T>
            <T v="small" tone="muted">{BODY_PART_LABEL[exercise.bodyPart]} · {exercise.level} · {exercise.equipment}</T>
          </View>
          <TempoGuide exercise={exercise} />
        </>
        <>
          <Segmented label="Details" value={tab} onChange={setTab} options={[{ value: 'muscles', label: 'Muscles worked' }, { value: 'cues', label: 'Form cues' }]} />
          <Card>
            {tab === 'muscles' ? (
              <MuscleMap exercise={exercise} />
            ) : (
              exercise.cues.map((cue, i) => (
                <View key={cue} style={{ flexDirection: 'row', gap: 12 }}>
                  <T v="strong" tone="accent" style={{ width: 16 }}>{i + 1}</T>
                  <T style={{ flex: 1 }}>{cue}</T>
                </View>
              ))
            )}
          </Card>
          <Card>
            <Row>
              <T v="strong">{last ? 'Last time' : 'Your first set'}</T>
              {last && <T v="small" tone="muted">{shortDate(last.at)}</T>}
            </Row>
            {lastSets && <T>{lastSets.map((s) => (s.kg ? `${s.reps} × ${loadLabel(exercise, s.kg, profile.unit)}` : `${s.reps} reps`)).join(', ')}</T>}
            <View style={{ flexDirection: 'row' }}>
              <Chip label={`Next: ${next.reps} reps · ${loadLabel(exercise, next.kg, profile.unit)}`} />
            </View>
            <T v="small" tone="muted">{next.reason}</T>
            {active && !active.exercises.some((e) => e.exerciseId === exercise.id) && (
              <Button kind="quiet" icon="plus" label="Add to current workout" onPress={() => { useStore.getState().addExercise(exercise.id); router.dismissTo('/workout'); }} />
            )}
          </Card>
        </>
      </Columns>
    </Screen>
  );
}
