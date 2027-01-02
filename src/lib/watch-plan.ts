import { getExercise, type Exercise } from '@/data/exercises';
import { shortRounds } from './format';
import { nameOf, sessionOf } from './routine';
import { voiceOf } from './rest-lines';
import { DEFAULT_REST, weightsFor } from './setup';
import { estimateMinutes, finished, listed, startWorkout } from './training';
import type { PlanItem, Profile, Routine, SetEntry, Workout } from './types';
import { dateKey, planFor, roundOf } from './week';

/**
 * What the Apple Watch app needs to run a workout on its own, and what it sends back. The other half is
 * targets/watch/Core/Plan.swift, so change them together, and raise VERSION if an older watch app couldn't read it.
 */
export const VERSION = 1;

/** One workout that can be started, with the numbers the phone would fill in. */
export type WatchCard = {
  id: string;
  routineId: string;
  title: string;
  rest: number;
  minutes: number;
  items: { e: string; target: number; group?: number; sets: { kg: number; reps: number; old?: true }[] }[];
};
export type WatchExercise = {
  name: string;
  /** Has a weight to set. */
  weighted?: true;
  /** The weight is for each of two dumbbells. */
  each?: true;
  timed?: 'hold' | 'cardio';
  /** The clock runs once for each side. */
  sides?: true;
  steps?: true;
  /** A gentle stretch, which Apple Health files as flexibility. */
  stretch?: true;
  /** Cardio in short rounds, shown in seconds. */
  short?: true;
  /** One turn of the crown, in the person's own unit. */
  step?: number;
  /** The only weights they own, in kg, lightest first. */
  rack?: number[];
};
export type WatchPlan = {
  v: number;
  unit: 'kg' | 'lb';
  theme: string;
  body: string;
  place: string;
  look: 'numbers' | 'picture';
  just: boolean;
  hideEffort: boolean;
  bySession: boolean;
  /** Who counts down the rest. Missing when it's turned off. */
  voice?: string;
  cards: WatchCard[];
  /** The round of sessions, in order. */
  sessions: { n: number; card: string; done: boolean }[];
  /** Today and the six days after it. */
  days: { date: string; card: string | null; done: boolean }[];
  /** Every routine, by its card. */
  routines: string[];
  exercises: Record<string, WatchExercise>;
  /** One line for an easier day. Read from Apple Health, so it only ever goes to the person's own watch. */
  easier?: { date: string; text: string };
  /** Workouts from the watch that are safely here, so the watch can let go of them. */
  received: string[];
  /** The watch's workout that carries on here, so the watch lets go of it. */
  taken?: string;
};

const about = (ex: Exercise, items: PlanItem[], profile: Profile): WatchExercise => {
  const weighted = ex.load !== 'bodyweight';
  const rack = weighted ? weightsFor(ex, profile) : null;
  const timed = items.filter((i) => i.exerciseId === ex.id);
  return {
    name: ex.name,
    ...(weighted && { weighted, step: profile.unit === 'kg' ? ex.stepKg || 1 : ex.stepKg >= 2 ? 5 : 2.5 }),
    ...(rack && { rack }),
    ...(ex.load === 'pair' && { each: true as const }),
    ...(ex.timed && { timed: ex.timed }),
    ...(ex.perSide && { sides: true as const }),
    ...(ex.steps && { steps: true as const }),
    ...(ex.stretch && { stretch: true as const }),
    ...(ex.timed === 'cardio' && timed.every((i) => shortRounds(ex, i.sets, i.reps)) && { short: true as const }),
  };
};

type Own = { profile: Profile; routines: Routine[]; workouts: Workout[] };

/** Everything for the watch, worked out with the same rules as the phone's own screens. */
export function watchPlan({ profile, routines, workouts }: Own, easier: string | null, received: string[], now = Date.now(), taken: string | null = null): WatchPlan {
  const cards = new Map<string, WatchCard>();
  const items: PlanItem[] = [];
  // Sorted once here, because every exercise of every routine looks back through these.
  const log = finished(workouts);
  const card = (r: Routine, own: PlanItem[], id = r.id): string => {
    if (cards.has(id)) return id;
    const known = own.filter((i) => getExercise(i.exerciseId));
    items.push(...known);
    const w = startWorkout(sessionOf(r, known), profile, log, now);
    const rest = r.restSeconds || profile.restSeconds || DEFAULT_REST;
    cards.set(id, {
      id,
      routineId: r.id,
      title: nameOf(r),
      rest,
      minutes: estimateMinutes(known, rest),
      items: w.exercises.map((e) => ({
        e: e.exerciseId,
        target: e.targetReps,
        ...(e.group && { group: e.group }),
        sets: e.sets.map(({ kg, reps, old }) => ({ kg, reps, ...(old && { old: true as const }) })),
      })),
    });
    return id;
  };
  // A day or session with its own list gets a card of its own, so the routine keeps its usual one.
  const planned = (r: Routine, own: PlanItem[], at: string) => (own === r.items ? card(r, own) : card(r, own, `${r.id}@${at}`));

  const usable = routines.filter((r) => listed(r) && r.items.length > 0);
  const all = usable.map((r) => card(r, r.items));
  const sessions = profile.bySession ? roundOf({ profile, routines }, workouts, now).sessions.filter((s) => s.items.length > 0).map((s) => ({ n: s.n, card: planned(s.routine, s.items, s.at), done: !!s.workout })) : [];
  const doneOn = new Set(log.map((w) => dateKey(w.finishedAt!)));
  const start = new Date(now);
  const days = profile.bySession
    ? []
    : Array.from({ length: 7 }, (_, i) => {
        const day = planFor(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i).getTime(), { profile, routines });
        const date = dateKey(day.at);
        return { date, card: day.routine && day.items.length ? planned(day.routine, day.items, date) : null, done: doneOn.has(date) };
      });
  const exercises = Object.fromEntries([...new Set(items.map((i) => i.exerciseId))].map((id) => [id, about(getExercise(id)!, items, profile)]));
  const voice = voiceOf(profile);
  return {
    v: VERSION,
    unit: profile.unit,
    theme: profile.theme,
    body: profile.body,
    place: profile.place,
    look: profile.watchLook ?? 'numbers',
    just: !!profile.justTrain,
    hideEffort: !!profile.hideEffort,
    bySession: !!profile.bySession,
    ...(voice && { voice: voice.id }),
    cards: [...cards.values()],
    sessions,
    days,
    routines: all,
    exercises,
    ...(easier && { easier: { date: dateKey(now), text: easier } }),
    received,
    ...(taken && { taken }),
  };
}

/** A workout the watch finished. `inHealth` means the watch has saved it to Apple Health, so the phone mustn't. */
export type FromWatch = { workout: Workout; inHealth: boolean };

const num = (x: unknown, low: number, high: number): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= low && x <= high ? x : null);
const text = (x: unknown): string | null => (typeof x === 'string' && x.length > 0 && x.length <= 200 ? x : null);
const MONTH = 31 * 86_400_000;

/** Reads what the watch sent. Null when it isn't a whole workout, so nothing broken ends up in someone's history. */
export function readFromWatch(json: string, now = Date.now()): FromWatch | null {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
  const workout = readWorkout(raw, now);
  const finishedAt = workout && num(raw.finishedAt, workout.startedAt, now + 86_400_000);
  if (!workout || !finishedAt) return null;
  const effort = num(raw.effort, 1, 10);
  const pausedMs = num(raw.pausedMs, 1, finishedAt - workout.startedAt);
  // `old` is only for a workout under way.
  const exercises = workout.exercises.map((e) => ({ ...e, sets: e.sets.map(({ old: _, ...s }) => s) }));
  return { inHealth: raw.inHealth !== false, workout: { ...workout, exercises, finishedAt, ...(effort && { effort: Math.round(effort) }), ...(pausedMs && { pausedMs }) } };
}

/** A workout as the watch keeps it, finished or not. */
function readWorkout(raw: Record<string, unknown> | null | undefined, now: number): Workout | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = text(raw.id);
  // A watch keeps a workout until the phone is near, which can take weeks.
  const startedAt = num(raw.startedAt, now - 12 * MONTH, now + 86_400_000);
  if (!id || startedAt === null || !Array.isArray(raw.exercises)) return null;
  const exercises: Workout['exercises'] = [];
  for (const e of raw.exercises as Record<string, unknown>[]) {
    const exerciseId = text(e?.exerciseId);
    if (!exerciseId || !Array.isArray(e.sets)) return null;
    // One made by the user and erased since has no name to show.
    if (!getExercise(exerciseId)) continue;
    const sets: SetEntry[] = [];
    for (const s of e.sets as Record<string, unknown>[]) {
      const [setId, kg, reps] = [text(s?.id), num(s?.kg, 0, 1000), num(s?.reps, 0, 10_800)];
      if (!setId || kg === null || reps === null) return null;
      sets.push({ id: setId, kg, reps: Math.round(reps), rpe: null, done: s.done === true, ...((s.oldKg === true || s.oldReps === true) && { old: { kg: s.oldKg === true, reps: s.oldReps === true } }) });
    }
    if (!sets.length) continue;
    const group = num(e.group, 1, 1000);
    exercises.push({ exerciseId, targetReps: Math.round(num(e.targetReps, 0, 10_800) ?? sets[0].reps), sets, ...(group && { group }) });
  }
  const place = raw.place === 'home' || raw.place === 'travel' ? raw.place : 'gym';
  const routineId = text(raw.routineId);
  const restSeconds = num(raw.restSeconds, 1, 3600);
  return {
    id,
    title: typeof raw.title === 'string' ? raw.title.slice(0, 200) : '',
    place,
    startedAt,
    finishedAt: null,
    exercises,
    ...(routineId && { routineId }),
    ...(restSeconds && { restSeconds }),
    // Edited just now as far as the backup goes, or a workout from yesterday would never be sent to it.
    updatedAt: now,
  };
}

/** The line for the watch on an easier day. */
export const easierLine = (facts: string[]): string => `${facts[0].replace(/, and your usual is .*$/, '').replace(/\.$/, '')}. Go lighter if you need to.`;

export type WatchLive = {
  id: string;
  title: string;
  startedAt: number;
  pausedMs: number;
  pausedAt: number | null;
  resting: boolean;
  /** Just train: one clock, and no exercise it is on. */
  just: boolean;
  at: number | null;
  /** Empty from a watch app older than this one. */
  rows: { exerciseId: string; done: number; of: number }[];
  /** The whole workout so far, to carry on with here. Null from an older watch app. */
  workout: Workout | null;
  /** When the clock of the timed set under way was started. */
  holdFrom: number | null;
  restFrom: number | null;
  restUntil: number | null;
};
/** What is on the watch now, or null. After this long it is more likely that a watch ran flat. */
const LOST = 6 * 3_600_000;
export function readLive(json: string | null, now = Date.now()): WatchLive | null {
  if (!json) return null;
  try {
    const x = JSON.parse(json) as Record<string, unknown> | null;
    const [id, startedAt] = [text(x?.id), num(x?.startedAt, now - LOST, now + 60_000)];
    if (!x || !id || startedAt === null || typeof x.title !== 'string') return null;
    const rows = (Array.isArray(x.rows) ? (x.rows as Record<string, unknown>[]) : []).map((r) => ({ exerciseId: text(r?.e) ?? '', done: num(r?.done, 0, 100) ?? 0, of: num(r?.of, 1, 100) ?? 1 }));
    return { id, title: x.title, startedAt, pausedMs: num(x.pausedMs, 0, LOST) ?? 0, pausedAt: num(x.pausedAt, startedAt, now + 60_000), resting: x.resting === true, just: x.just === true, at: num(x.at, 0, rows.length - 1), rows, workout: readWorkout(x.workout as Record<string, unknown>, now), holdFrom: num(x.holdFrom, startedAt, now + 60_000), restFrom: num(x.restFrom, startedAt, now + 60_000), restUntil: num(x.restUntil, startedAt, now + LOST) };
  } catch {
    return null;
  }
}
