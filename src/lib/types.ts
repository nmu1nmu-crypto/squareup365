import type { Place } from '@/data/exercises';
import type { ThemeName } from './theme';

export type Body = 'male' | 'female';
export type Goal = 'strength' | 'muscle' | 'fitness';
export type Unit = 'kg' | 'lb';

export type Profile = {
  body: Body;
  goal: Goal;
  daysPerWeek: 2 | 3 | 4;
  place: Place;
  theme: ThemeName;
  unit: Unit;
  updatedAt: number;
};

export type SetEntry = {
  id: string;
  /** Always stored in kg, per dumbbell for pairs. */
  kg: number;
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
  updatedAt: number;
  /** Tombstone, so a delete on one device reaches the others. */
  deletedAt?: number | null;
};

export type PlanItem = { exerciseId: string; sets: number; reps: number };
export type PlanSession = { title: string; note: string; items: PlanItem[] };
export type Plan = { source: 'rules' | 'coach'; key: string; sessions: PlanSession[]; createdAt: number };
