import type { Kit } from '@/data/equipment';
import type { BodyPart, Load, Place } from '@/data/exercises';
import type { ThemeName } from './theme';

export type Body = 'male' | 'female';
export type Goal = 'strength' | 'muscle' | 'fitness';
export type Unit = 'kg' | 'lb';

export type Experience = 'new' | 'some' | 'experienced';
export type Goals = { week: number; month: number; year: number };

export type Profile = {
  body: Body;
  goal: Goal;
  daysPerWeek: 2 | 3 | 4 | 5;
  place: Place;
  theme: ThemeName;
  unit: Unit;
  // The rest are optional because profiles saved by the first version don't have them. Read them through src/lib/setup.ts.
  experience?: Experience;
  equipment?: Partial<Record<Place, Kit[]>>;
  /** Dumbbells you own, in kg. Missing or empty means any weight is available. */
  dumbbells?: Partial<Record<Place, number[]>>;
  /** The days you plan to train, 0 for Monday. A guide only: sessions still run in order. */
  weekdays?: number[];
  /** Longest a planned session should take. Missing means the plan doesn't look at time. */
  minutes?: number;
  /** Makes their own workouts, so Today leads with a routine instead of the plan. */
  own?: boolean;
  goals?: Goals;
  restSeconds?: number;
  hideQuotes?: boolean;
  updatedAt: number;
};

export type SetEntry = {
  id: string;
  /** Always stored in kg, per dumbbell for pairs. */
  kg: number;
  /** Seconds when the exercise is timed. The same goes for `targetReps` and a plan's `reps`. */
  reps: number;
  rpe: number | null;
  done: boolean;
};

export type WorkoutExercise = { exerciseId: string; targetReps: number; sets: SetEntry[] };

export type Workout = {
  id: string;
  title: string;
  place: Place;
  startedAt: number;
  finishedAt: number | null;
  exercises: WorkoutExercise[];
  /** Set when it came from a routine, so it doesn't move the weekly plan on. */
  routineId?: string;
  restSeconds?: number;
  /** How hard it felt, from 1 to 10. */
  effort?: number | null;
  updatedAt: number;
  /** Tombstone, so a delete on one device reaches the others. */
  deletedAt?: number | null;
};

export type PlanItem = { exerciseId: string; sets: number; reps: number };
export type PlanSession = { title: string; note: string; items: PlanItem[] };
export type Plan = {
  source: 'rules' | 'coach';
  /** Which version of our own rules made it. Missing on plans from before December 2026 and on ones the AI wrote. */
  rules?: number;
  key: string;
  sessions: PlanSession[];
  createdAt: number;
};

/** Anything the user makes that syncs as one JSON record. */
type Synced = { id: string; updatedAt: number; deletedAt?: number | null };
export type Routine = Synced & { title: string; items: PlanItem[]; restSeconds: number };
export type CustomExercise = Synced & { name: string; bodyPart: BodyPart; load: Load; perSide: boolean; notes: string };
export type Measure = Synced & {
  at: number;
  kg?: number;
  waistCm?: number;
  bodyFat?: number;
  /** Read from Apple Health. Kept on this device and never uploaded. */
  fromHealth?: boolean;
};
