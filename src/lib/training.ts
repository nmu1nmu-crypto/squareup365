import { EXERCISES, getExercise, type BodyPart, type Exercise, type Place } from '@/data/exercises';
import type { Goal, Plan, PlanItem, PlanSession, Profile, SetEntry, Workout, WorkoutExercise } from './types';

export function newId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
}

// ---------------------------------------------------------------- weekly plan

const DOSE: Record<Goal, { sets: number; reps: number }> = {
  strength: { sets: 4, reps: 6 },
  muscle: { sets: 3, reps: 10 },
  fitness: { sets: 3, reps: 12 },
};

type Split = { title: string; parts: BodyPart[] };
const SPLITS: Record<Profile['daysPerWeek'], Split[]> = {
  2: [
    { title: 'Full body A', parts: ['quads', 'chest', 'back', 'shoulders', 'core'] },
    { title: 'Full body B', parts: ['glutes', 'back', 'chest', 'biceps', 'triceps', 'core'] },
  ],
  3: [
    { title: 'Push', parts: ['chest', 'chest', 'shoulders', 'shoulders', 'triceps'] },
    { title: 'Pull & core', parts: ['back', 'back', 'biceps', 'biceps', 'core'] },
    { title: 'Legs', parts: ['quads', 'quads', 'glutes', 'glutes', 'core'] },
  ],
  4: [
    { title: 'Upper body A', parts: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
    { title: 'Lower body A', parts: ['quads', 'glutes', 'quads', 'core'] },
    { title: 'Upper body B', parts: ['back', 'chest', 'shoulders', 'triceps', 'biceps'] },
    { title: 'Lower body B', parts: ['glutes', 'quads', 'glutes', 'core'] },
  ],
};

export function targetReps(ex: Exercise, goal: Goal): number {
  // Light bodyweight and core work needs more reps than a loaded lift.
  return ex.load === 'bodyweight' ? Math.max(10, DOSE[goal].reps) : DOSE[goal].reps;
}

export function planKey(p: Pick<Profile, 'goal' | 'daysPerWeek' | 'place'>): string {
  return `${p.goal}/${p.daysPerWeek}/${p.place}`;
}

/** Deterministic plan from plain rules. It works offline and is the fallback when the coach is unavailable. */
export function buildPlan(p: Pick<Profile, 'goal' | 'daysPerWeek' | 'place'>, now = Date.now()): Plan {
  const used: Partial<Record<BodyPart, number>> = {};
  const available = EXERCISES.filter((e) => e.places.includes(p.place));
  const sessions = SPLITS[p.daysPerWeek].map((split): PlanSession => {
    const items: PlanItem[] = [];
    for (const part of split.parts) {
      const pool = available.filter((e) => e.bodyPart === part);
      // Rotate through the pool so later sessions use the other exercise for the same body part.
      for (let tries = 0; tries < pool.length; tries++) {
        const pick = pool[(used[part] ?? 0) % pool.length];
        used[part] = (used[part] ?? 0) + 1;
        if (!items.some((i) => i.exerciseId === pick.id)) {
          items.push({ exerciseId: pick.id, sets: DOSE[p.goal].sets, reps: targetReps(pick, p.goal) });
          break;
        }
      }
    }
    // With few exercises (travel), top up so no session is too short.
    for (const e of available) {
      if (items.length >= 4) break;
      if (!items.some((i) => i.exerciseId === e.id)) items.push({ exerciseId: e.id, sets: DOSE[p.goal].sets, reps: targetReps(e, p.goal) });
    }
    return { title: split.title, note: PLACE_NOTE[p.place], items };
  });
  return { source: 'rules', key: planKey(p), sessions, createdAt: now };
}

const PLACE_NOTE: Record<Place, string> = {
  gym: 'Uses dumbbells, a bench and the cable machine.',
  home: 'Built for dumbbells, a chair and a mat.',
  travel: 'No equipment beyond a sturdy chair. Quiet enough for a hotel room.',
};

/**
 * Checks a plan written by the AI coach. Anything outside the library, the user's equipment or safe
 * volume is dropped or clamped; returns null when too little survives, so the caller keeps the rules plan.
 */
export function validateCoachPlan(raw: unknown, p: Pick<Profile, 'goal' | 'daysPerWeek' | 'place'>, now = Date.now()): Plan | null {
  const sessions = (raw as { sessions?: unknown } | null)?.sessions;
  if (!Array.isArray(sessions) || sessions.length < p.daysPerWeek) return null;
  const clean: PlanSession[] = [];
  for (const s of sessions.slice(0, p.daysPerWeek)) {
    if (!s || typeof s.title !== 'string' || !Array.isArray(s.items)) return null;
    const items: PlanItem[] = [];
    for (const i of s.items) {
      const ex = getExercise(String(i?.exerciseId));
      if (!ex || !ex.places.includes(p.place) || items.some((x) => x.exerciseId === ex.id)) continue;
      if (!Number.isFinite(i.sets) || !Number.isFinite(i.reps)) continue;
      items.push({ exerciseId: ex.id, sets: clamp(Math.round(i.sets), 2, 5), reps: clamp(Math.round(i.reps), 5, 20) });
      if (items.length === 7) break;
    }
    if (items.length < 3) return null;
    clean.push({ title: s.title.slice(0, 40), note: String(s.note ?? '').slice(0, 200), items });
  }
  return { source: 'coach', key: planKey(p), sessions: clean, createdAt: now };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Sessions run in order, whatever day you train, so a missed day never skips a workout. */
export function nextSession(plan: Plan, workouts: Workout[]): { session: PlanSession; index: number } {
  const doneSincePlan = finished(workouts).filter((w) => w.finishedAt! > plan.createdAt && plan.sessions.some((s) => s.title === w.title));
  const last = doneSincePlan[0];
  const index = last ? (plan.sessions.findIndex((s) => s.title === last.title) + 1) % plan.sessions.length : 0;
  return { session: plan.sessions[index], index };
}

/** Rough length: 40 seconds a set plus 80 seconds rest, plus a minute to set up each exercise. */
export function estimateMinutes(items: PlanItem[]): number {
  const seconds = items.reduce((t, i) => t + i.sets * 120 + 60, 0);
  return Math.max(5, Math.round(seconds / 300) * 5);
}

// ---------------------------------------------------------------- history

/** Finished, not deleted, newest first. */
export function finished(workouts: Workout[]): Workout[] {
  return workouts.filter((w) => w.finishedAt && !w.deletedAt).sort((a, b) => b.finishedAt! - a.finishedAt!);
}

export function historyFor(exerciseId: string, workouts: Workout[]): { at: number; entry: WorkoutExercise }[] {
  return finished(workouts).flatMap((w) =>
    w.exercises.filter((e) => e.exerciseId === exerciseId && e.sets.some((s) => s.done)).map((entry) => ({ at: w.finishedAt!, entry })),
  );
}

// ---------------------------------------------------------------- progression

export type Suggestion = { kg: number; reps: number; reason: string; change: 'first' | 'up' | 'hold' | 'down' };

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Next weight and reps, in plain code so it stays predictable:
 *  - every set hit the target at RPE 8 or below: go up one step
 *  - missed the target twice in a row at the same weight: drop 10%
 *  - anything else: repeat
 */
export function suggest(ex: Exercise, target: number, workouts: Workout[], place: Place = 'gym'): Suggestion {
  // Travel sessions have no weights, so they never raise or lower what you lift at the gym or at home.
  const travelling = place === 'travel';
  const history = historyFor(ex.id, ex.load === 'bodyweight' ? workouts : workouts.filter((w) => (w.place === 'travel') === travelling));
  if (travelling && ex.load !== 'bodyweight') return { kg: 0, reps: Math.max(target, 10), change: 'hold', reason: 'No weights while travelling. Slow the lowering phase to make it harder.' };
  if (!history.length) {
    return {
      kg: ex.startKg,
      reps: target,
      change: 'first',
      reason: ex.load === 'bodyweight' || ex.startKg === 0 ? 'First time. Stop each set with 2 or 3 good reps left.' : 'First time. Start light and change the weight if you have more than 3 reps left.',
    };
  }
  const read = (e: WorkoutExercise) => {
    const sets = e.sets.filter((s) => s.done);
    const kg = Math.max(...sets.map((s) => s.kg));
    const top = sets.filter((s) => s.kg === kg);
    return {
      kg,
      minReps: Math.min(...top.map((s) => s.reps)),
      hit: e.sets.every((s) => s.done) && top.every((s) => s.reps >= e.targetReps),
      easy: top.every((s) => (s.rpe ?? 8) <= 8),
      target: e.targetReps,
    };
  };
  const last = read(history[0].entry);

  if (ex.load === 'bodyweight') {
    const base = Math.max(target, last.target);
    if (last.hit && last.easy && base < 20) return { kg: 0, reps: base + 1, change: 'up', reason: `You hit every set, so aim for ${base + 1} reps.` };
    return { kg: 0, reps: base, change: 'hold', reason: last.hit ? 'Same again. Slow the lowering phase to make it harder.' : `Work up to ${base} reps on every set.` };
  }
  if (last.hit && last.easy && last.target >= target) {
    return { kg: round(last.kg + ex.stepKg), reps: target, change: 'up', reason: 'You hit every set last time with reps to spare, so go up.' };
  }
  const prev = history[1] && read(history[1].entry);
  if (!last.hit && prev && !prev.hit && prev.kg === last.kg && last.kg > 0) {
    const kg = Math.max(0, Math.min(last.kg - ex.stepKg, Math.floor((last.kg * 0.9) / ex.stepKg) * ex.stepKg));
    return { kg: round(kg), reps: target, change: 'down', reason: 'You missed reps twice at this weight. Drop a little and build back up.' };
  }
  return {
    kg: last.kg,
    reps: target,
    change: 'hold',
    reason: last.hit ? 'Last time was hard. Stay here until it feels easier.' : 'Stay at this weight until you hit every set.',
  };
}

// ---------------------------------------------------------------- workouts

export function makeSets(count: number, kg: number, reps: number): SetEntry[] {
  return Array.from({ length: count }, () => ({ id: newId(), kg, reps, rpe: null, done: false }));
}

export function startWorkout(session: PlanSession, place: Place, workouts: Workout[], now = Date.now()): Workout {
  return {
    id: newId(),
    title: session.title,
    place,
    startedAt: now,
    finishedAt: null,
    updatedAt: now,
    exercises: session.items.map((i) => {
      const s = suggest(getExercise(i.exerciseId)!, i.reps, workouts, place);
      return { exerciseId: i.exerciseId, targetReps: s.reps, sets: makeSets(i.sets, s.kg, s.reps) };
    }),
  };
}

// ---------------------------------------------------------------- stats

export function setVolume(ex: Exercise | undefined, s: SetEntry): number {
  if (!s.done || !ex) return 0;
  return s.kg * s.reps * (ex.load === 'pair' ? 2 : 1) * (ex.perSide ? 2 : 1);
}

export function workoutVolume(w: Workout): number {
  return w.exercises.reduce((t, e) => t + e.sets.reduce((v, s) => v + setVolume(getExercise(e.exerciseId), s), 0), 0);
}

/** Epley estimate. Unreliable above 12 reps, so those sets are ignored. */
export function oneRepMax(kg: number, reps: number): number | null {
  if (kg <= 0 || reps < 1 || reps > 12) return null;
  return reps === 1 ? kg : kg * (1 + reps / 30);
}

const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

export function daysTrainedInYear(workouts: Workout[], now = Date.now()): number {
  const year = new Date(now).getFullYear();
  return new Set(finished(workouts).filter((w) => new Date(w.finishedAt!).getFullYear() === year).map((w) => dayKey(w.finishedAt!))).size;
}

function weekStart(t: number): Date {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** Weeks in a row with at least one workout. Rest days never break it, and this week counts once you train. */
export function weekStreak(workouts: Workout[], now = Date.now()): number {
  const weeks = new Set(finished(workouts).map((w) => weekStart(w.finishedAt!).getTime()));
  const cursor = weekStart(now);
  if (!weeks.has(cursor.getTime())) cursor.setDate(cursor.getDate() - 7);
  let n = 0;
  while (weeks.has(cursor.getTime())) {
    n++;
    cursor.setDate(cursor.getDate() - 7);
  }
  return n;
}

export type MonthStats = {
  count: number;
  previousCount: number;
  /** Volume in kg for each day of the month. */
  byDay: { volume: number; trained: boolean }[];
  volume: number;
  previousVolume: number;
  bestLift: { exerciseId: string; kg: number } | null;
  /** Completed sets per body part. A muscle that only assists counts for half a set. */
  parts: { part: BodyPart; sets: number }[];
};

export function monthStats(workouts: Workout[], year: number, month: number): MonthStats {
  const within = (y: number, m: number) => {
    const from = new Date(y, m, 1).getTime();
    const to = new Date(y, m + 1, 1).getTime();
    return finished(workouts).filter((w) => w.finishedAt! >= from && w.finishedAt! < to);
  };
  const now = within(year, month);
  const before = within(year, month - 1);
  const byDay = Array.from({ length: new Date(year, month + 1, 0).getDate() }, () => ({ volume: 0, trained: false }));
  const parts = new Map<BodyPart, number>();
  let bestLift: MonthStats['bestLift'] = null;
  for (const w of now) {
    const day = byDay[new Date(w.finishedAt!).getDate() - 1];
    day.trained = true;
    day.volume += workoutVolume(w);
    for (const e of w.exercises) {
      const ex = getExercise(e.exerciseId);
      const done = e.sets.filter((s) => s.done);
      if (!ex || !done.length) continue;
      const share = new Map<BodyPart, number>();
      for (const m of ex.muscles) share.set(m.part, Math.max(share.get(m.part) ?? 0, m.part === ex.bodyPart ? 1 : 0.5));
      for (const [part, weight] of share) parts.set(part, (parts.get(part) ?? 0) + done.length * weight);
      for (const s of done) {
        const max = oneRepMax(s.kg, s.reps);
        if (max && (!bestLift || max > bestLift.kg)) bestLift = { exerciseId: ex.id, kg: max };
      }
    }
  }
  return {
    count: now.length,
    previousCount: before.length,
    byDay,
    volume: now.reduce((t, w) => t + workoutVolume(w), 0),
    previousVolume: before.reduce((t, w) => t + workoutVolume(w), 0),
    bestLift,
    parts: [...parts].map(([part, sets]) => ({ part, sets })).sort((a, b) => b.sets - a.sets),
  };
}
