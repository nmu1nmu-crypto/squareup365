import type { Exercise } from '@/data/exercises';

/** How hard a set was. `rpe` is what gets saved, so older ratings and progression read the same. */
export type Effort = { rpe: number; short: string; title: string; hint: string };

const REPS: Effort[] = [
  { rpe: 7, short: '3+ left', title: '3 or more reps left', hint: 'Easy' },
  { rpe: 8, short: '2 left', title: '2 reps left', hint: 'Just right' },
  { rpe: 9, short: '1 left', title: '1 rep left', hint: 'Hard' },
  { rpe: 10, short: '0 left', title: 'Nothing left', hint: 'All out' },
];

const FEEL: Effort[] = [
  { rpe: 7, short: 'Easy', title: 'Easy', hint: 'Could go much longer' },
  { rpe: 8, short: 'Steady', title: 'Steady', hint: 'Could go a bit longer' },
  { rpe: 9, short: 'Hard', title: 'Hard', hint: 'Only just finished' },
  { rpe: 10, short: 'All out', title: 'All out', hint: 'Had to stop' },
];

/** The choices for an exercise. Reps left means nothing when it's timed or counted in steps. */
export const effortsFor = (ex: Pick<Exercise, 'timed' | 'steps'>): Effort[] => (ex.timed || ex.steps ? FEEL : REPS);

export const ratingOf = (ex: Pick<Exercise, 'timed' | 'steps'>, rpe: number | null): Effort | null => (rpe === null ? null : (effortsFor(ex).find((e) => e.rpe >= rpe) ?? null));
