import AsyncStorage from '@react-native-async-storage/async-storage';
import { workoutsCsv } from '@/lib/export';
import { weekSummary } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { finished } from '@/lib/training';
import type { Profile } from '@/lib/types';

const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 1 };
const s = () => useStore.getState();
const done = () => s().active!.exercises.map((e) => e.sets.filter((x) => x.done).length);

beforeEach(() => {
  s().reset();
  useStore.setState({ profile });
  s().start({ title: 'Legs', items: [{ exerciseId: 'goblet-squat', sets: 3, reps: 10 }, { exerciseId: 'push-up', sets: 2, reps: 10 }] });
});

describe('just training', () => {
  it('ticks a whole exercise, and unticks it', () => {
    s().tickExercise(1, true);
    expect(done()).toEqual([0, 2]);
    s().tickExercise(1, false);
    expect(done()).toEqual([0, 0]);
  });
  it('saves only the exercises that were ticked', () => {
    s().tickExercise(1, true);
    expect(s().finish()!.exercises.map((e) => e.exerciseId)).toEqual(['push-up']);
    expect(s().active).toBeNull();
  });
  it('saves everything as planned', () => {
    const saved = s().finish('all')!;
    expect(saved.exercises.map((e) => e.sets.filter((x) => x.done).length)).toEqual([3, 2]);
    expect(saved.exercises.flatMap((e) => e.sets).some((x) => 'old' in x)).toBe(false);
  });
  it('saves only the time, which counts as a workout and leaves the numbers alone', () => {
    s().tickExercise(0, true);
    const saved = s().finish('time')!;
    expect(saved.exercises).toEqual([]);
    expect(finished(s().workouts)).toHaveLength(1);
    expect(weekSummary(s().workouts)).toMatchObject({ count: 1, sets: 0, volume: 0 });
    expect(workoutsCsv(s().workouts, 'kg')).toContain(',Legs,"Time only, 0 min",');
  });
  it('still saves nothing the usual way when no set is done', () => {
    expect(s().finish()).toBeNull();
    expect(s().active).not.toBeNull();
  });
});

it('keeps the list on screen for people who had the big timer', async () => {
  await AsyncStorage.setItem('squareup365', JSON.stringify({ version: 2, state: { profile: { ...profile, theme: 'ember' }, timerSmall: false, workouts: [] } }));
  await useStore.persist.rehydrate();
  expect(s().timerSmall).toBe(true);
  expect(s().profile!.theme).toBe('ember');
  s().setTimer({ timerSmall: false });
  await useStore.persist.rehydrate();
  expect(s().timerSmall).toBe(false);
});
