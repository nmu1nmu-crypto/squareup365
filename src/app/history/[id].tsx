import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SetTable } from '@/components/set-table';
import { Button, Card, Confirm, Row, Screen, T } from '@/components/ui';
import { getExercise } from '@/data/exercises';
import { clock, longDate, plural, volume } from '@/lib/format';
import { useLayout } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { workoutVolume } from '@/lib/training';

/** Summary after finishing, and the editor for past workouts. */
export default function WorkoutDetail() {
  const { id, done } = useLocalSearchParams<{ id: string; done?: string }>();
  const { two } = useLayout();
  const workout = useStore((s) => s.workouts.find((w) => w.id === id && !w.deletedAt));
  const unit = useStore((s) => s.profile!.unit);
  const [asking, setAsking] = useState(false);
  if (!workout) return <Redirect href="/stats" />;
  const sets = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

  return (
    <Screen>
      <View>
        <T v="small" tone="muted">{longDate(workout.finishedAt!)}</T>
        <T v="title" header>{done ? 'Workout done' : workout.title}</T>
      </View>
      <Row style={{ alignItems: 'stretch' }}>
        <Card style={{ flex: 1, gap: 2, padding: 14 }}><T v="small" tone="muted">Time</T><T v="number">{clock(workout.finishedAt! - workout.startedAt)}</T></Card>
        <Card style={{ flex: 1, gap: 2, padding: 14 }}><T v="small" tone="muted">Volume</T><T v="number">{volume(workoutVolume(workout), unit)}</T></Card>
        <Card style={{ flex: 1, gap: 2, padding: 14 }}><T v="small" tone="muted">Logged</T><T v="number">{plural(sets, 'set')}</T></Card>
      </Row>
      <T v="small" tone="muted">Something wrong? Edit any set below and your stats update.</T>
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
      {done && <Button label="Done" onPress={() => router.dismissTo('/')} />}
      <Button kind="danger" icon="trash" label="Delete workout" onPress={() => setAsking(true)} />
      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={() => {
          useStore.getState().deleteWorkout(workout.id);
        }}
        title="Delete this workout?"
        message="It will be removed from your history and stats."
        action="Delete"
      />
    </Screen>
  );
}
