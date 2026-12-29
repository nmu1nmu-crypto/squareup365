import type { Goal, PlanItem } from '@/lib/types';
import { items, READY_ROUTINES, type Category, type Level } from './routines';

/** A card that holds several different workouts, one after another through the week. */
export type ReadyWeek = { id: string; category: Category; goal: Goal; level: Level; title: string; note: string; restSeconds: number; /** Four days unless it says two or six. */ days?: 2 | 6; workouts: { /** Only in a pair: the routine it is. */ id?: string; title: string; items: PlanItem[] }[] };

/** The days it goes on unless someone picks others: Monday, Tuesday, Thursday and Friday, or every day but Sunday, or Monday and Thursday. When there are more days than workouts, they take turns. */
export const usualDays = (w: Pick<ReadyWeek, 'days'>): number[] => (w.days === 6 ? [0, 1, 2, 3, 4, 5] : w.days === 2 ? [0, 3] : [0, 1, 3, 4]);

/**
 * Weeks of four or six days. The workouts are split so that no big muscle is the target two days
 * running. The rules are in docs/training-evidence.md, and tests/ready-weeks.test.ts checks them. Never reuse an id or
 * change the order of `workouts`: copies point back to them.
 */
export const READY_WEEKS: ReadyWeek[] = [
  {
    id: 'week-first', category: 'full', goal: 'muscle', level: 'Beginner', title: 'First Four Days', note: 'Two workouts that take turns, all in long, light sets. Each muscle is trained twice.', restSeconds: 45,
    workouts: [
      { title: 'Legs, back and biceps', items: items(['leg-press', 3, 15], ['lat-pulldown', 3, 15], ['seated-cable-row', 3, 15], ['leg-extension', 3, 15], ['dumbbell-curl', 3, 15], ['lying-leg-raise', 3, 15], ['crunch', 3, 15], ['plank', 3, 20]) },
      { title: 'Chest, shoulders and hips', items: items(['shoulder-press', 3, 15], ['hyperextension', 3, 15], ['dumbbell-fly', 3, 15], ['cable-fly', 3, 15], ['hip-abduction', 3, 15], ['triceps-pushdown', 3, 15], ['calf-raise', 3, 20], ['bicycle-crunch', 3, 15]) },
    ],
  },
  {
    id: 'week-strong', category: 'full', goal: 'strength', level: 'Intermediate', title: 'Four-Day Strength', note: 'Two upper days and two lower days, with long rests.', restSeconds: 150,
    workouts: [
      { title: 'Upper', items: items(['bench-press', 3, 6], ['bent-over-row', 3, 8], ['overhead-press', 2, 8], ['lat-pulldown', 2, 8], ['dumbbell-bench-press', 2, 10], ['triceps-pushdown', 2, 12]) },
      { title: 'Lower', items: items(['back-squat', 3, 6], ['barbell-rdl', 3, 8], ['leg-press', 2, 10], ['standing-calf-raise', 2, 12], ['plank', 3, 40]) },
    ],
  },
  {
    id: 'week-switch', category: 'full', goal: 'muscle', level: 'Intermediate', title: 'Pull and Push Four', note: 'Legs and pulling one day, pressing and calves the next.', restSeconds: 60,
    workouts: [
      { title: 'Legs and pull', items: items(['goblet-squat', 3, 12], ['lat-pulldown', 3, 12], ['one-arm-row', 3, 12], ['leg-extension', 3, 12], ['seated-leg-curl', 4, 12], ['dumbbell-curl', 3, 12], ['lying-leg-raise', 3, 20], ['machine-crunch', 3, 15]) },
      { title: 'Push and calves', items: items(['incline-press', 3, 12], ['shoulder-press', 3, 12], ['cable-fly', 3, 12], ['lateral-raise', 3, 12], ['triceps-pushdown', 3, 12], ['calf-raise', 3, 20], ['bicycle-crunch', 3, 20], ['plank', 3, 30]) },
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
    id: 'week-halves', category: 'full', goal: 'muscle', level: 'Advanced', title: 'Hard Halves', note: 'Ten moves a day. Legs and back take turns with chest, shoulders and arms.', restSeconds: 60,
    workouts: [
      { title: 'Legs, back and biceps', items: items(['split-squat', 3, 10], ['barbell-rdl', 3, 12], ['reverse-lunge', 3, 10], ['step-up', 3, 10], ['seated-cable-row', 3, 10], ['lat-pulldown', 3, 10], ['seated-leg-curl', 3, 12], ['dumbbell-curl', 3, 12], ['crunch', 3, 25], ['machine-crunch', 3, 15]) },
      { title: 'Chest, shoulders and triceps', items: items(['dumbbell-bench-press', 3, 10], ['arnold-press', 3, 10], ['dumbbell-fly', 3, 10], ['lateral-raise', 3, 12], ['triceps-pushdown', 3, 10], ['calf-raise', 3, 20], ['lying-leg-raise', 3, 25], ['hanging-leg-raise', 3, 15], ['plank', 3, 20], ['side-plank', 3, 15]) },
    ],
  },
  {
    id: 'week-grow', category: 'build', goal: 'muscle', level: 'Beginner', title: 'Four Days to Grow', note: 'Chest, shoulders and triceps one day, legs, back and biceps the next.', restSeconds: 60,
    workouts: [
      { title: 'Chest, shoulders and triceps', items: items(['machine-incline-press', 3, 10], ['shoulder-press', 2, 10], ['dumbbell-fly', 2, 12], ['cable-fly', 2, 10], ['reverse-fly', 2, 10], ['front-raise', 2, 10], ['overhead-extension', 3, 12], ['triceps-pushdown', 3, 10], ['crunch', 3, 15], ['bicycle-crunch', 3, 15]) },
      { title: 'Legs, back and biceps', items: items(['leg-press', 3, 10], ['lat-pulldown', 2, 10], ['seated-cable-row', 2, 10], ['one-arm-row', 2, 10], ['hip-adduction', 3, 10], ['barbell-curl', 2, 10], ['dumbbell-curl', 2, 10], ['hammer-curl', 2, 12], ['lying-leg-raise', 3, 15]) },
    ],
  },
  {
    id: 'week-muscle', category: 'build', goal: 'muscle', level: 'Intermediate', title: 'Four-Day Muscle', note: 'Squats, deadlifts and back one day, pressing the next. Everything twice.', restSeconds: 60,
    workouts: [
      { title: 'Legs, back and biceps', items: items(['back-squat', 4, 10], ['deadlift', 4, 12], ['lat-pulldown', 3, 10], ['seated-cable-row', 3, 10], ['one-arm-row', 2, 10], ['machine-pullover', 2, 12], ['dumbbell-curl', 3, 10], ['hammer-curl', 3, 10], ['lying-leg-raise', 4, 20], ['machine-crunch', 4, 15]) },
      { title: 'Chest, shoulders and triceps', items: items(['bench-press', 3, 10], ['incline-press', 3, 10], ['arnold-press', 3, 10], ['dumbbell-fly', 2, 10], ['cable-fly', 2, 10], ['front-raise', 2, 10], ['overhead-extension', 3, 12], ['triceps-pushdown', 3, 10], ['plank', 3, 40]) },
    ],
  },
  {
    id: 'week-builder', category: 'build', goal: 'muscle', level: 'Advanced', title: 'Four-Day Builder', note: 'Four different days, each muscle twice, from new angles.', restSeconds: 90,
    workouts: [
      { title: 'Upper 1', items: items(['bench-press', 4, 10], ['bent-over-row', 4, 10], ['incline-press', 3, 10], ['lat-pulldown', 3, 10], ['cable-lateral-raise', 3, 12], ['cable-curl', 3, 12], ['triceps-pushdown', 3, 12]) },
      { title: 'Lower 1', items: items(['back-squat', 4, 10], ['romanian-deadlift', 3, 10], ['leg-press', 3, 12], ['seated-leg-curl', 3, 12], ['standing-calf-raise', 4, 12], ['cable-crunch', 3, 15]) },
      { title: 'Upper 2', items: items(['incline-bench-press', 4, 10], ['seated-cable-row', 4, 10], ['lat-pulldown', 3, 12], ['cable-fly', 3, 12], ['machine-lateral-raise', 2, 15], ['hammer-curl', 3, 12], ['overhead-extension', 3, 12]) },
      { title: 'Lower 2', items: items(['hack-squat', 4, 10], ['hip-thrust', 4, 10], ['walking-lunge', 3, 12], ['leg-extension', 2, 15], ['leg-curl', 3, 12], ['seated-calf-raise', 4, 15], ['hanging-leg-raise', 3, 12]) },
    ],
  },
  {
    id: 'week-six', category: 'build', goal: 'muscle', level: 'Advanced', title: 'Six-Day Builder', note: 'Three workouts, twice each: legs and shoulders, back and biceps, chest and triceps.', restSeconds: 60, days: 6,
    workouts: [
      { title: 'Legs and shoulders', items: items(['barbell-rdl', 3, 12], ['leg-press', 3, 10], ['split-squat', 4, 12], ['step-up', 3, 10], ['overhead-press', 2, 12], ['shoulder-press', 2, 10], ['seated-leg-curl', 4, 10], ['leg-extension', 3, 12], ['lateral-raise', 2, 10], ['reverse-fly', 2, 10], ['lying-leg-raise', 3, 30], ['machine-crunch', 3, 15]) },
      { title: 'Back and biceps', items: items(['lat-pulldown', 3, 10], ['one-arm-row', 3, 10], ['machine-high-row', 3, 10], ['machine-pullover', 2, 12], ['preacher-curl', 3, 10], ['dumbbell-curl', 2, 10], ['cable-curl', 2, 10], ['barbell-curl', 2, 12], ['crunch', 3, 20], ['bicycle-crunch', 3, 20]) },
      { title: 'Chest and triceps', items: items(['bench-press', 3, 10], ['machine-chest-press', 3, 10], ['push-up', 3, 12], ['close-grip-push-up', 3, 12], ['dumbbell-fly', 3, 10], ['skull-crusher', 2, 10], ['triceps-pushdown', 2, 12], ['overhead-extension', 2, 12], ['plank', 4, 60]) },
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
    id: 'week-lean-six', category: 'define', goal: 'muscle', level: 'Intermediate', title: 'Six-Day Lean', note: 'Two long workouts, three times each. One ends with a run.', restSeconds: 45, days: 6,
    workouts: [
      { title: 'Legs, back and biceps', items: items(['bent-over-row', 2, 15], ['bodyweight-squat', 3, 20], ['walking-lunge', 3, 15], ['lat-pulldown', 2, 15], ['one-arm-row', 2, 15], ['leg-extension', 2, 20], ['dumbbell-curl', 3, 20], ['barbell-curl', 3, 15], ['crunch', 3, 30], ['cable-crunch', 2, 20], ['bicycle-crunch', 2, 20]) },
      { title: 'Hips, chest and shoulders', items: items(['deadlift', 2, 15], ['dumbbell-bench-press', 2, 15], ['overhead-press', 2, 20], ['push-up', 2, 15], ['close-grip-push-up', 2, 15], ['dumbbell-fly', 2, 15], ['seated-leg-curl', 2, 15], ['hip-abduction', 2, 20], ['lateral-raise', 2, 15], ['overhead-extension', 2, 15], ['lying-leg-raise', 3, 15], ['plank', 2, 30], ['side-plank', 2, 30], ['treadmill-run', 1, 900]) },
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
    id: 'week-long-lean', category: 'define', goal: 'muscle', level: 'Advanced', title: 'Lean and Long', note: 'Two big workouts that take turns, each with twenty minutes on the treadmill.', restSeconds: 45,
    workouts: [
      { title: 'Legs, back and biceps', items: items(['leg-press', 3, 12], ['walking-lunge', 3, 10], ['lat-pulldown', 4, 12], ['seated-cable-row', 4, 12], ['leg-extension', 3, 12], ['hammer-curl', 4, 15], ['dumbbell-curl', 3, 12], ['crunch', 4, 20], ['bicycle-crunch', 3, 30], ['machine-crunch', 3, 20], ['treadmill-run', 1, 1200]) },
      { title: 'Hips, chest and shoulders', items: items(['deadlift', 4, 12], ['bench-press', 3, 15], ['hip-thrust', 4, 15], ['shoulder-press', 3, 12], ['push-up', 3, 20], ['close-grip-push-up', 4, 15], ['pec-fly', 2, 12], ['front-raise', 3, 12], ['ab-wheel-rollout', 3, 12], ['lying-leg-raise', 3, 30], ['plank', 4, 30], ['treadmill-run', 1, 1200]) },
    ],
  },
  {
    id: 'week-move', category: 'lose', goal: 'muscle', level: 'Intermediate', title: 'Lift and Move', note: 'Supersets, two fast minutes, then fifteen on the treadmill every time.', restSeconds: 60,
    workouts: [
      { title: 'Legs, back and biceps', items: items([['walking-lunge', 3, 12], ['leg-extension', 3, 12]], [['seated-cable-row', 3, 12], ['dumbbell-curl', 3, 12]], [['barbell-rdl', 3, 12], ['glute-bridge', 3, 15]], ['crunch', 3, 20], ['high-knees', 2, 60], ['treadmill-run', 1, 900]) },
      { title: 'Chest, shoulders and triceps', items: items([['dumbbell-fly', 3, 12], ['push-up', 3, 12]], [['close-grip-push-up', 3, 12], ['front-raise', 3, 12]], [['lateral-raise', 3, 12], ['plank', 3, 30]], ['lying-leg-raise', 3, 15], ['high-knees', 2, 60], ['treadmill-run', 1, 900]) },
    ],
  },
  {
    id: 'week-run', category: 'lose', goal: 'muscle', level: 'Advanced', title: 'Lift and Run Four', note: 'Three rounds of three supersets and at least twenty minutes on the treadmill, four days a week.', restSeconds: 45,
    workouts: [
      { title: 'Legs, chest and shoulders', items: items([['back-squat', 3, 12], ['dumbbell-fly', 3, 12], ['hanging-leg-raise', 3, 10]], [['incline-bench-press', 3, 12], ['bodyweight-lunge', 3, 10], ['crunch', 3, 20]], [['lateral-raise', 3, 12], ['triceps-pushdown', 3, 15], ['calf-raise', 3, 20]], ['treadmill-run', 1, 1200]) },
      { title: 'Hips, back and biceps', items: items([['barbell-rdl', 3, 12], ['machine-pullover', 3, 12], ['lying-leg-raise', 3, 15]], [['deadlift', 3, 10], ['lat-pulldown', 3, 12], ['bicycle-crunch', 3, 20]], [['reverse-hyper', 3, 12], ['dumbbell-curl', 3, 12], ['glute-bridge', 3, 15]], ['treadmill-run', 1, 1500]) },
    ],
  },
];

/** Two routines that belong together, shown as one card. Each keeps its own id and page, so copies and the weeks for a goal still find it. */
const pair = (id: string, title: string, note: string, ...ids: [string, string]): ReadyWeek => {
  const [a, b] = ids.map((x) => READY_ROUTINES.find((r) => r.id === x)!);
  return { id, category: a.category, goal: a.goal!, level: a.level!, title, note, restSeconds: a.restSeconds, days: 2, workouts: [a, b] };
};

export const READY_PAIRS: ReadyWeek[] = [
  pair('pair-ride-glide', 'Ride and Glide', 'Two simple gym days. One ends on the bike, the other on the elliptical.', 'lose-squat-ride', 'lose-step-glide'),
  pair('pair-kicks-knees', 'Kicks and Knees', 'Two dumbbell days at home, each with a short, quick finish.', 'lose-bells-kicks', 'lose-lunge-knees'),
  pair('pair-first-steps', 'First Steps at Home', 'Two easy days with no equipment: slow strength moves, then short bursts.', 'lose-home', 'lose-wide-jacks'),
  pair('pair-bike-row', 'Lift, Bike, Row', 'Two gym days of big lifts. One ends on the bike, the other on the rower.', 'lose-squat-bike', 'lose-lunge-row'),
  pair('pair-fast-bells', 'Fast Dumbbells', 'Two dumbbell days, each with fast half minutes at the end.', 'lose-bells', 'lose-split-dash'),
  pair('pair-sprint-jacks', 'Sprints and Jacks', 'Two days with no equipment: legs, push-ups and core, then sprints or jacks.', 'lose-lunge-spot', 'lose-squat-jacks'),
  pair('pair-stairs-row', 'Stairs and Rower', 'Two days of heavy work in the gym, then fifteen minutes on the stairs or the rower.', 'lose-big-stairs', 'lose-hinge-row'),
  pair('pair-bell-double', 'Dumbbell Double', 'Two hard dumbbell days in full sets, each with a fast finish.', 'lose-home-squat', 'lose-home-split'),
  pair('pair-jump-leap', 'Jump and Leap', 'Two hard days with no equipment. Jumps, push-ups and quick feet.', 'lose-jump-push', 'lose-lunge-pike'),
];

/** The pair a routine belongs to. On Explore it is shown inside that card. */
export const pairOf = (id: string): ReadyWeek | undefined => READY_PAIRS.find((p) => p.workouts.some((x) => x.id === id));
