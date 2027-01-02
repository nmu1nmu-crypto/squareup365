import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStore } from '@/lib/store';
import type { PlanItem, Profile, Routine, Workout } from '@/lib/types';

const list = (...x: [string, number][]): PlanItem[] => x.map(([exerciseId, reps]) => ({ exerciseId, sets: 3, reps }));
const reps = (items: PlanItem[]) => items.map((i) => i.reps);
const old = list(['plank', 30], ['superman', 6], ['side-plank', 10], ['childs-pose', 30], ['hyperextension', 10]);
const mine: Routine = { id: 'mine', title: 'Back care', items: old, restSeconds: 60, updatedAt: 100 };
const workout: Workout = { id: 'w', title: 'Back care', place: 'gym', startedAt: 1, finishedAt: 2, updatedAt: 50, exercises: [{ exerciseId: 'superman', targetReps: 6, sets: [{ id: 's', kg: 0, reps: 6, rpe: 8, done: true }] }] };
const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 10, week: { days: ['mine', null, null, null, null, null, null], madeAt: 1, turn: { '0': { routineId: 'mine', items: old } } } };
const s = () => useStore.getState();

it('moves saved routines to the new amounts once', async () => {
  const routines: Routine[] = [
    mine,
    { ...mine, id: 'chosen', items: list(['plank', 45], ['bench-press', 8]) },
    { ...mine, id: 'ready', readyId: 'core-hold', from: 'ready', items: list(['plank', 30], ['superman', 5]) },
    { ...mine, id: 'made', from: 'setup', madeAt: 100 },
  ];
  await AsyncStorage.setItem('squareup365', JSON.stringify({ version: 3, state: { profile, routines, active: { ...workout, id: 'a', finishedAt: null }, workouts: [workout], lastSyncedAt: 999 } }));
  await useStore.persist.rehydrate();
  const [a, chosen, ready, made] = s().routines;
  expect(reps(a.items)).toEqual([60, 30, 30, 15, 10]);
  expect(chosen).toEqual(routines[1]);
  // A ready-made routine keeps the time written for its level.
  expect(reps(ready.items)).toEqual([30, 30]);
  expect(made.madeAt).toBe(made.updatedAt);
  expect(reps(s().profile!.week!.turn!['0'].items!)).toEqual([60, 30, 30, 15, 10]);
  // Six reps of 2 seconds were 12 seconds of holding.
  for (const w of [s().workouts[0], s().active!]) expect(w.exercises[0]).toMatchObject({ targetReps: 12, sets: [{ reps: 12 }] });
  // A newer edit on another device still wins, and the change is uploaded.
  expect([a.updatedAt, s().workouts[0].updatedAt, s().lastSyncedAt]).toEqual([101, 51, 0]);

  const before = JSON.stringify([s().routines, s().workouts]);
  await useStore.persist.rehydrate();
  expect(JSON.stringify([s().routines, s().workouts])).toBe(before);
});
