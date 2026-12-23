import { BODY_PARTS, EXERCISES, getExercise, type BodyPart, type Exercise, type Place } from '@/data/exercises';
import { duration, inRounds } from './format';
import { DEFAULT_REST, experienceOf, fits, unloaded, weightsFor, type Setup } from './setup';
import type { Goal, Plan, PlanItem, PlanSession, Profile, Routine, SetEntry, Workout, WorkoutExercise } from './types';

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
  // Up to three days, every session is full body, so each big muscle group is still trained twice.
  2: [
    { title: 'Full body A', parts: ['quads', 'chest', 'back', 'glutes', 'shoulders', 'triceps', 'core'] },
    { title: 'Full body B', parts: ['glutes', 'back', 'chest', 'quads', 'biceps', 'core', 'calves'] },
  ],
  3: [
    { title: 'Full body A', parts: ['quads', 'chest', 'back', 'glutes', 'shoulders', 'core', 'biceps'] },
    { title: 'Full body B', parts: ['glutes', 'back', 'chest', 'quads', 'triceps', 'calves', 'shoulders'] },
    { title: 'Full body C', parts: ['quads', 'chest', 'back', 'glutes', 'biceps', 'core', 'triceps'] },
  ],
  4: [
    { title: 'Upper body A', parts: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
    { title: 'Lower body A', parts: ['quads', 'glutes', 'quads', 'core', 'calves'] },
    { title: 'Upper body B', parts: ['back', 'chest', 'shoulders', 'triceps', 'biceps'] },
    { title: 'Lower body B', parts: ['glutes', 'quads', 'glutes', 'core', 'calves'] },
  ],
  5: [
    { title: 'Push', parts: ['chest', 'shoulders', 'chest', 'triceps'] },
    { title: 'Pull', parts: ['back', 'biceps', 'back', 'core'] },
    { title: 'Legs', parts: ['quads', 'glutes', 'quads', 'glutes', 'calves'] },
    { title: 'Upper body', parts: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
    { title: 'Lower body and core', parts: ['glutes', 'quads', 'calves', 'core'] },
  ],
};

/** Reps to aim for, or seconds when the exercise is timed. */
export function targetReps(ex: Exercise, goal: Goal): number {
  if (ex.target) return ex.target;
  // Bodyweight work is too light for low reps, and small lifts such as raises and curls are hard on the joints at heavy loads.
  return ex.load === 'bodyweight' || ex.small ? Math.max(10, DOSE[goal].reps) : DOSE[goal].reps;
}

/** Back care moves and stretches. They have their own sections, and nothing ever pushes you to do more of them. */
export const isGentle = (ex: Exercise): boolean => !!ex.stretch || !!(ex.backCare && ex.manual);

/** Sets to start with when you add an exercise yourself. */
export const startSets = (ex: Exercise): number => (ex.stretch ? 1 : isGentle(ex) ? 2 : ex.timed === 'cardio' && !inRounds(ex) ? 1 : 3);

type PlanInput = Pick<Profile, 'goal' | 'daysPerWeek' | 'minutes'> & Setup;

/** Changes when the plan would. Parts left at their defaults add nothing, so plans from the first version keep their key. */
export function planKey(p: PlanInput): string {
  const kit = p.equipment?.[p.place];
  return [p.goal, p.daysPerWeek, p.place, ...(p.experience && p.experience !== 'some' ? [p.experience] : []), ...(kit ? [[...kit].sort().join('+')] : []), ...(p.minutes ? [`${p.minutes}min`] : [])].join('/');
}

/** People new to training do one set fewer. Experienced ones do one more, except on heavy strength work. */
function setsFor(p: PlanInput): number {
  const level = experienceOf(p);
  return DOSE[p.goal].sets + (level === 'new' ? -1 : level === 'experienced' && p.goal !== 'strength' ? 1 : 0);
}

/** Rough length in seconds: 40 for a set, or longer for a long timed one, plus the rest, plus a minute to set up each exercise. */
function secondsOf(items: PlanItem[], rest: number): number {
  return items.reduce((t, i) => {
    const ex = getExercise(i.exerciseId);
    return t + i.sets * (Math.max(40, ex?.timed ? i.reps * (ex.perSide ? 2 : 1) : 0) + rest) + 60;
  }, 0);
}

/** Minutes a session takes at the usual rest, without rounding. */
const minutesOf = (items: PlanItem[]) => secondsOf(items, DEFAULT_REST) / 60;

/** Drops sets, then the last exercises, until the session fits the time. */
function trim(items: PlanItem[], minutes: number): PlanItem[] {
  const out = items.map((i) => ({ ...i }));
  while (minutesOf(out) > minutes) {
    const most = Math.max(...out.map((i) => i.sets));
    if (most > 2) out.findLast((i) => i.sets === most)!.sets--;
    else if (out.length > 2) out.pop();
    else break;
  }
  return out;
}

/** Sets for each body part. A muscle that helps counts for half a set, as in the monthly summary. */
export function setsByPart(items: PlanItem[]): Record<BodyPart, number> {
  const out = Object.fromEntries(BODY_PARTS.map((p) => [p, 0])) as Record<BodyPart, number>;
  for (const i of items) {
    const ex = getExercise(i.exerciseId);
    // Stretching a muscle isn't training it.
    if (!ex || ex.stretch) continue;
    for (const part of new Set(ex.muscles.map((m) => m.part))) out[part] += i.sets * (part === ex.bodyPart ? 1 : 0.5);
  }
  return out;
}

/** Weekly sets for a body part after which spare time goes elsewhere. Growth per extra set keeps shrinking, and falls off clearly past about 18. */
const WEEKLY_CAP = { new: 12, some: 18, experienced: 22 };

/** Makes sessions as long as the time allows: more sets first, then more exercises for the body parts with the fewest sets that week. */
function fitTime(week: PlanItem[][], minutes: number, spares: PlanItem[][], maxSets: number, cap: number): PlanItem[][] {
  const out = week.map((items) => trim(items, minutes));
  const room = (item: PlanItem, sets: number) => {
    const part = getExercise(item.exerciseId)!.bodyPart;
    return setsByPart(out.flat())[part] + sets <= cap;
  };
  for (let added = true; added; ) {
    added = false;
    for (const items of out)
      for (const item of items) {
        if (item.sets >= maxSets || !room(item, 1)) continue;
        item.sets++;
        if (minutesOf(items) <= minutes) added = true;
        else item.sets--;
      }
  }
  out.forEach((items, n) => {
    for (;;) {
      const done = setsByPart(out.flat());
      const next = spares[n]
        .filter((i) => !items.some((x) => x.exerciseId === i.exerciseId) && minutesOf([...items, i]) <= minutes && room(i, i.sets))
        .sort((a, b) => done[getExercise(a.exerciseId)!.bodyPart] - done[getExercise(b.exerciseId)!.bodyPart])[0];
      if (!next) break;
      items.push({ ...next });
    }
  });
  return out;
}

const MAX_SETS = { new: 3, some: 4, experienced: 5 };

/**
 * The exercises plans and GymPal pick from by themselves: nothing hand-added only, one version of a move that has an easier
 * one, and stand-ins only when your equipment offers nothing else for that body part.
 */
export function automatic(all: Exercise[], p: Setup): Exercise[] {
  const newcomer = experienceOf(p) === 'new';
  const usable = all.filter((e) => !e.manual && fits(e, p));
  return usable.filter(
    (e) =>
      !(e.easierThan && !newcomer) &&
      !(newcomer && usable.some((x) => x.easierThan === e.id)) &&
      !(e.fallback && usable.some((x) => x.bodyPart === e.bodyPart && !x.fallback)),
  );
}

/** Deterministic plan from plain rules. It works offline and is the fallback when the coach is unavailable. */
export function buildPlan(p: PlanInput, now = Date.now()): Plan {
  const used: Partial<Record<BodyPart, number>> = {};
  const available = automatic(EXERCISES, p);
  // People new to training start with easier movements, and with ones that train several muscles at once.
  if (experienceOf(p) === 'new') available.sort((a, b) => Number(a.level !== 'Beginner') - Number(b.level !== 'Beginner') || Number(BIG.includes(a.bodyPart) && !!a.small) - Number(BIG.includes(b.bodyPart) && !!b.small));
  const sets = setsFor(p);
  const spares: PlanItem[][] = [];
  const sessions = SPLITS[p.daysPerWeek].map((split): PlanSession => {
    const items: PlanItem[] = [];
    for (const part of split.parts) {
      let pool = available.filter((e) => e.bodyPart === part);
      // A big muscle group starts with a big lift, when there is one. Small moves can follow.
      if (BIG.includes(part) && !items.some((i) => getExercise(i.exerciseId)!.bodyPart === part) && pool.some((e) => !e.small)) pool = pool.filter((e) => !e.small);
      // Rotate through the pool so later sessions use the other exercise for the same body part.
      for (let tries = 0; tries < pool.length; tries++) {
        const pick = pool[(used[part] ?? 0) % pool.length];
        used[part] = (used[part] ?? 0) + 1;
        if (!items.some((i) => i.exerciseId === pick.id)) {
          items.push({ exerciseId: pick.id, sets, reps: targetReps(pick, p.goal) });
          break;
        }
      }
    }
    // With few exercises (travel), top up so no session is too short.
    for (const e of available) {
      if (items.length >= 4) break;
      if (!items.some((i) => i.exerciseId === e.id)) items.push({ exerciseId: e.id, sets, reps: targetReps(e, p.goal) });
    }
    spares.push(available.filter((e) => split.parts.includes(e.bodyPart)).map((e) => ({ exerciseId: e.id, sets, reps: targetReps(e, p.goal) })));
    return { title: split.title, note: p.equipment?.[p.place] ? 'Built around the equipment you picked.' : PLACE_NOTE[p.place], items };
  });
  const level = experienceOf(p);
  const week = sessions.map((s) => s.items);
  const timed = p.minutes ? fitTime(week, p.minutes, spares, MAX_SETS[level], WEEKLY_CAP[level]) : week.map((items) => trim(items, 60));
  return { source: 'rules', rules: PLAN_RULES, key: planKey(p), sessions: sessions.map((s, i) => ({ ...s, items: timed[i] })), createdAt: now };
}

/** Raise this when the rules above change enough that saved plans should be made again. */
const PLAN_RULES = 3;

/** True when a saved plan was made by older rules or uses an exercise that is gone. A week the AI wrote is only replaced when an exercise is gone. */
export const outdated = (plan: Plan | null | undefined): boolean =>
  !plan || (plan.source === 'rules' && plan.rules !== PLAN_RULES) || !plan.sessions.every((s) => s.items.every((i) => getExercise(i.exerciseId)));

/** The big muscle groups. */
export const BIG: BodyPart[] = ['quads', 'glutes', 'back', 'chest'];

const PLACE_NOTE: Record<Place, string> = {
  gym: 'Built for a well-equipped gym.',
  home: 'Built for dumbbells, a chair and a mat.',
  travel: 'No equipment beyond a sturdy chair. Quiet enough for a hotel room.',
};

/**
 * Checks a plan written by the AI coach. Anything outside the library, the user's equipment or safe
 * volume is dropped or clamped; returns null when too little survives, so the caller keeps the rules plan.
 */
export function validateCoachPlan(raw: unknown, p: PlanInput, now = Date.now()): Plan | null {
  const sessions = (raw as { sessions?: unknown } | null)?.sessions;
  if (!Array.isArray(sessions) || sessions.length < p.daysPerWeek) return null;
  const clean: PlanSession[] = [];
  for (const s of sessions.slice(0, p.daysPerWeek)) {
    if (!s || typeof s.title !== 'string' || !Array.isArray(s.items)) return null;
    const items: PlanItem[] = [];
    for (const i of s.items) {
      const ex = getExercise(String(i?.exerciseId));
      if (!ex || ex.manual || !fits(ex, p) || items.some((x) => x.exerciseId === ex.id)) continue;
      if (!Number.isFinite(i.sets) || !Number.isFinite(i.reps)) continue;
      items.push({ exerciseId: ex.id, sets: clamp(Math.round(i.sets), 2, experienceOf(p) === 'new' ? 3 : 5), reps: ex.timed || ex.steps ? targetReps(ex, p.goal) : clamp(Math.round(i.reps), ex.small || ex.load === 'bodyweight' ? 8 : 5, 20) });
      if (items.length === 7) break;
    }
    if (items.length < 3) return null;
    clean.push({ title: s.title.slice(0, 40), note: String(s.note ?? '').slice(0, 200), items: p.minutes ? trim(items, p.minutes) : items });
  }
  return { source: 'coach', key: planKey(p), sessions: clean, createdAt: now };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Sessions run in order, whatever day you train, so a missed day never skips a workout. */
export function nextSession(plan: Plan, workouts: Workout[]): { session: PlanSession; index: number } {
  const doneSincePlan = finished(workouts).filter((w) => w.finishedAt! > plan.createdAt && !w.routineId && plan.sessions.some((s) => s.title === w.title));
  const last = doneSincePlan[0];
  const index = last ? (plan.sessions.findIndex((s) => s.title === last.title) + 1) % plan.sessions.length : 0;
  return { session: plan.sessions[index], index };
}

/** Rough length of a session, to the nearest 5 minutes. */
export function estimateMinutes(items: PlanItem[], restSeconds = 80): number {
  return Math.max(5, Math.round(secondsOf(items, restSeconds) / 300) * 5);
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

const FIRST: Record<NonNullable<Profile['experience']>, number> = { new: 1, some: 1, experienced: 1.5 };
const MAX_REPS = 20;
/** Going up by more than this share of the weight costs too many reps, so reps build up first. */
const BIG_JUMP = 0.1;
/** The most reps to add before a big jump. */
const EXTRA_REPS = 6;
/** Reps to reach at one weight, with 2 to spare, so the target is still possible at the next one. From the Epley estimate. */
const readyAt = (target: number, kg: number, next: number) => Math.min(MAX_REPS, target + EXTRA_REPS, Math.max(target, Math.ceil(30 * ((next / kg) * (1 + target / 30) - 1) - 1e-6) - 2));
/** How timed sets grow, in seconds. */
const LONGER = { hold: { step: 5, max: 60 }, rounds: { step: 10, max: 120 }, cardio: { step: 60, max: 1800 } };
/** A standard bar with nothing on it, in kg. Lifts that start lighter are done with a smaller bar. */
const EMPTY_BAR = 20;

/**
 * Next weight and reps, in plain code so it stays predictable:
 *  - every set hit the target at RPE 8 or below: go up one step
 *  - the next step is more than 10% heavier: add a rep at a time first
 *  - missed the target twice in a row at the same weight: drop 10%
 *  - anything else: repeat
 * If you listed your dumbbells, it only ever picks one you have.
 */
export function suggest(ex: Exercise, target: number, workouts: Workout[], setup: Setup = { place: 'gym' }): Suggestion {
  // Sessions without weights never raise or lower what you lift at the gym or at home.
  const light = ex.load !== 'bodyweight' && unloaded(ex, setup);
  if (light) return { kg: 0, reps: Math.max(target, 10), change: 'hold', reason: `No weights ${setup.place === 'travel' ? 'while travelling' : 'here'}. Slow the lowering phase to make it harder.` };
  const history = historyFor(ex.id, ex.load === 'bodyweight' ? workouts : workouts.filter((w) => w.place !== 'travel'));
  const rack = weightsFor(ex, setup);
  /** The heaviest one you have that is no heavier than kg, or your lightest. */
  const pick = (kg: number) => (rack && kg > 0 ? (rack.findLast((w) => w <= kg + 0.05) ?? rack[0]) : round(kg));
  if (!history.length) {
    return {
      kg: pick(Math.round((ex.startKg * FIRST[experienceOf(setup)]) / (ex.stepKg || 1)) * (ex.stepKg || 1)),
      reps: target,
      change: 'first',
      reason: ex.stretch ? 'First time. Go slowly until you feel a gentle pull, never pain.' : isGentle(ex) ? 'First time. Move slowly and stay in a range that doesn’t hurt.' : inRounds(ex) ? 'First time. Keep the rounds short and rest until you have your breath back.' : ex.timed === 'cardio' ? 'First time. Go at a pace where you can still talk.' : ex.timed ? 'First time. Stop as soon as you lose the position.' : ex.load === 'bodyweight' || ex.startKg === 0 ? 'First time. Stop each set with 2 or 3 good reps left.' : 'First time. Start light and change the weight if you have more than 3 reps left.',
    };
  }
  const read = (e: WorkoutExercise) => {
    const sets = e.sets.filter((s) => s.done);
    const kg = Math.max(...sets.map((s) => s.kg));
    const top = sets.filter((s) => s.kg === kg);
    return {
      kg,
      hit: e.sets.every((s) => s.done) && top.every((s) => s.reps >= e.targetReps),
      /** Short of the target itself, not just of extra reps being built up. */
      short: !e.sets.every((s) => s.done) || top.some((s) => s.reps < Math.min(target, e.targetReps)),
      easy: top.every((s) => (s.rpe ?? 8) <= 8),
      target: e.targetReps,
    };
  };
  const last = read(history[0].entry);

  if (ex.load === 'bodyweight') {
    const base = Math.max(target, last.target);
    // These are about moving comfortably, so they never push for more.
    if (isGentle(ex)) return { kg: 0, reps: last.target, change: 'hold', reason: ex.stretch ? 'Same again. Go a little further only if it feels easy.' : 'Same again. Keep it gentle, and only do more if nothing hurt.' };
    if (ex.timed) {
      const { step, max } = LONGER[inRounds(ex) ? 'rounds' : ex.timed];
      if (last.hit && last.easy && base < max) return { kg: 0, reps: Math.min(max, base + step), change: 'up', reason: `You did the full time, so aim for ${duration(Math.min(max, base + step))}.` };
      return { kg: 0, reps: base, change: 'hold', reason: !last.hit ? `Work up to ${duration(base)} on every set.` : ex.timed === 'cardio' ? 'Same time again. Go a little faster if it felt easy.' : 'Same again. Keep the position strict.' };
    }
    if (last.hit && last.easy && base < MAX_REPS) return { kg: 0, reps: base + 1, change: 'up', reason: `You hit every set, so aim for ${base + 1} reps.` };
    return { kg: 0, reps: base, change: 'hold', reason: last.hit ? 'Same again. Slow the lowering phase to make it harder.' : `Work up to ${base} reps on every set.` };
  }
  const heavier = rack ? rack.find((w) => w > last.kg + 0.05) : round(last.kg + ex.stepKg);
  const owned = !rack || rack.some((w) => Math.abs(w - last.kg) < 0.05);
  const bigJump = heavier !== undefined && last.kg > 0 && heavier - last.kg > last.kg * BIG_JUMP + 0.05;
  const limit = heavier === undefined ? MAX_REPS : bigJump ? readyAt(target, last.kg, heavier) : target;
  // Reps already being built up at this weight.
  const building = owned && last.target > target && last.target <= limit ? last.target : target;
  if (last.hit && last.easy && last.target >= target) {
    if (owned) {
      if (last.target < limit) {
        return { kg: last.kg, reps: last.target + 1, change: 'up', reason: heavier === undefined ? 'This is your heaviest dumbbell, so add a rep.' : 'The next weight up is a big jump, so add a rep first.' };
      }
      if (heavier === undefined) return { kg: last.kg, reps: building, change: 'hold', reason: 'You’ve outgrown your heaviest dumbbell. Slow each rep down, or add a heavier one.' };
    }
    if (heavier !== undefined && (owned || !bigJump)) return { kg: heavier, reps: target, change: 'up', reason: 'You hit every set last time with reps to spare, so go up.' };
  }
  const prev = history[1] && read(history[1].entry);
  if (last.short && prev?.short && prev.kg === last.kg && last.kg > 0) {
    const step = ex.stepKg || 1;
    const kg = Math.max(0, Math.min(last.kg - step, Math.floor((last.kg * 0.9) / step) * step));
    if (ex.load === 'barbell' && kg < Math.min(EMPTY_BAR, ex.startKg)) return { kg: last.kg, reps: target, change: 'hold', reason: 'You’re close to an empty bar, so stay here until you hit every set.' };
    return { kg: pick(kg), reps: target, change: 'down', reason: 'You missed reps twice at this weight. Drop a little and build back up.' };
  }
  const kg = pick(last.kg);
  return {
    kg,
    reps: building,
    change: 'hold',
    reason: kg !== last.kg ? 'This is the closest dumbbell you have here to last time’s weight.' : last.hit ? 'Last time was hard. Stay here until it feels easier.' : 'Stay at this weight until you hit every set.',
  };
}

// ---------------------------------------------------------------- workouts

export function makeSets(count: number, kg: number, reps: number): SetEntry[] {
  return Array.from({ length: count }, () => ({ id: newId(), kg, reps, rpe: null, done: false }));
}

/** The longest set worth saving, in seconds. Anything over is a timer left running. */
export const MAX_SECONDS = { hold: 900, cardio: 10_800 };

/** The seconds to log for a set that was timed, for each side when it has two. */
export const timedReps = (ex: Exercise, startedAt: number, now = Date.now()): number => Math.min(MAX_SECONDS[ex.timed!], Math.max(1, Math.round((now - startedAt) / 1000 / (ex.perSide ? 2 : 1))));

export type Session = Pick<PlanSession, 'title' | 'items'> & { routineId?: string; restSeconds?: number };

/** The routine to do next when someone makes their own workouts: the one they've left longest, oldest first when none is done. */
export function nextRoutine(routines: Routine[], workouts: Workout[]): Routine | null {
  const last = (r: Routine) => finished(workouts).find((w) => w.routineId === r.id)?.finishedAt ?? 0;
  return routines.filter((r) => !r.deletedAt && r.items.length).sort((a, b) => last(a) - last(b) || a.updatedAt - b.updatedAt)[0] ?? null;
}

export function startWorkout(session: Session, setup: Setup, workouts: Workout[], now = Date.now()): Workout {
  return {
    id: newId(),
    title: session.title,
    place: setup.place,
    startedAt: now,
    finishedAt: null,
    updatedAt: now,
    ...(session.routineId && { routineId: session.routineId }),
    ...(session.restSeconds && { restSeconds: session.restSeconds }),
    exercises: session.items.flatMap((i) => {
      const ex = getExercise(i.exerciseId);
      if (!ex) return [];
      const s = suggest(ex, i.reps, workouts, setup);
      return [{ exerciseId: i.exerciseId, targetReps: s.reps, sets: makeSets(i.sets, s.kg, s.reps) }];
    }),
  };
}

// ---------------------------------------------------------------- stats

export function setVolume(ex: Exercise | undefined, s: SetEntry): number {
  if (!s.done || !ex || ex.steps) return 0;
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

export function weekStart(t: number): Date {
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
      // Stretching a muscle isn't training it.
      if (!ex || ex.stretch || !done.length) continue;
      const share = new Map<BodyPart, number>();
      for (const m of ex.muscles) share.set(m.part, Math.max(share.get(m.part) ?? 0, m.part === ex.bodyPart ? 1 : 0.5));
      for (const [part, weight] of share) parts.set(part, (parts.get(part) ?? 0) + done.length * weight);
      for (const s of done) {
        const max = ex.steps ? null : oneRepMax(s.kg, s.reps);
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
