import type { IconName } from '@/components/icon';
import { EXERCISES, getExercise, type Exercise } from '@/data/exercises';
import type { Aim, AimKind, Change, Check, Feel, Review } from './ask-types';
import { call, cleanWorkouts, libraryOf, weeklySets } from './coach';
import { dose, fromUnit, plural, toUnit } from './format';
import { splice } from './list';
import { isLeftOut } from './movements';
import { nights, type Recovery } from './readiness';
import { redact } from './redact';
import { nameOf, restWords } from './routine';
import { experienceOf, fits, suits } from './setup';
import { useStore } from './store';
import { estimateMinutes, finished, newId, targetReps } from './training';
import type { Measure, PlanItem, Profile, Routine, Unit, Workout } from './types';
import { myNames } from './user';
import { daysOf } from './week';

type Counted = 'bodyFat' | 'kg';
export const AIMS: { kind: AimKind; title: string; detail: string; icon: IconName; measure?: Counted; way?: 'up' | 'down' }[] = [
  { kind: 'weight', title: 'Lose weight', detail: 'Burn more and keep your muscle.', icon: 'pulse', measure: 'kg', way: 'down' },
  { kind: 'muscle', title: 'Build muscle', detail: 'Enough sets, in the right places.', icon: 'stats', measure: 'kg', way: 'up' },
  { kind: 'strength', title: 'Get stronger', detail: 'Big lifts, few reps, long rests.', icon: 'exercises' },
  { kind: 'fitness', title: 'Get fitter', detail: 'More stamina, less out of breath.', icon: 'heart' },
  { kind: 'mobility', title: 'Move more freely', detail: 'Stretching, with light lifting between.', icon: 'figure' },
  { kind: 'balance', title: 'Train everything evenly', detail: 'A bit of it all, with nothing left behind.', icon: 'swap' },
  { kind: 'own', title: 'Something else', detail: 'Say it in your own words. Uses AI.', icon: 'chat' },
  { kind: 'fat', title: 'Reduce body fat %', detail: 'Keep your muscle while you lose fat.', icon: 'pulse', measure: 'bodyFat', way: 'down' },
];
/** The goals to choose from, in setup and under My goal. Body fat isn't one of its own: it is a way to measure Lose weight. */
export const CHOICES = AIMS.filter((a) => a.kind !== 'fat');
/** The choice a goal belongs to. */
export const choiceOf = (kind: AimKind): AimKind => (kind === 'fat' ? 'weight' : kind);
export const aimOf = (kind: AimKind) => AIMS.find((a) => a.kind === kind)!;
export const aimTitle = (a: Pick<Aim, 'kind' | 'words'>): string => (a.kind === 'own' && a.words ? a.words : aimOf(a.kind).title);

// ---------------------------------------------------------------- numbers

export const showCount = (measure: Counted, v: number, unit: Unit): string => (measure === 'bodyFat' ? `${round(v)}%` : `${round(toUnit(v, unit))} ${unit}`);
export const readCount = (measure: Counted, text: string, unit: Unit): number | undefined => {
  const n = Number(text.replace(',', '.'));
  return !text.trim() || !Number.isFinite(n) ? undefined : measure === 'kg' ? fromUnit(n, unit) : n;
};
const round = (n: number) => Math.round(n * 10) / 10;
const LIMITS: Record<Counted, [number, number]> = { bodyFat: [2, 75], kg: [20, 400] };

/** What is wrong with these numbers, or null when they are fine. Targets are kept to a sensible first step. */
export function problemWith(kind: AimKind, start: number | undefined, target: number | undefined): string | null {
  const { measure, way } = aimOf(kind);
  if (!measure) return null;
  const [low, high] = LIMITS[measure];
  if ([start, target].some((n) => n !== undefined && (n < low || n > high))) return 'Check that number. It doesn’t look right.';
  if (target === undefined) return null;
  if (measure === 'bodyFat' && target < 10) return 'We don’t set targets under 10%. Very low body fat can harm your health, and for women that starts higher.';
  if (start === undefined) return null;
  if (way === 'down' ? target >= start : target <= start) return `Your target should be ${way === 'down' ? 'lower' : 'higher'} than now.`;
  if (measure === 'kg' && Math.abs(target - start) > start * 0.1) return 'That’s a big change. Pick a first step within 10% of your weight now.';
  return null;
}

/** The last number they typed in themselves. Apple Health readings are left out, because this one goes to the AI. */
export const typedCount = (measure: Counted, measures: Measure[]): number | undefined =>
  [...measures].filter((m) => !m.deletedAt && !m.fromHealth && m[measure] !== undefined).sort((a, b) => b.at - a.at)[0]?.[measure];

/** The same day next month at 9 in the morning, or the last day of a shorter month. */
export function monthLater(now: number): number {
  const d = new Date(now);
  const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), last), 9).getTime();
}
export const isDue = (a: Aim, now: number): boolean => now >= a.checkAt;

const FEEL: Record<Feel, string> = { better: 'Better', same: 'About the same', worse: 'Worse' };
export const FEELS = (Object.keys(FEEL) as Feel[]).map((value) => ({ value, label: FEEL[value] }));

/** "19% at the start, 18.2% now. Down 0.8." */
export function progressLine(a: Aim, unit: Unit): string | null {
  const last = a.checks.at(-1);
  const { measure } = aimOf(a.kind);
  if (!last) return null;
  if (last.feel) return `At your last check-in: ${FEEL[last.feel].toLowerCase()}.`;
  if (!measure || last.value === undefined) return null;
  if (a.start === undefined) return `${showCount(measure, last.value, unit)} at your last check-in.`;
  const by = measure === 'kg' ? toUnit(last.value - a.start, unit) : last.value - a.start;
  const moved = Math.abs(by) < 0.05 ? 'No change.' : `${by < 0 ? 'Down' : 'Up'} ${round(Math.abs(by))}.`;
  // Home scales are out by about this much from one week to the next (docs/training-evidence.md).
  const noise = measure === 'bodyFat' && Math.abs(by) >= 0.05 && Math.abs(by) < 1.5 ? ' Scales can be out by that much, so look at the trend over a few months.' : '';
  return `${showCount(measure, a.start, unit)} at the start, ${showCount(measure, last.value, unit)} now. ${moved}${noise}`;
}

/** The last number for a goal, and how far it has come from the start to the target, from 0 to 1. */
export function standing(a: Aim): { now?: number; way?: number } {
  const now = a.checks.findLast((c) => c.value !== undefined)?.value ?? a.start;
  if (now === undefined || a.start === undefined || a.target === undefined || a.start === a.target) return { now };
  return { now, way: Math.min(1, Math.max(0, (now - a.start) / (a.target - a.start))) };
}

/** What a change that was used did, such as "Swapped Leg press for Goblet squat". */
export function madeLine(c: Change): string {
  const [from, to] = [c.exerciseId, c.toId].map((id) => (id && getExercise(id)?.name) || 'an exercise');
  if (c.kind === 'rest') return `Set the rest to ${restWords(c.restSeconds!)}`;
  if (c.kind === 'swap') return `Swapped ${from} for ${to}`;
  if (c.kind === 'add') return `Added ${to}`;
  if (c.kind === 'remove') return `Took out ${from}`;
  return `Changed ${from} to ${dose(getExercise(c.exerciseId!), c.sets!, c.reps!)}`;
}

/** How the suggested changes are going, in a sentence. Null when nothing was suggested. */
export function madeSummary(changes: Change[]): string | null {
  const made = changes.filter((c) => c.used).length;
  if (!changes.length) return null;
  if (!made) return `${plural(changes.length, 'suggested change')} to look at.`;
  if (made < changes.length) return `Workout optimised with ${made} of ${changes.length} suggested changes.`;
  return `Workout optimised with ${made === 1 ? 'the suggested change' : made === 2 ? 'both suggested changes' : `all ${made} suggested changes`}.`;
}

/** True when words typed for one workout are really about a longer goal, which My goal handles. */
export const soundsLikeGoal = (text: string): boolean => /\b(los(e|ing)|loss|body ?fat|weight loss|slim(mer)?|lean(er)?|ton(e|ed|ing)|fitter|get fit|marathon|\d+ ?k)\b/i.test(text);

/** What Apple Health adds. Worked out and shown on this phone, and never sent: Apple only allows sharing with health and fitness services. */
export function healthFacts({ asleep, resting }: Recovery): string[] {
  const slept = [...nights(asleep).values()].filter((ms) => ms >= 3_600_000);
  const facts: string[] = [];
  if (slept.length >= 5) {
    const minutes = Math.round(slept.reduce((a, b) => a + b, 0) / slept.length / 60_000);
    const text = `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
    facts.push(minutes < 420 ? `You’ve averaged ${text} of sleep. Adults are advised to get at least 7 hours, so make one change at a time and don’t add sets on tired days.` : `You’ve averaged ${text} of sleep, which is a good base for training more.`);
  }
  if (resting.length >= 7) facts.push(`Your resting heart rate has averaged ${Math.round(resting.reduce((a, r) => a + r.bpm, 0) / resting.length)}. As you get fitter it often comes down.`);
  return facts;
}

// ---------------------------------------------------------------- what is sent

type State = { profile: Profile; routines: Routine[]; workouts: Workout[] };
export type Asking = Pick<Aim, 'kind' | 'words' | 'start' | 'target' | 'routineIds'> & Partial<Pick<Aim, 'checks' | 'createdAt'>>;

/** Which exercises may be suggested. Stretches only for people who ask to move more freely. */
const mayAdd = (e: Exercise, p: Profile, kind: AimKind): boolean => suits(e, p) && (!e.manual || (kind === 'mobility' && !!e.stretch));

/**
 * Everything the AI is told. Routines go by number, because their names can hold a person's name or initials. There is
 * no account, name, email, date, location or device in it, and nothing read from Apple Health.
 */
export function askContext(a: Asking, { profile: p, routines, workouts }: State, names: string[], now = Date.now()) {
  const clean = (text: string) => redact(text, names).text;
  const { measure } = aimOf(a.kind);
  const count = (v: number | undefined) => (v === undefined ? undefined : round(v));
  const weeksAgo = (at: number) => Math.round((now - at) / (7 * 86_400_000));
  return {
    aim: {
      kind: a.kind,
      words: clean(a.words) || undefined,
      ...(measure && { measure: measure === 'kg' ? 'body weight in kg' : 'body fat %', start: count(a.start), target: count(a.target) }),
      checkIns: a.checks?.length ? a.checks.map((c) => ({ weeksIn: weeksAgo(a.createdAt ?? now) - weeksAgo(c.at), value: count(c.value), feel: c.feel })) : undefined,
    },
    experience: experienceOf(p),
    place: p.place,
    routines: chosen(a.routineIds, routines).map((r, i) => ({
      routine: i + 1,
      timesPerWeek: daysOf(p, r.id).length,
      minutes: estimateMinutes(r.items, r.restSeconds),
      restSeconds: r.restSeconds,
      items: r.items.map((x) => ({ ...x, ...(isLeftOut(x.exerciseId, p.leaveOut) && { leaveOut: true }), ...(!EXERCISES.some((e) => e.id === x.exerciseId) && { exerciseId: x.exerciseId, name: clean(getExercise(x.exerciseId)?.name ?? '') }) })),
    })),
    library: libraryOf((e) => mayAdd(e, p, a.kind)),
    weeklySets: weeklySets(workouts, now),
    recentWorkouts: cleanWorkouts(finished(workouts).slice(0, 8), names).map(({ date: _, title: __, ...w }) => w),
  };
}
const chosen = (ids: string[], routines: Routine[]) => ids.flatMap((id) => routines.find((r) => r.id === id && !r.deletedAt) ?? []);

// ---------------------------------------------------------------- what comes back

const MAX_CHANGES = 10;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, Math.round(n)));

/** Keeps the numbers somewhere sensible, whatever the AI says. */
function safeDose(ex: Exercise, sets: unknown, reps: unknown, p: Profile): Pick<PlanItem, 'sets' | 'reps'> {
  const usual = targetReps(ex, p);
  const s = Number.isFinite(sets) ? clamp(sets as number, 1, experienceOf(p) === 'new' ? 3 : 5) : 3;
  if (!Number.isFinite(reps) || !(reps as number)) return { sets: s, reps: usual };
  const [low, high] = ex.timed === 'cardio' ? [20, 3600] : ex.timed ? [10, 120] : ex.steps ? [10, 100] : [ex.small || ex.load === 'bodyweight' ? 8 : 5, 25];
  return { sets: s, reps: clamp(reps as number, low, high) };
}

/** Checks the AI's answer. A change that names something unknown, unsuitable or pointless is dropped. Null when there is nothing to show. */
export function checkReview(raw: unknown, a: Asking, { profile: p, routines }: Pick<State, 'profile' | 'routines'>, now = Date.now()): Review | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const mine = chosen(a.routineIds, routines);
  // The AI only knows routines by number, so their names go back in here.
  const words = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max).replace(/\broutines? (\d+(?:(?:, (?:and )?| and | & )\d+)*)\b/gi, (all, list: string) => (list.match(/\d+/g)!.every((n) => mine[Number(n) - 1]) ? list.replace(/\d+/g, (n) => nameOf(mine[Number(n) - 1])) : all)) : '');
  const lines = (v: unknown) => (Array.isArray(v) ? v.map((x) => words(x, 240)).filter(Boolean).slice(0, 3) : []);
  const summary = words(r.summary, 600);
  if (!summary) return null;
  const touched = new Set<string>();
  const changes = (Array.isArray(r.changes) ? r.changes : []).flatMap((c: Record<string, unknown>): Change[] => {
    const routine = mine[Number(c?.routine) - 1];
    const why = words(c?.why, 240);
    if (!routine || !why) return [];
    const has = (id: unknown) => routine.items.find((i) => i.exerciseId === id);
    const item = has(c.exerciseId);
    const to = getExercise(String(c.toId ?? ''));
    const kind = c.kind as Change['kind'];
    // One change to each exercise, so none depends on another having been made first.
    const once = (key: string, change: Omit<Change, 'routineId' | 'why'>): Change[] => {
      if (touched.has(`${routine.id} ${key}`)) return [];
      touched.add(`${routine.id} ${key}`);
      return [{ routineId: routine.id, why, ...change }];
    };
    const canAdd = to && mayAdd(to, p, a.kind) && !has(to.id) && !touched.has(`${routine.id} ${to.id}`);
    if (kind === 'swap' && item && canAdd) return once(item.exerciseId, { kind, exerciseId: item.exerciseId, toId: to.id, ...safeDose(to, c.sets, c.reps, p) }).filter(() => !!touched.add(`${routine.id} ${to.id}`));
    if (kind === 'add' && canAdd) return once(to.id, { kind, toId: to.id, ...safeDose(to, c.sets, c.reps, p) });
    if (kind === 'remove' && item) return once(item.exerciseId, { kind, exerciseId: item.exerciseId });
    if (kind === 'dose' && item) {
      const dose = safeDose(getExercise(item.exerciseId)!, c.sets || item.sets, c.reps || item.reps, p);
      return dose.sets === item.sets && dose.reps === item.reps ? [] : once(item.exerciseId, { kind, exerciseId: item.exerciseId, ...dose });
    }
    if (kind === 'rest' && Number.isFinite(c.restSeconds)) {
      const restSeconds = Math.round(clamp(c.restSeconds as number, 30, 300) / 15) * 15;
      return restSeconds === routine.restSeconds ? [] : once('rest', { kind, restSeconds });
    }
    return [];
  });
  return { at: now, summary, good: lines(r.good), changes: changes.slice(0, MAX_CHANGES), habits: lines(r.habits), ask: words(r.ask, 300) };
}

/** A routine with these changes made. A change that no longer fits, because the routine was edited since, does nothing. */
export function withChanges(routine: Pick<Routine, 'items' | 'restSeconds'>, changes: Change[]): Pick<Routine, 'items' | 'restSeconds'> {
  let { items, restSeconds } = routine;
  for (const c of changes) {
    const at = items.findIndex((i) => i.exerciseId === c.exerciseId);
    const fresh = c.toId && !items.some((i) => i.exerciseId === c.toId) ? { exerciseId: c.toId, sets: c.sets!, reps: c.reps! } : null;
    if (c.kind === 'rest') restSeconds = c.restSeconds!;
    else if (c.kind === 'add' && fresh) items = addInOrder(items, fresh);
    else if (at < 0) continue;
    else if (c.kind === 'swap' && fresh) items = splice(items, at, 1, { ...fresh, ...(items[at].group && { group: items[at].group }) });
    else if (c.kind === 'remove') items = splice(items, at, 1);
    else if (c.kind === 'dose') items = splice(items, at, 1, { ...items[at], sets: c.sets!, reps: c.reps! });
  }
  return { items, restSeconds };
}

/** Warm-ups go first and lifts before cardio and stretches. */
function addInOrder(items: PlanItem[], item: PlanItem): PlanItem[] {
  const rank = (id: string) => {
    const e = getExercise(id);
    return e?.stretch === 'before' ? 0 : e?.stretch === 'after' ? 3 : e?.timed === 'cardio' ? 2 : 1;
  };
  const at = items.findIndex((i) => rank(i.exerciseId) > rank(item.exerciseId));
  return splice(items, at < 0 ? items.length : at, 0, item);
}

/** Whether a change can still be made to the routine as it is now. */
export function stillFits(c: Change, routine: Routine | undefined, p: Profile): boolean {
  if (!routine || routine.deletedAt) return false;
  if (c.toId && (routine.items.some((i) => i.exerciseId === c.toId) || !fits(getExercise(c.toId)!, p))) return false;
  return c.exerciseId === undefined || routine.items.some((i) => i.exerciseId === c.exerciseId);
}

// ---------------------------------------------------------------- asking

const stateNow = () => useStore.getState() as State;

async function review(a: Asking): Promise<Review> {
  const answer = checkReview(await call({ action: 'review', context: askContext(a, stateNow(), await myNames()) }), a, stateNow());
  if (!answer) throw new Error('That answer didn’t pass our checks. Try again.');
  return answer;
}

/** Their own goal in words can differ each time, so only the others count as the same goal. */
const sameAim = (kind: AimKind): Aim | undefined => (kind === 'own' ? undefined : useStore.getState().aims.find((a) => a.kind === kind));

/**
 * Saves a goal without asking the AI, and returns its id. One they already have is kept as it is. Any other goal they only
 * looked at, with no review, check-in or reminder, makes way for it, so browsing goals doesn't leave a pile of them.
 */
export function keepGoal(kind: AimKind, now = Date.now()): string {
  const { aims, saveAim, deleteAim } = useStore.getState();
  const same = sameAim(kind);
  if (same) return same.id;
  for (const a of aims) if (!a.review && !a.checks.length && !a.reminderId) deleteAim(a.id);
  const aim: Aim = { kind, words: '', routineIds: [], id: newId(), createdAt: now, checkAt: monthLater(now), checks: [] };
  saveAim(aim);
  return aim.id;
}

/**
 * Asks about a goal, saves the answer and returns its id. Asking again about a goal they already have carries on with it:
 * the number they started from stays, and the new one counts as a check-in.
 */
export async function askAbout(a: Asking, now = Date.now()): Promise<string> {
  const same = sameAim(a.kind);
  const fresh: Aim = { ...a, id: same?.id ?? newId(), createdAt: same?.createdAt ?? now, checkAt: monthLater(now), checks: same?.checks ?? [] };
  const first = same?.start ?? a.start;
  const next = same?.review && first !== undefined && a.start !== undefined ? { ...checkedIn(fresh, { value: a.start }, now), start: first } : { ...fresh, start: first };
  const answer = await review(next);
  const { aims, saveAim, deleteAim } = useStore.getState();
  saveAim({ ...next, review: answer });
  // Losing weight is one goal, whichever way it is measured. The other way goes, unless they have used it.
  for (const other of aims) if (other.kind !== a.kind && choiceOf(other.kind) === 'weight' && choiceOf(a.kind) === 'weight' && !other.review && !other.checks.length && !other.reminderId) deleteAim(other.id);
  return next.id;
}

/** Asks again with the latest check-in, and saves both together. */
export async function askAgain(a: Aim): Promise<void> {
  const answer = await review(a);
  useStore.getState().saveAim({ ...a, review: answer });
}

export const checkedIn = (a: Aim, check: Omit<Check, 'at'>, now = Date.now()): Aim => ({ ...a, checks: [...a.checks, { at: now, ...check }], checkAt: monthLater(now), reminderId: undefined });
