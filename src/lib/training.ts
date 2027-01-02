import { BODY_PARTS, EXERCISES, getExercise, type BodyPart, type Exercise, type Place } from '@/data/exercises';
import { duration, inRounds } from './format';
import { DEFAULT_REST, experienceOf, suits, unloaded, weightsFor, type Setup } from './setup';
import { runsOf } from './superset';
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
  endurance: { sets: 3, reps: 15 },
  // The lifting part only. Intervals come after it.
  hiit: { sets: 2, reps: 10 },
};

/** Rest between sets, in seconds, when the goal decides it. Null means the person's usual rest. Short sessions can't fit the longest rests. */
export const restFor = (goal: Goal, minutes = 60): number | null => ({ strength: minutes <= 30 ? 120 : 150, muscle: null, endurance: 45, hiit: 60 })[goal];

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
export function targetReps(ex: Exercise, { goal, experience }: Pick<Profile, 'goal' | 'experience'>): number {
  // New people learn heavy lifts with sets of 8.
  const reps = goal === 'strength' && experience === 'new' ? 8 : DOSE[goal].reps;
  // Moves with a low target are too hard for long sets.
  if (ex.target) return ex.timed || ex.steps || ex.target < 10 ? ex.target : Math.max(ex.target, reps);
  // Bodyweight work is too light for low reps, and small lifts such as raises and curls are hard on the joints at heavy loads.
  return ex.load === 'bodyweight' || ex.small ? Math.max(10, reps) : reps;
}

/** Back care moves and stretches. They have their own sections, and nothing ever pushes you to do more of them. */
export const isGentle = (ex: Exercise): boolean => !!ex.stretch || !!(ex.backCare && ex.manual);

/** Sets to start with when you add an exercise yourself. */
export const startSets = (ex: Exercise): number => (ex.stretch ? 1 : isGentle(ex) ? 2 : ex.timed === 'cardio' && !inRounds(ex) ? 1 : 3);

type PlanInput = Pick<Profile, 'goal' | 'daysPerWeek' | 'minutes'> & Setup;

/** People new to training do one set fewer. Experienced ones do one more, except on heavy strength work. With intervals to come, everyone does two. */
function setsFor(p: PlanInput): number {
  if (p.goal === 'hiit') return DOSE.hiit.sets;
  const level = experienceOf(p);
  return DOSE[p.goal].sets + (level === 'new' ? -1 : level === 'experienced' && p.goal !== 'strength' ? 1 : 0);
}

/** How long the work in one set takes, at the exercise's own tempo. Steps are quick, so they fit in the usual 40 seconds. */
function workSeconds(ex: Exercise | undefined, reps: number): number {
  if (!ex || ex.steps) return 0;
  const { lower, pause, lift } = ex.tempo;
  return reps * (ex.timed ? 1 : lower + pause + lift) * (ex.perSide ? 2 : 1);
}

/** Rough length in seconds: 40 for a set, or longer for long, slow or one-sided ones, plus the rest, plus time to set up each exercise: a minute, or `bare` seconds when it needs nothing. */
function secondsOf(items: PlanItem[], rest: number, bare = 60): number {
  const alone = items.reduce((t, i) => {
    const ex = getExercise(i.exerciseId);
    return t + i.sets * (Math.max(40, workSeconds(ex, i.reps)) + rest) + (ex && !ex.custom && !ex.needs.length ? bare : 60);
  }, 0);
  // A superset rests once a round. Going from one exercise to the next takes a moment instead.
  const saved = runsOf(items).reduce((t, run) => {
    const sets = run.map((i) => items[i].sets);
    return t + (sets.reduce((a, b) => a + b, 0) - Math.max(...sets)) * Math.max(0, rest - SWITCH);
  }, 0);
  return alone - saved;
}
/** Seconds to get to the next exercise of a superset. */
const SWITCH = 15;

/** Minutes a session takes, without rounding. */
const minutesOf = (items: PlanItem[], rest: number) => secondsOf(items, rest) / 60;

/** Drops sets, then the last exercises, until the session fits the time. */
function trim(items: PlanItem[], minutes: number, rest: number): PlanItem[] {
  const out = items.map((i) => ({ ...i }));
  while (minutesOf(out, rest) > minutes) {
    const most = Math.max(...out.map((i) => i.sets));
    if (most > 2) out.findLast((i) => i.sets === most)!.sets--;
    else if (out.length > 2) out.pop();
    else break;
  }
  return out;
}

/**
 * Cuts a ready-made routine to the time someone has. Steady cardio gets shorter first, but keeps half its time next to
 * lifting. Then sets go, and then the last exercises. The exercises of a superset always keep the same number of sets.
 */
export function shorten(items: PlanItem[], minutes: number, rest: number): PlanItem[] {
  const steady = (i: PlanItem) => i.sets === 1 && getExercise(i.exerciseId)?.timed === 'cardio';
  const least = items.every(steady) ? () => 300 : (reps: number) => Math.max(300, reps / 2);
  const out = items.map((i) => ({ ...i, floor: least(i.reps) }));
  while (minutesOf(out, rest) > minutes) {
    const long = out.filter((i) => steady(i) && i.reps - 60 >= i.floor).sort((a, b) => b.reps - a.reps)[0];
    const runs = runsOf(out).filter((run) => !steady(out[run[0]]));
    const most = Math.max(0, ...runs.flat().map((i) => out[i].sets));
    if (long) long.reps -= 60;
    else if (most > 2) for (const i of runs.findLast((run) => run.some((x) => out[x].sets === most))!) out[i].sets = Math.min(out[i].sets, most - 1);
    else if (runs.length > 2) {
      // Cardio is there for a reason, so what it ends with stays as long as there is something else to drop.
      const lifts = runs.filter((run) => run.every((i) => getExercise(out[i].exerciseId)?.timed !== 'cardio'));
      const last = (lifts.length > 1 ? lifts : runs).at(-1)!;
      out.splice(last[0], last.length);
    } else break;
  }
  return out.map(({ floor: _, ...i }) => i);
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
function fitTime(week: PlanItem[][], limits: number[], spares: PlanItem[][], maxSets: number, cap: number, rest: number, longest: number): PlanItem[][] {
  const out = week.map((items, n) => trim(items, limits[n], rest));
  const room = (item: PlanItem, sets: number) => {
    const part = getExercise(item.exerciseId)!.bodyPart;
    return setsByPart(out.flat())[part] + sets <= cap;
  };
  for (let added = true; added; ) {
    added = false;
    out.forEach((items, n) => {
      for (const item of items) {
        if (item.sets >= maxSets || !room(item, 1)) continue;
        item.sets++;
        if (minutesOf(items, rest) <= limits[n]) added = true;
        else item.sets--;
      }
    });
  }
  out.forEach((items, n) => {
    while (items.length < longest) {
      const done = setsByPart(out.flat());
      const next = spares[n]
        .filter((i) => !items.some((x) => x.exerciseId === i.exerciseId) && minutesOf([...items, i], rest) <= limits[n] && room(i, i.sets))
        .sort((a, b) => done[getExercise(a.exerciseId)!.bodyPart] - done[getExercise(b.exerciseId)!.bodyPart])[0];
      if (!next) break;
      items.push({ ...next });
    }
  });
  return out;
}

const MAX_SETS = { new: 3, some: 4, experienced: 5 };
/** Short rests leave time for a very long list. This keeps it doable, with room for intervals after. */
const maxItems = (goal: Goal) => (goal === 'hiit' ? 7 : 8);

/**
 * The exercises plans and GymPal pick from by themselves: nothing hand-added only, one version of a move that has an easier
 * one, and stand-ins only when your equipment offers nothing else for that body part.
 */
export function automatic(all: Exercise[], p: Setup): Exercise[] {
  const newcomer = experienceOf(p) === 'new';
  const usable = all.filter((e) => !e.manual && suits(e, p));
  return usable.filter(
    (e) =>
      !(e.easierThan && !newcomer) &&
      !(newcomer && usable.some((x) => x.easierThan === e.id)) &&
      !(e.fallback && usable.some((x) => x.bodyPart === e.bodyPart && !x.fallback)),
  );
}

/**
 * Leaves out exercises that don't suit the goal, while a body part has others: heavy barbell lifts for long, tiring sets,
 * and bodyweight moves you can do many of when the aim is strength.
 */
export function suitsGoal(pool: Exercise[], goal: Goal): Exercise[] {
  const wrong = (e: Exercise) =>
    goal === 'endurance' ? e.load === 'barbell' && !e.small : goal === 'strength' && BIG.includes(e.bodyPart) && (e.target ?? (e.load === 'bodyweight' ? 10 : 0)) > 8;
  return pool.filter((e) => !wrong(e) || !pool.some((x) => x.bodyPart === e.bodyPart && !x.small && !wrong(x)));
}

/** Rounds of hard cardio that plans and GymPal use for the HIIT goal. Machines first, then ones that need nothing or a rope. */
const INTERVALS = ['rowing-machine', 'exercise-bike', 'battle-ropes', 'ski-trainer', 'elliptical', 'stair-climber', 'jump-rope', 'mountain-climber', 'high-knees', 'skater', 'jumping-jack', 'butt-kicks'];
export const INTERVAL = { work: 30, rest: 60 };

/** The interval exercises someone can do here. New people get no sideways jumping. */
export const intervalsFor = (p: Setup): Exercise[] => INTERVALS.map((id) => getExercise(id)!).filter((e) => suits(e, p) && !(experienceOf(p) === 'new' && e.level !== 'Beginner'));

/** Which sessions of a HIIT week end with intervals. Never more than three, and spaced out so there is time to recover. */
const hasIntervals = (n: number, days: number) => days < 4 || n % 2 === 0;
const intervalRounds = (minutes: number) => (minutes <= 30 ? 4 : 6);
/** Minutes of a planned session kept for intervals. */
const intervalMinutes = (minutes: number) => (intervalRounds(minutes) * (40 + INTERVAL.rest) + 60) / 60;

/** Puts intervals at the end of a HIIT week's sessions, taking turns between exercises. */
function addIntervals(week: PlanItem[][], p: PlanInput, minutes: number): PlanItem[][] {
  const pool = intervalsFor(p);
  let used = 0;
  return week.map((items, n) => (hasIntervals(n, p.daysPerWeek) ? [...items, { exerciseId: pool[used++ % Math.min(3, pool.length)].id, sets: intervalRounds(minutes), reps: INTERVAL.work }] : items));
}

/** Deterministic plan from plain rules. It works offline and is the fallback when the coach is unavailable. */
export function buildPlan(p: PlanInput, now = Date.now()): Plan {
  const used: Partial<Record<BodyPart, number>> = {};
  const available = suitsGoal(automatic(EXERCISES, p), p.goal);
  const rest = restFor(p.goal, p.minutes);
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
          items.push({ exerciseId: pick.id, sets, reps: targetReps(pick, p) });
          break;
        }
      }
    }
    // With few exercises (travel), top up so no session is too short.
    for (const e of available) {
      if (items.length >= 4) break;
      if (!items.some((i) => i.exerciseId === e.id)) items.push({ exerciseId: e.id, sets, reps: targetReps(e, p) });
    }
    spares.push(available.filter((e) => split.parts.includes(e.bodyPart)).map((e) => ({ exerciseId: e.id, sets, reps: targetReps(e, p) })));
    return { title: split.title, note: p.equipment?.[p.place] ? 'Built around the equipment you picked.' : PLACE_NOTE[p.place], items, ...(rest && { restSeconds: rest }) };
  });
  const level = experienceOf(p);
  const week = sessions.map((s) => s.items);
  const minutes = p.minutes ?? 60;
  const limits = week.map((_, n) => minutes - (p.goal === 'hiit' && hasIntervals(n, p.daysPerWeek) ? intervalMinutes(minutes) : 0));
  const lifts = p.minutes ? fitTime(week, limits, spares, p.goal === 'hiit' ? 3 : MAX_SETS[level], WEEKLY_CAP[level], rest ?? DEFAULT_REST, maxItems(p.goal)) : week.map((items, n) => trim(items, limits[n], rest ?? DEFAULT_REST));
  const timed = p.goal === 'hiit' ? addIntervals(lifts, p, minutes) : lifts;
  return { source: 'rules', rules: PLAN_RULES, sessions: sessions.map((s, i) => ({ ...s, items: timed[i] })), createdAt: now };
}

/** Raise this when the rules above change. Only matters for plans saved before weeks were made of routines. */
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
  const rest = restFor(p.goal, p.minutes);
  const hiit = p.goal === 'hiit';
  for (const s of sessions.slice(0, p.daysPerWeek)) {
    if (!s || typeof s.title !== 'string' || !Array.isArray(s.items)) return null;
    const items: PlanItem[] = [];
    for (const i of s.items) {
      const ex = getExercise(String(i?.exerciseId));
      if (!ex || ex.manual || !suits(ex, p) || items.some((x) => x.exerciseId === ex.id)) continue;
      if (!Number.isFinite(i.sets) || !Number.isFinite(i.reps)) continue;
      items.push({ exerciseId: ex.id, sets: clamp(Math.round(i.sets), 2, experienceOf(p) === 'new' ? 3 : 5), reps: ex.timed || ex.steps ? targetReps(ex, p) : clamp(Math.round(i.reps), ex.small || ex.load === 'bodyweight' ? 8 : 5, 20) });
      if (items.length === 7) break;
    }
    if (items.length < 3) return null;
    const minutes = p.minutes && p.minutes - (hiit && hasIntervals(clean.length, p.daysPerWeek) ? intervalMinutes(p.minutes) : 0);
    clean.push({ title: s.title.slice(0, 40), note: String(s.note ?? '').slice(0, 200), items: minutes ? trim(items, minutes, rest ?? DEFAULT_REST) : items, ...(rest && { restSeconds: rest }) });
  }
  const withRounds = hiit ? addIntervals(clean.map((s) => s.items), p, p.minutes ?? 60) : null;
  return { source: 'coach', sessions: withRounds ? clean.map((s, i) => ({ ...s, items: withRounds[i] })) : clean, createdAt: now };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Rough length of a session, to the nearest 5 minutes. Planning leaves a little more room than this for moves on the floor. */
export function estimateMinutes(items: PlanItem[], restSeconds = 80): number {
  return Math.max(5, Math.round(secondsOf(items, restSeconds, 30) / 300) * 5);
}

/** Rough minutes left in a live workout: to the nearest 5, or to the minute near the end. */
export function minutesLeft(w: Workout, restSeconds: number): number {
  const left = w.exercises.flatMap((e) => {
    const open = e.sets.filter((s) => !s.done);
    return open.length ? [{ exerciseId: e.exerciseId, sets: open.length, reps: open[0].reps, group: e.group }] : [];
  });
  if (!left.length) return 0;
  const minutes = secondsOf(left, restSeconds, 30) / 60;
  return minutes < 10 ? Math.max(1, Math.round(minutes)) : Math.round(minutes / 5) * 5;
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

/**
 * What you did last time, or null. Weights from a trip only count while you're away, as in `suggest`.
 * With no weights here, only sessions without weights are any use, and the other way round.
 */
export function lastTime(ex: Exercise, workouts: Workout[], setup: Setup): { sets: SetEntry[]; routineId?: string } | null {
  const loaded = ex.load !== 'bodyweight';
  const light = loaded && unloaded(ex, setup);
  const past = finished(workouts)
    .filter((w) => !loaded || setup.place === 'travel' || w.place !== 'travel')
    .flatMap((w) => w.exercises.filter((e) => e.exerciseId === ex.id).map((e) => ({ sets: e.sets.filter((s) => s.done), routineId: w.routineId })))
    .filter((p) => p.sets.length);
  if (!loaded) return past[0] ?? null;
  const same = past.find((p) => p.sets.some((s) => s.kg > 0) !== light);
  return same ?? (light ? null : (past[0] ?? null));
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
  const past = historyFor(ex.id, ex.load === 'bodyweight' ? workouts : workouts.filter((w) => w.place !== 'travel'));
  // A weight for sets of 6 says little about sets of 15, so only sets of about this length count when there are any.
  // Reps built up on the heaviest dumbbell you have count too, however many there are.
  const rack = weightsFor(ex, setup);
  const topped = (h: (typeof past)[number]) => !!rack?.length && h.entry.sets.some((s) => s.kg >= rack[rack.length - 1] - 0.05);
  const alike = past.filter((h) => h.entry.targetReps >= target - 3 && (h.entry.targetReps <= target + EXTRA_REPS || topped(h)));
  const history = ex.load === 'bodyweight' || !alike.length ? past : alike;
  /** The heaviest one you have that is no heavier than kg, or your lightest. */
  const pick = (kg: number) => (rack && kg > 0 ? (rack.findLast((w) => w <= kg + 0.05) ?? rack[0]) : round(kg));
  if (!history.length) {
    return {
      kg: pick(Math.round((ex.startKg * FIRST[experienceOf(setup)]) / (ex.stepKg || 1)) * (ex.stepKg || 1)),
      reps: target,
      change: 'first',
      reason: ex.stretch ? 'First time. Go slowly until you feel a gentle pull, never pain.' : isGentle(ex) ? 'First time. Move slowly and stay in a range that doesn’t hurt.' : inRounds(ex) ? 'First time. Keep the rounds short and rest until you have your breath back.' : ex.timed === 'cardio' && target <= 240 ? 'First time. Go hard, but keep enough back to finish every round.' : ex.timed === 'cardio' ? 'First time. Go at a pace where you can still talk.' : ex.timed ? 'First time. Stop as soon as you lose the position.' : ex.load === 'bodyweight' || ex.startKg === 0 ? 'First time. Stop each set with 2 or 3 good reps left.' : 'First time. Start light and change the weight if you have more than 3 reps left.',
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
  if (!alike.length && ex.load !== 'bodyweight' && last.kg > 0) {
    // The Epley estimate of the same effort at the new length, rounded down, and never a jump up on a guess.
    const step = ex.stepKg || 1;
    const same = Math.floor((last.kg * (1 + last.target / 30)) / (1 + target / 30) / step + 1e-6) * step;
    const kg = pick(Math.max(ex.load === 'barbell' ? Math.min(EMPTY_BAR, ex.startKg) : step, Math.min(last.kg, same)));
    return { kg, reps: target, change: 'hold', reason: target < last.target ? 'These sets are shorter than last time, so go up if you have more than 3 reps left.' : kg < last.kg ? 'Lighter than last time, because these sets are longer.' : 'These sets are longer than last time. Stop when your form slips.' };
  }

  if (ex.load === 'bodyweight') {
    const base = Math.max(target, last.target);
    // These are about moving comfortably, so they never push for more.
    if (isGentle(ex)) return { kg: 0, reps: target, change: 'hold', reason: ex.stretch ? 'Same again. Go a little further only if it feels easy.' : 'Same again. Keep it gentle, and only do more if nothing hurt.' };
    if (ex.timed) {
      // Intervals on a machine stay the same length, and get harder by going faster.
      if (ex.timed === 'cardio' && !inRounds(ex) && history[0].entry.sets.length > 2) return { kg: 0, reps: target, change: 'hold', reason: last.hit && last.easy ? 'Same rounds again. Go a little faster.' : 'Same rounds again. Go hard, but finish every one.' };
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

/**
 * An exercise as it opens in a workout: last time's numbers, or a starting suggestion when there are none or you
 * don't have those dumbbells here. The target is still the suggested one, so matching last time isn't taken for progress.
 * A timed set that stopped before half its time doesn't come back: it was cut short, and would only be a wrong aim for next time.
 * `keep` also brings back sets you added last time.
 */
export function opening(ex: Exercise, item: Pick<PlanItem, 'sets' | 'reps'>, workouts: Workout[], setup: Setup, keep: (routineId?: string) => boolean = () => false): WorkoutExercise {
  const s = suggest(ex, item.reps, workouts, setup);
  const last = lastTime(ex, workouts, setup);
  const rack = weightsFor(ex, setup);
  const owned = !rack || last?.sets.every((p) => !p.kg || rack.some((w) => Math.abs(w - p.kg) < 0.05));
  if (!last || !owned) return { exerciseId: ex.id, targetReps: s.reps, sets: makeSets(item.sets, s.kg, s.reps) };
  const count = keep(last.routineId) ? Math.max(item.sets, last.sets.length) : item.sets;
  return {
    exerciseId: ex.id,
    targetReps: s.reps,
    sets: Array.from({ length: count }, (_, i) => {
      const { kg, reps } = last.sets[Math.min(i, last.sets.length - 1)];
      const cut = !!ex.timed && reps < s.reps / 2;
      return { id: newId(), kg, reps: cut ? s.reps : reps, rpe: null, done: false, old: { kg: true, reps: !cut } };
    }),
  };
}

/** The longest set worth saving, in seconds. Anything over is a timer left running. */
export const MAX_SECONDS = { hold: 900, cardio: 10_800 };

/** The seconds to log for a set that was timed, for each side when it has two. */
export const timedReps = (ex: Exercise, startedAt: number, now = Date.now()): number => Math.min(MAX_SECONDS[ex.timed!], Math.max(1, Math.round((now - startedAt) / 1000 / (ex.perSide ? 2 : 1))));

export type Session = Pick<PlanSession, 'title' | 'items'> & { routineId?: string; restSeconds?: number };

/** In the person's list: not deleted and not archived. */
export const listed = (r: Routine): boolean => !r.deletedAt && !r.archived;

/** The routine to do next when someone makes their own workouts: the one they've left longest, oldest first when none is done. */
export function nextRoutine(routines: Routine[], workouts: Workout[]): Routine | null {
  const last = (r: Routine) => finished(workouts).find((w) => w.routineId === r.id)?.finishedAt ?? 0;
  return routines.filter((r) => listed(r) && r.items.length).sort((a, b) => last(a) - last(b) || a.updatedAt - b.updatedAt)[0] ?? null;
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
      return [{ ...opening(ex, i, workouts, setup, (from) => !!from && from === session.routineId), ...(i.group && { group: i.group }) }];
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
