import type { AimKind } from '@/lib/ask-types';
import type { Level } from './routines';

/**
 * The best week for each goal, built from what is on Explore: which kind of day goes where, and which routines can fill
 * it. The reasons are in docs/training-evidence.md under "A week for each goal", and tests/goal-weeks.test.ts checks them.
 */
export type Slot = /** Lifting */ 'lift' | /** Cardio, steady where there is a machine for it */ 'cardio' | /** Hard intervals */ 'hard' | /** Stretching */ 'mobility';
type Days = 2 | 3 | 4 | 5;
export type PlannedKind = Exclude<AimKind, 'own'>;

const LIFTING: Record<Days, Slot[]> = { 2: ['lift', 'lift'], 3: ['lift', 'lift', 'lift'], 4: ['lift', 'cardio', 'lift', 'cardio'], 5: ['lift', 'cardio', 'lift', 'cardio', 'lift'] };
const LOSING: Record<Days, Slot[]> = { ...LIFTING, 3: ['lift', 'cardio', 'lift'] };
export const PATTERN: Record<PlannedKind, Record<Days, Slot[]>> = {
  fat: LOSING,
  weight: LOSING,
  muscle: LIFTING,
  strength: LIFTING,
  balance: LIFTING,
  fitness: { 2: ['hard', 'cardio'], 3: ['hard', 'lift', 'cardio'], 4: ['hard', 'lift', 'cardio', 'lift'], 5: ['hard', 'lift', 'cardio', 'lift', 'cardio'] },
  mobility: { 2: ['mobility', 'mobility'], 3: ['mobility', 'lift', 'mobility'], 4: ['mobility', 'lift', 'mobility', 'lift'], 5: ['mobility', 'lift', 'mobility', 'lift', 'mobility'] },
};

/** Two routines that take turns, or one to repeat. The first that someone has the equipment for is used, so the fullest gym comes first. 'full-first' has machines instead of squats and floor work, for anyone who leaves those out. */
type Choices = Record<Level, string[][]>;
const LOSE: Choices = {
  Beginner: [['lose-squat-ride', 'lose-step-glide'], ['full-first'], ['lose-bells-kicks', 'lose-lunge-knees'], ['home-start'], ['lose-home', 'lose-wide-jacks'], ['none-first', 'none-living']],
  Intermediate: [['lose-squat-bike', 'lose-lunge-row'], ['lose-bells', 'lose-split-dash'], ['dumbbell-full', 'home-single'], ['lose-lunge-spot', 'lose-squat-jacks'], ['none-travel', 'none-park']],
  Advanced: [['lose-big-stairs', 'lose-hinge-row'], ['lose-home-squat', 'lose-home-split'], ['home-full'], ['lose-jump-push', 'lose-lunge-pike'], ['none-hard']],
};
const MUSCLE: Choices = {
  Beginner: [['build-start-press', 'build-start-squat'], ['home-start'], ['home-band'], ['none-first', 'none-living']],
  Intermediate: [['build-squat-bench', 'build-press-thrust'], ['dumbbell-full', 'home-single'], ['full-bodybar'], ['none-park', 'none-travel']],
  Advanced: [['build-hard-squat', 'build-hard-thrust'], ['home-full', 'home-heavy'], ['none-hard', 'none-full']],
};
const ROUND: Choices = {
  Beginner: [['quick-full'], ['full-first'], ['home-band'], ['none-first', 'none-living']],
  Intermediate: [['dumbbell-full'], ['full-bodybar'], ['none-travel', 'none-park']],
  Advanced: [['dumbbell-full'], ['none-full']],
};
export const LIFTS: Record<PlannedKind, Choices> = {
  fat: LOSE,
  weight: LOSE,
  muscle: MUSCLE,
  strength: {
    Beginner: [['full-first'], ['full-pair'], ['home-band'], ['none-first', 'none-living']],
    Intermediate: [['full-bar'], ['home-single', 'dumbbell-full'], ['none-park', 'none-travel']],
    Advanced: [['full-big4'], ['home-heavy'], ['none-hard']],
  },
  balance: { ...MUSCLE, Beginner: [['quick-full'], ...MUSCLE.Beginner] },
  fitness: ROUND,
  mobility: ROUND,
};

/** Four lifting days, split so that no big muscle works two days running. "week-x:0" is the first workout of a ready-made week. */
const turns = (id: string, workouts: 2 | 4): string[] => [0, 1, 2, 3].map((n) => `${id}:${n % workouts}`);
const HOME_SPLIT = ['upper-bells', 'legs-bells', 'upper-bells', 'legs-bells'];
const MUSCLE_SPLIT: Record<Level, string[][]> = { Beginner: [turns('week-first', 2)], Intermediate: [turns('week-muscle', 2), turns('week-switch', 2), HOME_SPLIT], Advanced: [turns('week-builder', 4), HOME_SPLIT] };
export const SPLITS: Partial<Record<PlannedKind, Record<Level, string[][]>>> = {
  muscle: MUSCLE_SPLIT,
  balance: { Beginner: [turns('week-first', 2)], Intermediate: [turns('week-switch', 2), HOME_SPLIT], Advanced: [turns('week-halves', 2), HOME_SPLIT] },
  strength: { Beginner: [], Intermediate: [turns('week-strong', 2)], Advanced: [turns('week-heavy', 4)] },
};

export const FILLERS: Record<'cardio' | 'hard', Record<Level, string[]>> = {
  cardio: {
    // Without a machine, short bursts come closest. The app also says that a walk outside does the job.
    Beginner: ['lose-bike', 'cardio-easy', 'cardio-three', 'hiit-twenty', 'cardio-low'],
    Intermediate: ['cardio-machines', 'lose-bike', 'cardio-room', 'hiit-quiet'],
    Advanced: ['cardio-steady', 'cardio-machines', 'lose-bike', 'hiit-forty', 'hiit-quiet'],
  },
  hard: {
    Beginner: ['cardio-bike', 'hiit-twenty', 'cardio-low'],
    Intermediate: ['cardio-row', 'cardio-rope', 'cardio-room', 'cardio-bike', 'hiit-quiet'],
    Advanced: ['cardio-long', 'cardio-row', 'hiit-forty', 'cardio-bike', 'hiit-quiet'],
  },
};
/** These take turns, and suit every level. */
export const MOBILITY = ['mobility-stretch', 'mobility-hips', 'mobility-shoulders', 'mobility-upper-back'];

/** Why the week looks the way it does. */
export const WHY: Record<PlannedKind, string> = {
  fat: 'Lifting keeps your muscle while cardio uses more energy. Eating a little less does most of the work.',
  weight: 'Full-body lifting keeps your muscle, and cardio adds to what you burn. Eating a little less does most of the work.',
  muscle: 'Every big muscle at least twice a week, with enough sets to grow. Add a rep or a little weight whenever you can.',
  strength: 'Big lifts first, for few reps and with long rests. Add weight when every set feels solid.',
  fitness: 'One hard day lifts your ceiling, and easier cardio builds stamina. Lifting keeps you strong enough to use it.',
  mobility: 'Stretch often, and lift through a full range on the days between. Both help you move more freely.',
  balance: 'Each big muscle gets a push, a pull or a squat of its own every week, so nothing is left behind.',
};
