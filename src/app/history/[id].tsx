import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SetTable } from '@/components/set-table';
import { HealthMore } from '@/components/health-more';
import { Button, Card, Confirm, Row, Screen, T } from '@/components/ui';
import { Icon } from '@/components/icon';
import { getExercise } from '@/data/exercises';
import { bestLabel, clock, longDate, plural, volume } from '@/lib/format';
import { useWorkoutStats } from '@/lib/health-sync';
import { useLayout } from '@/lib/hooks';
import { earnedIn } from '@/lib/progress';
import { goalsOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { workoutVolume } from '@/lib/training';

/** Summary after finishing, and the editor for past workouts. */
export default function WorkoutDetail() {
  const { id, done } = useLocalSearchParams<{ id: string; done?: string }>();
  const { two } = useLayout();
  const workout = useStore((s) => s.workouts.find((w) => w.id === id && !w.deletedAt));
  const t = useTheme();
  const workouts = useStore((s) => s.workouts);
  const profile = useStore((s) => s.profile)!;
  const { unit } = profile;
  const [asking, setAsking] = useState(false);
  if (!workout) return <Redirect href="/stats" />;
  const earned = earnedIn(workout, workouts, goalsOf(profile).week);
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
      <Effort from={workout.startedAt} to={workout.finishedAt!} />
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

/** What a watch or heart rate strap measured during the workout. Nothing is shown when nothing was measured. */
function Effort({ from, to }: { from: number; to: number }) {
  const stats = useWorkoutStats(from, to);
  return (
    <>
      {stats && (
        <Card>
          <Row>
            <T style={{ flex: 1 }}>Average heart rate</T>
            <T v="strong">{Math.round(stats.average)} bpm</T>
          </Row>
          <Row>
            <T style={{ flex: 1 }}>Highest heart rate</T>
            <T v="strong">{Math.round(stats.highest)} bpm</T>
          </Row>
          {stats.kcal !== null && (
            <Row>
              <T style={{ flex: 1 }}>Active calories</T>
              <T v="strong">{Math.round(stats.kcal)} kcal</T>
            </Row>
          )}
          <T v="small" tone="muted">From Apple Health. It stays on this device.</T>
        </Card>
      )}
      <HealthMore text="Share heart rate and calories to see them here when you train with a watch." />
    </>
  );
}
