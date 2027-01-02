import type { Kit } from '@/data/equipment';
import type { BodyPart, Load, Place } from '@/data/exercises';
import type { Movement } from './movements';
import type { ThemeName } from './theme';

export type Body = 'male' | 'female';
export type Goal = 'strength' | 'muscle' | 'endurance' | 'hiit';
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
  /** The days you plan to train, 0 for Monday. Kept in step with `week`. */
  weekdays?: number[];
  /** Longest a planned session should take. Missing means the plan doesn't look at time. */
  minutes?: number;
  /** Chose to make their own workouts at setup, so their week starts empty. */
  own?: boolean;
  /** Which routine is on which day. Profiles from before December 2026 get one from their old plan (see settle in src/lib/week.ts). */
  week?: Week;
  /** Kinds of movement they'd rather not be given, from MOVEMENTS in src/lib/movements.ts. We never ask why. */
  leaveOut?: Movement[];
  goals?: Goals;
  restSeconds?: number;
  hideQuotes?: boolean;
  /** Trains session by session, on any day, instead of by weekday. */
  bySession?: boolean;
  /** Would rather not rate each set. Ratings already given are kept. */
  hideEffort?: boolean;
  /** Would rather not hear the voice that counts down the rest. */
  muteRest?: boolean;
  /** Trains with one clock and no sets to log. */
  justTrain?: boolean;
  /** Which voice that is, from VOICES in src/lib/rest-lines.ts. Missing means the default. */
  restVoice?: string;
  /** How a set looks on the Apple Watch: big numbers, or the exercise's picture. Missing means numbers. */
  watchLook?: 'numbers' | 'picture';
  /** Sorts the Routines tab by name instead of by weekday. */
  routinesByName?: boolean;
  updatedAt: number;
};

/** A change to one date only. Null is a rest day. `items` replaces the routine's exercises for that day. */
export type DayChange = { routineId: string | null; items?: PlanItem[] };
export type Week = {
  /** A routine id or a rest day for Monday to Sunday. */
  days: (string | null)[];
  /** By local date, such as "2026-12-23". Past weeks are cleared. */
  once?: Record<string, DayChange>;
  /** When the round of sessions began. Workouts finished after it count towards it. Missing until someone trains by session. */
  round?: number;
  /** Changes to a session for this round only, by its place in `days`. */
  turn?: Record<string, DayChange>;
  /** When this week was last suggested, which tells apart weeks made on two devices. */
  madeAt: number;
};

export type SetEntry = {
  id: string;
  /** Always stored in kg, per dumbbell for pairs. */
  kg: number;
  /** Seconds when the exercise is timed. The same goes for `targetReps` and a plan's `reps`. */
  reps: number;
  rpe: number | null;
  done: boolean;
  /** Numbers in a live workout that are still last time's, so they're shown in grey. Gone once changed, and never saved with a finished workout. */
  old?: { kg?: boolean; reps?: boolean };
};

/** `group` ties it into a superset, as in a routine. */
export type WorkoutExercise = { exerciseId: string; targetReps: number; sets: SetEntry[]; group?: number };

export type Workout = {
  id: string;
  title: string;
  place: Place;
  startedAt: number;
  finishedAt: number | null;
  exercises: WorkoutExercise[];
  /** The routine it came from. Missing on workouts from the first versions' weekly plan. */
  routineId?: string;
  restSeconds?: number;
  /** How hard it felt, from 1 to 10. */
  effort?: number | null;
  /** How long it was paused, here or on the Apple Watch. A pause under way is added when it ends. */
  pausedMs?: number;
  updatedAt: number;
  /** Tombstone, so a delete on one device reaches the others. */
  deletedAt?: number | null;
};

/** Neighbours with the same `group` are a superset: see superset.ts. */
export type PlanItem = { exerciseId: string; sets: number; reps: number; group?: number };
/** `restSeconds` is missing when the person's usual rest will do. */
export type PlanSession = { title: string; note: string; items: PlanItem[]; restSeconds?: number };
/** A suggested week, before it is turned into routines. */
export type Plan = {
  source: 'rules' | 'coach';
  /** Which version of our own rules made it. Missing on plans from before December 2026 and on ones the AI wrote. */
  rules?: number;
  sessions: PlanSession[];
  createdAt: number;
};

/** Anything the user makes that syncs as one JSON record. */
type Synced = { id: string; updatedAt: number; deletedAt?: number | null };
export type Routine = Synced & {
  title: string;
  items: PlanItem[];
  restSeconds: number;
  /** Where it came from. Missing means the person made it. */
  from?: 'setup' | 'gympal' | 'ready' | 'friend';
  /** Which ready-made routine it was copied from. */
  readyId?: string;
  /** Set on routines made by a suggested week. While it matches `updatedAt` nobody has changed the routine, so the next suggested week can replace it. */
  madeAt?: number;
  /** Put away: out of every list and the week, but can be brought back. `days` are the weekdays it was on. */
  archived?: { at: number; days: number[] } | null;
};
export type CustomExercise = Synced & { name: string; bodyPart: BodyPart; load: Load; perSide: boolean; notes: string };
export type Measure = Synced & {
  at: number;
  kg?: number;
  waistCm?: number;
  bodyFat?: number;
  /** Read from Apple Health. Kept on this device and never uploaded. */
  fromHealth?: boolean;
};
