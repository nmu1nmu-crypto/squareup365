import { BODY_PARTS, getExercise, type BodyPart } from '@/data/exercises';
import type { WorkoutStats } from './health';
import { goalsOf } from './setup';
import { finished, oneRepMax, weekStart, workoutVolume } from './training';
import type { Goals, Measure, Profile, Workout } from './types';

const startOfMonth = (t: number, offset = 0) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth() + offset, 1).getTime();
};
const startOfYear = (t: number) => new Date(new Date(t).getFullYear(), 0, 1).getTime();
/** Moves by whole calendar weeks, so a clock change never shifts the boundary. */
export function addWeeks(start: number, n: number): number {
  const d = new Date(start);
  d.setDate(d.getDate() + n * 7);
  return d.getTime();
}

/** Finished workouts in [from, to). */
const between = (workouts: Workout[], from: number, to = Infinity) => finished(workouts).filter((w) => w.finishedAt! >= from && w.finishedAt! < to);

// ---------------------------------------------------------------- goals

export type GoalProgress = { key: keyof Goals; label: string; done: number; target: number };

/** Workouts finished this week, month and year against the goals. */
export function goalProgress(workouts: Workout[], profile: Pick<Profile, 'goals' | 'daysPerWeek'>, now = Date.now()): GoalProgress[] {
  const goals = goalsOf(profile);
  return [
    { key: 'week', label: 'Week', done: between(workouts, weekStart(now).getTime()).length, target: goals.week },
    { key: 'month', label: 'Month', done: between(workouts, startOfMonth(now)).length, target: goals.month },
    { key: 'year', label: 'Year', done: between(workouts, startOfYear(now)).length, target: goals.year },
  ];
}

// ---------------------------------------------------------------- personal bests

export type Best = { exerciseId: string; at: number; workoutId: string; kind: 'max' | 'reps' | 'time'; value: number };

/** The best set of one exercise in one workout: estimated one-rep max, or reps or seconds when there is no weight. */
function bestOf(w: Workout, index: number): Omit<Best, 'at' | 'workoutId'> | null {
  const e = w.exercises[index];
  const ex = getExercise(e.exerciseId);
  // Holding a stretch for longer isn't a record worth chasing.
  if (!ex || ex.stretch || ex.steps) return null;
  const done = e.sets.filter((s) => s.done);
  if (ex.load === 'bodyweight') {
    const reps = Math.max(0, ...done.map((s) => s.reps));
    return reps ? { exerciseId: ex.id, kind: ex.timed ? 'time' : 'reps', value: reps } : null;
  }
  const max = Math.max(0, ...done.map((s) => oneRepMax(s.kg, s.reps) ?? 0));
  return max ? { exerciseId: ex.id, kind: 'max', value: max } : null;
}

/** Every time a previous best was beaten, oldest first. The first time you do an exercise sets the mark and doesn't count. */
export function personalBests(workouts: Workout[]): Best[] {
  const marks = new Map<string, number>();
  const found: Best[] = [];
  for (const w of finished(workouts).reverse()) {
    const today = new Map<string, Best>();
    w.exercises.forEach((_, i) => {
      const b = bestOf(w, i);
      if (b && b.value > (today.get(b.exerciseId)?.value ?? 0)) today.set(b.exerciseId, { ...b, at: w.finishedAt!, workoutId: w.id });
    });
    for (const [id, b] of today) {
      const mark = marks.get(id);
      if (mark !== undefined && b.value > mark + 0.01) found.push(b);
      marks.set(id, Math.max(mark ?? 0, b.value));
    }
  }
  return found;
}

/** Points for one exercise's chart, oldest first. */
export function exerciseTrend(exerciseId: string, workouts: Workout[]): { at: number; value: number }[] {
  return finished(workouts)
    .reverse()
    .flatMap((w) => {
      const values = w.exercises.flatMap((e, i) => (e.exerciseId === exerciseId ? [bestOf(w, i)?.value ?? 0] : []));
      const value = Math.max(0, ...values);
      return value ? [{ at: w.finishedAt!, value }] : [];
    });
}

// ---------------------------------------------------------------- weekly summary

/** Monday to Sunday of this week, with the newest workout finished on each day. */
export function weekDays(workouts: Workout[], now = Date.now()): { at: number; today: boolean; workoutId: string | null }[] {
  const start = weekStart(now);
  const list = finished(workouts);
  const same = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
  return Array.from({ length: 7 }, (_, i) => {
    const at = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i).getTime();
    return { at, today: same(at, now), workoutId: list.find((w) => same(w.finishedAt!, at))?.id ?? null };
  });
}

export type WeekSummary = {
  from: number;
  /** Last day of the week, for showing the dates. */
  to: number;
  count: number;
  previousCount: number;
  minutes: number;
  sets: number;
  reps: number;
  volume: number;
  previousVolume: number;
  bests: Best[];
  trained: BodyPart[];
  missed: BodyPart[];
};

export function weekSummary(workouts: Workout[], at = Date.now()): WeekSummary {
  const from = weekStart(at).getTime();
  const end = addWeeks(from, 1);
  const list = between(workouts, from, end);
  const previous = between(workouts, addWeeks(from, -1), from);
  const trained = new Set<BodyPart>();
  let sets = 0;
  let reps = 0;
  for (const w of list)
    for (const e of w.exercises) {
      const done = e.sets.filter((s) => s.done);
      const n = done.length;
      const ex = getExercise(e.exerciseId);
      sets += n;
      if (!ex?.timed && !ex?.steps) reps += done.reduce((t, s) => t + s.reps * (ex?.perSide ? 2 : 1), 0);
      if (n && ex && !ex.stretch) trained.add(ex.bodyPart);
    }
  const total = (l: Workout[]) => l.reduce((t, w) => t + workoutVolume(w), 0);
  return {
    from,
    to: end - 1,
    count: list.length,
    previousCount: previous.length,
    minutes: Math.round(list.reduce((t, w) => t + minutesOf(w), 0)),
    sets,
    reps,
    volume: total(list),
    previousVolume: total(previous),
    bests: personalBests(workouts).filter((b) => b.at >= from && b.at < end),
    trained: BODY_PARTS.filter((p) => trained.has(p)),
    missed: BODY_PARTS.filter((p) => !trained.has(p)),
  };
}

/** Finished workouts on each of `days` days from `from`, newest first within a day. */
export function byDay(workouts: Workout[], from: number, days: number): Workout[][] {
  const start = new Date(from);
  const at = (i: number) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i).getTime();
  return Array.from({ length: days }, (_, i) => between(workouts, at(i), at(i + 1)));
}

export const monthWorkouts = (workouts: Workout[], year: number, month: number) => between(workouts, new Date(year, month, 1).getTime(), new Date(year, month + 1, 1).getTime());

/** Average heart rate, weighted by how long each workout was, and total calories. Null when nothing was measured. */
export function effortOf(list: Workout[], stats: ReadonlyMap<string, WorkoutStats>): { bpm: number | null; kcal: number | null } {
  const measured = list.flatMap((w) => (stats.has(w.id) ? [{ minutes: minutesOf(w), ...stats.get(w.id)! }] : []));
  const minutes = measured.reduce((n, m) => n + m.minutes, 0);
  const burned = measured.flatMap((m) => (m.kcal === null ? [] : [m.kcal]));
  return {
    bpm: minutes ? measured.reduce((n, m) => n + m.average * m.minutes, 0) / minutes : null,
    kcal: burned.length ? burned.reduce((n, k) => n + k, 0) : null,
  };
}

/** The month's totals that the training stats don't carry. */
export function monthTotals(workouts: Workout[], year: number, month: number): { minutes: number; bests: number } {
  const list = monthWorkouts(workouts, year, month);
  const ids = new Set(list.map((w) => w.id));
  return {
    minutes: Math.round(list.reduce((n, w) => n + minutesOf(w), 0)),
    bests: personalBests(workouts).filter((b) => ids.has(b.workoutId)).length,
  };
}

/** Length of a workout. Capped at four hours, so one left running overnight doesn't spoil the totals. */
export const minutesOf = (w: Workout) => Math.min(240, (w.finishedAt! - w.startedAt - (w.pausedMs ?? 0)) / 60_000);

// ---------------------------------------------------------------- charts

export type Bucket = { from: number; count: number; volume: number; minutes: number };

const fill = (starts: number[], end: number, workouts: Workout[]): Bucket[] =>
  starts.map((from, i) => {
    const list = between(workouts, from, starts[i + 1] ?? end);
    return { from, count: list.length, volume: list.reduce((t, w) => t + workoutVolume(w), 0), minutes: Math.round(list.reduce((t, w) => t + minutesOf(w), 0)) };
  });

/** The last 12 weeks, oldest first. */
export function weekBuckets(workouts: Workout[], now = Date.now(), n = 12): Bucket[] {
  const start = weekStart(now).getTime();
  return fill(Array.from({ length: n }, (_, i) => addWeeks(start, i + 1 - n)), addWeeks(start, 1), workouts);
}

/** The last 12 months, oldest first. */
export function monthBuckets(workouts: Workout[], now = Date.now(), n = 12): Bucket[] {
  return fill(Array.from({ length: n }, (_, i) => startOfMonth(now, i + 1 - n)), startOfMonth(now, 1), workouts);
}

/** Saved measurements, oldest first. */
export const liveMeasures = (list: Measure[]) => list.filter((m) => !m.deletedAt).sort((a, b) => a.at - b.at);

// ---------------------------------------------------------------- awards

export type Award = { id: string; title: string; detail: string; done: number; target: number; earnedAt: number | null };

type Count = 'workouts' | 'weeks' | 'volume' | 'bests' | 'balanced' | 'goals';
const AWARDS: { id: string; title: string; detail: string; of: Count; target: number }[] = [
  { id: 'first', title: 'First one done', detail: 'Finish a workout', of: 'workouts', target: 1 },
  { id: 'w10', title: 'Ten in', detail: 'Finish 10 workouts', of: 'workouts', target: 10 },
  { id: 'w25', title: 'Quarter century', detail: 'Finish 25 workouts', of: 'workouts', target: 25 },
  { id: 'w50', title: 'Fifty up', detail: 'Finish 50 workouts', of: 'workouts', target: 50 },
  { id: 'w100', title: 'Hundred club', detail: 'Finish 100 workouts', of: 'workouts', target: 100 },
  { id: 's4', title: 'Four weeks straight', detail: 'Train 4 weeks in a row', of: 'weeks', target: 4 },
  { id: 's12', title: 'A full season', detail: 'Train 12 weeks in a row', of: 'weeks', target: 12 },
  { id: 's26', title: 'Half a year', detail: 'Train 26 weeks in a row', of: 'weeks', target: 26 },
  { id: 'v10', title: 'Ten tonnes', detail: 'Lift 10,000 kg in total', of: 'volume', target: 10_000 },
  { id: 'v50', title: 'Fifty tonnes', detail: 'Lift 50,000 kg in total', of: 'volume', target: 50_000 },
  { id: 'v250', title: 'Heavy mover', detail: 'Lift 250,000 kg in total', of: 'volume', target: 250_000 },
  { id: 'b1', title: 'New best', detail: 'Beat a personal best', of: 'bests', target: 1 },
  { id: 'b25', title: 'Still climbing', detail: 'Beat 25 personal bests', of: 'bests', target: 25 },
  { id: 'balance', title: 'All square', detail: 'Train every body part in one week', of: 'balanced', target: 8 },
  { id: 'goal', title: 'Goal met', detail: 'Hit your weekly goal', of: 'goals', target: 1 },
  { id: 'goal10', title: 'Ten good weeks', detail: 'Hit your weekly goal 10 times', of: 'goals', target: 10 },
];

/** Worked out from the history each time, so deleting a workout or signing in on a new phone always gives the right answer. */
export function awards(workouts: Workout[], weekGoal: number): Award[] {
  const best: Record<Count, number> = { workouts: 0, weeks: 0, volume: 0, bests: 0, balanced: 0, goals: 0 };
  const earned = new Map<string, number>();
  const records = personalBests(workouts);
  let week = 0;
  let streak = 0;
  let inWeek = 0;
  let parts = new Set<BodyPart>();
  for (const w of finished(workouts).reverse()) {
    const start = weekStart(w.finishedAt!).getTime();
    if (start !== week) {
      streak = week && addWeeks(week, 1) === start ? streak + 1 : 1;
      week = start;
      inWeek = 0;
      parts = new Set();
    }
    inWeek++;
    best.workouts++;
    best.volume += workoutVolume(w);
    best.weeks = Math.max(best.weeks, streak);
    best.bests += records.filter((b) => b.workoutId === w.id).length;
    if (inWeek === weekGoal) best.goals++;
    for (const e of w.exercises) {
      const ex = getExercise(e.exerciseId);
      if (ex && e.sets.some((s) => s.done)) parts.add(ex.bodyPart);
    }
    best.balanced = Math.max(best.balanced, parts.size);
    for (const a of AWARDS) if (!earned.has(a.id) && best[a.of] >= a.target) earned.set(a.id, w.finishedAt!);
  }
  return AWARDS.map((a) => ({ id: a.id, title: a.title, detail: a.detail, target: a.target, done: Math.min(a.target, best[a.of]), earnedAt: earned.get(a.id) ?? null }));
}

/** What finishing this workout earned: new bests and new awards. */
export function earnedIn(workout: Workout, workouts: Workout[], weekGoal: number) {
  return {
    bests: personalBests(workouts).filter((b) => b.workoutId === workout.id),
    awards: awards(workouts, weekGoal).filter((a) => a.earnedAt === workout.finishedAt),
  };
}

/** Whether NICE's "waist under half your height" guide applies. It is written for adults with a BMI below 35. */
export const waistGuideApplies = (heightCm: number, kg?: number): boolean => kg === undefined || kg / (heightCm / 100) ** 2 < 35;
