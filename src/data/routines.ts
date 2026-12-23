import type { PlanItem } from '@/lib/types';

export type ReadyGroup = 'full' | 'upper' | 'legs' | 'core';
export type ReadyRoutine = { id: string; group: ReadyGroup; title: string; note: string; level: 'Beginner' | 'Intermediate'; often: string; restSeconds: number; items: PlanItem[] };

const items = (...list: [string, number, number][]): PlanItem[] => list.map(([exerciseId, sets, reps]) => ({ exerciseId, sets, reps }));

/** Ready-made workouts, put together from the app's own library. */
export const READY_ROUTINES: ReadyRoutine[] = [
  { id: 'quick-full', group: 'full', title: 'Quick full body', note: 'Four moves that cover the big muscles when time is short.', level: 'Beginner', often: '2 or 3 times a week', restSeconds: 60, items: items(['goblet-squat', 2, 12], ['push-up', 2, 12], ['one-arm-row', 2, 12], ['dead-bug', 2, 10]) },
  { id: 'dumbbell-full', group: 'full', title: 'Dumbbell full body', note: 'One pair of dumbbells and a chair.', level: 'Intermediate', often: '2 or 3 times a week', restSeconds: 90, items: items(['goblet-squat', 3, 10], ['shoulder-press', 3, 10], ['one-arm-row', 3, 10], ['romanian-deadlift', 3, 10], ['crunch', 3, 15]) },
  { id: 'upper', group: 'upper', title: 'Upper body builder', note: 'Chest, back, shoulders and arms with gym equipment.', level: 'Intermediate', often: '1 or 2 times a week', restSeconds: 90, items: items(['incline-press', 3, 10], ['lat-pulldown', 3, 10], ['shoulder-press', 3, 10], ['dumbbell-curl', 3, 12], ['overhead-extension', 3, 12]) },
  { id: 'legs', group: 'legs', title: 'Legs and glutes', note: 'Squats, hinges and a bridge to finish.', level: 'Intermediate', often: '1 or 2 times a week', restSeconds: 90, items: items(['goblet-squat', 3, 10], ['romanian-deadlift', 3, 10], ['split-squat', 3, 10], ['glute-bridge', 3, 15]) },
  { id: 'arms', group: 'upper', title: 'Arms', note: 'A short session for biceps and triceps.', level: 'Beginner', often: '1 or 2 times a week', restSeconds: 60, items: items(['dumbbell-curl', 3, 12], ['overhead-extension', 3, 12], ['hammer-curl', 3, 12], ['bench-dip', 3, 10]) },
  { id: 'hotel', group: 'full', title: 'Hotel room', note: 'No weights and no jumping. You need a sturdy chair.', level: 'Beginner', often: 'Any day you’re away', restSeconds: 60, items: items(['push-up', 3, 10], ['split-squat', 3, 12], ['glute-bridge', 3, 15], ['bench-dip', 3, 10], ['dead-bug', 3, 10]) },
  { id: 'core', group: 'core', title: 'Core in ten', note: 'Three floor exercises with short rests.', level: 'Beginner', often: '2 to 4 times a week', restSeconds: 45, items: items(['dead-bug', 2, 10], ['crunch', 2, 15], ['glute-bridge', 2, 15]) },
];
