import type { Goal, PlanItem } from '@/lib/types';
import { items, type Category, type Level } from './routines';

/** A card that holds several different workouts, one after another through the week. */
export type ReadyWeek = { id: string; category: Category; goal: Goal; level: Level; title: string; note: string; restSeconds: number; workouts: { title: string; items: PlanItem[] }[] };

/** Every one is four days. With two workouts, they take turns. */
export const DAYS_A_WEEK = 4;
/** Monday, Tuesday, Thursday and Friday, unless someone picks others. */
export const USUAL_DAYS = [0, 1, 3, 4];

/**
 * Four-day weeks for Intermediate and Advanced. Upper and lower days take turns, so no muscle is trained hard two days
 * running. The rules are in docs/training-evidence.md, and tests/ready-weeks.test.ts checks them. Never reuse an id or
 * change the order of `workouts`: copies point back to them.
 */
export const READY_WEEKS: ReadyWeek[] = [
  {
    id: 'week-strong', category: 'full', goal: 'strength', level: 'Intermediate', title: 'Four-Day Strength', note: 'Two upper days and two lower days, with long rests.', restSeconds: 150,
    workouts: [
      { title: 'Upper', items: items(['bench-press', 3, 6], ['bent-over-row', 3, 8], ['overhead-press', 2, 8], ['lat-pulldown', 2, 8], ['dumbbell-bench-press', 2, 10], ['triceps-pushdown', 2, 12]) },
      { title: 'Lower', items: items(['back-squat', 3, 6], ['barbell-rdl', 3, 8], ['leg-press', 2, 10], ['standing-calf-raise', 2, 12], ['plank', 3, 40]) },
    ],
  },
  {
    id: 'week-heavy', category: 'full', goal: 'strength', level: 'Advanced', title: 'Heavy Four', note: 'A different big lift leads each day.', restSeconds: 180,
    workouts: [
      { title: 'Bench day', items: items(['bench-press', 4, 5], ['bent-over-row', 4, 6], ['incline-press', 3, 8], ['lat-pulldown', 2, 10], ['triceps-pushdown', 2, 12]) },
      { title: 'Squat day', items: items(['back-squat', 4, 5], ['barbell-rdl', 3, 8], ['leg-press', 2, 10], ['standing-calf-raise', 3, 12], ['hanging-leg-raise', 3, 10]) },
      { title: 'Press day', items: items(['overhead-press', 4, 5], ['pull-up', 4, 6], ['bench-press', 3, 8], ['seated-cable-row', 2, 10], ['cable-curl', 2, 12]) },
      { title: 'Deadlift day', items: items(['deadlift', 3, 5], ['front-squat', 3, 6], ['hip-thrust', 2, 8], ['seated-leg-curl', 2, 12], ['ab-wheel-rollout', 3, 10]) },
    ],
  },
  {
    id: 'week-muscle', category: 'full', goal: 'muscle', level: 'Intermediate', title: 'Four-Day Muscle', note: 'Upper and lower days take turns, so everything is trained twice.', restSeconds: 90,
    workouts: [
      { title: 'Upper', items: items(['bench-press', 3, 10], ['seated-cable-row', 3, 10], ['incline-press', 2, 10], ['lat-pulldown', 3, 10], ['lateral-raise', 2, 12], ['cable-curl', 3, 12], ['triceps-pushdown', 3, 12]) },
      { title: 'Lower', items: items(['back-squat', 3, 10], ['romanian-deadlift', 3, 10], ['leg-press', 3, 12], ['seated-leg-curl', 2, 12], ['standing-calf-raise', 3, 12], ['cable-crunch', 3, 15]) },
    ],
  },
  {
    id: 'week-builder', category: 'full', goal: 'muscle', level: 'Advanced', title: 'Four-Day Builder', note: 'Four different days, each muscle twice, from new angles.', restSeconds: 90,
    workouts: [
      { title: 'Upper 1', items: items(['bench-press', 4, 10], ['bent-over-row', 4, 10], ['incline-press', 3, 10], ['lat-pulldown', 3, 10], ['cable-lateral-raise', 3, 12], ['cable-curl', 3, 12], ['triceps-pushdown', 3, 12]) },
      { title: 'Lower 1', items: items(['back-squat', 4, 10], ['romanian-deadlift', 3, 10], ['leg-press', 3, 12], ['seated-leg-curl', 3, 12], ['standing-calf-raise', 4, 12], ['cable-crunch', 3, 15]) },
      { title: 'Upper 2', items: items(['incline-bench-press', 4, 10], ['seated-cable-row', 4, 10], ['lat-pulldown', 3, 12], ['cable-fly', 3, 12], ['machine-lateral-raise', 2, 15], ['hammer-curl', 3, 12], ['overhead-extension', 3, 12]) },
      { title: 'Lower 2', items: items(['hack-squat', 4, 10], ['hip-thrust', 4, 10], ['walking-lunge', 3, 12], ['leg-extension', 2, 15], ['leg-curl', 3, 12], ['seated-calf-raise', 4, 15], ['hanging-leg-raise', 3, 12]) },
    ],
  },
  {
    id: 'week-lean', category: 'define', goal: 'muscle', level: 'Intermediate', title: 'Lean Split', note: 'Longer sessions with higher reps, split into upper and lower.', restSeconds: 60,
    workouts: [
      { title: 'Upper', items: items(['incline-press', 3, 12], ['lat-pulldown', 2, 12], ['machine-chest-press', 2, 15], ['seated-cable-row', 3, 12], ['cable-fly', 2, 15], ['cable-lateral-raise', 2, 15], ['cable-curl', 3, 15], ['triceps-pushdown', 3, 15]) },
      { title: 'Lower and core', items: items(['leg-press', 3, 15], ['romanian-deadlift', 3, 12], ['walking-lunge', 3, 12], ['seated-leg-curl', 2, 15], ['standing-calf-raise', 3, 15], ['crunch', 3, 20], ['lying-leg-raise', 2, 12], ['plank', 2, 45]) },
    ],
  },
  {
    id: 'week-sharp', category: 'define', goal: 'muscle', level: 'Advanced', title: 'Sharp Split', note: 'Four different days of longer sessions, with core on both leg days.', restSeconds: 60,
    workouts: [
      { title: 'Upper 1', items: items(['incline-press', 3, 12], ['seated-cable-row', 3, 12], ['machine-chest-press', 3, 12], ['lat-pulldown', 3, 12], ['cable-fly', 2, 15], ['cable-lateral-raise', 3, 15], ['cable-curl', 3, 15], ['triceps-pushdown', 3, 15]) },
      { title: 'Lower 1 and core', items: items(['back-squat', 4, 12], ['romanian-deadlift', 3, 12], ['leg-press', 3, 15], ['seated-leg-curl', 3, 15], ['standing-calf-raise', 4, 15], ['cable-crunch', 3, 15], ['bicycle-crunch', 2, 20], ['plank', 2, 60]) },
      { title: 'Upper 2', items: items(['dumbbell-bench-press', 3, 12], ['one-arm-row', 3, 12], ['machine-high-row', 3, 12], ['cable-fly', 3, 15], ['machine-lateral-raise', 3, 15], ['hammer-curl', 3, 12], ['overhead-extension', 3, 12], ['machine-triceps', 2, 15]) },
      { title: 'Lower 2 and core', items: items(['hack-squat', 3, 12], ['hip-thrust', 3, 12], ['walking-lunge', 3, 12], ['leg-extension', 3, 15], ['leg-curl', 3, 15], ['seated-calf-raise', 4, 15], ['hanging-leg-raise', 3, 12], ['bicycle-crunch', 2, 20]) },
    ],
  },
  {
    id: 'week-move', category: 'lose', goal: 'muscle', level: 'Intermediate', title: 'Lift and Move', note: 'Weights, then fifteen easy minutes of cardio every time.', restSeconds: 60,
    workouts: [
      { title: 'Upper and bike', items: items(['machine-chest-press', 3, 12], ['seated-cable-row', 3, 12], ['lat-pulldown', 2, 12], ['machine-incline-press', 2, 12], ['cable-curl', 2, 12], ['triceps-pushdown', 2, 12], ['exercise-bike', 1, 900]) },
      { title: 'Lower and treadmill', items: items(['goblet-squat', 3, 12], ['romanian-deadlift', 3, 12], ['leg-press', 2, 15], ['seated-leg-curl', 2, 12], ['crunch', 3, 15], ['plank', 2, 40], ['treadmill-run', 1, 900]) },
    ],
  },
  {
    id: 'week-mix', category: 'lose', goal: 'muscle', level: 'Advanced', title: 'Four-Day Mix', note: 'Four different lifting days, each with fifteen to twenty minutes of cardio.', restSeconds: 60,
    workouts: [
      { title: 'Upper 1 and rower', items: items(['bench-press', 3, 10], ['seated-cable-row', 3, 12], ['incline-press', 3, 12], ['lat-pulldown', 3, 12], ['cable-lateral-raise', 2, 15], ['cable-curl', 2, 12], ['triceps-pushdown', 2, 12], ['rowing-machine', 1, 900]) },
      { title: 'Lower 1 and bike', items: items(['back-squat', 3, 10], ['romanian-deadlift', 3, 12], ['leg-press', 3, 15], ['seated-leg-curl', 2, 15], ['cable-crunch', 3, 15], ['standing-calf-raise', 3, 15], ['exercise-bike', 1, 1200]) },
      { title: 'Upper 2 and bike', items: items(['dumbbell-bench-press', 3, 12], ['one-arm-row', 3, 12], ['machine-incline-press', 2, 12], ['machine-high-row', 3, 12], ['machine-lateral-raise', 2, 15], ['hammer-curl', 2, 12], ['overhead-extension', 2, 12], ['exercise-bike', 1, 1200]) },
      { title: 'Lower 2 and stairs', items: items(['goblet-squat', 3, 12], ['hip-thrust', 3, 12], ['walking-lunge', 3, 12], ['leg-curl', 2, 15], ['bicycle-crunch', 3, 20], ['plank', 2, 45], ['stair-climber', 1, 900]) },
    ],
  },
];
