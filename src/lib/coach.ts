import { FunctionsHttpError } from '@supabase/supabase-js';
import { EXERCISES, getExercise, type Exercise } from '@/data/exercises';
import { redact } from './redact';
import { DEFAULT_REST, experienceOf, SPREAD, suits, weekdaysOf } from './setup';
import { useStore } from './store';
import { supabase } from './supabase';
import { finished, monthStats, restFor, suggest, targetReps, validateCoachPlan, weekStreak } from './training';
import { recentSets } from './trainer';
import type { SetEntry, Workout } from './types';
import { myNames } from './user';
import { weekRoutines } from './week';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

/** Off until the coach function has its AI keys. See README. */
export const coachAvailable = supabase !== null && process.env.EXPO_PUBLIC_COACH_ENABLED === '1';

/** What the coach is told: goal, setup, plan and recent sets. No name, email or body choice, and nothing from Apple Health. `names` are taken out of titles people wrote. */
export function coachContext(now = Date.now(), names: string[] = []) {
  const { profile, routines, workouts } = useStore.getState();
  const p = profile!;
  const week = weekRoutines(p, routines);
  const planned = new Map(week.flatMap((r) => r.items).map((i) => [i.exerciseId, i.reps]));
  return {
    goal: p.goal,
    experience: experienceOf(p),
    daysPerWeek: p.daysPerWeek,
    minutesPerSession: p.minutes,
    restSeconds: restFor(p.goal, p.minutes) ?? p.restSeconds ?? DEFAULT_REST,
    place: p.place,
    unit: p.unit,
    dumbbellsKg: p.dumbbells?.[p.place]?.length ? p.dumbbells[p.place] : undefined,
    plan: week.length ? week.map((r) => ({ title: redact(r.title, names).text, items: r.items })) : undefined,
    nextWeights: [...planned].flatMap(([id, reps]) => {
      const ex = getExercise(id);
      if (!ex) return [];
      const next = suggest(ex, reps, workouts, p);
      return [{ id, ...(next.kg ? { kg: next.kg } : {}), [ex.timed ? 'seconds' : 'reps']: next.reps, why: next.reason }];
    }),
    library: libraryOf((e) => !e.manual && suits(e, p)),
    weeklySets: weeklySets(workouts, now),
    recentWorkouts: cleanWorkouts(finished(workouts).slice(0, 8), names),
  };
}

/** Average sets a week for each body part over the last two weeks. */
export function weeklySets(workouts: Workout[], now: number): Record<string, number> {
  // Someone with under two weeks of history is averaged over the time they have, so a good first week doesn't look like half of one.
  const first = finished(workouts).at(-1)?.finishedAt ?? now;
  const weeks = Math.min(2, Math.max(1, (now - first) / (7 * 86_400_000)));
  return Object.fromEntries(Object.entries(recentSets(workouts, now)).map(([part, sets]) => [part, Math.round(sets / weeks)]));
}

/** Our exercises as the AI sees them. */
export const libraryOf = (wanted: (e: Exercise) => boolean) =>
  EXERCISES.filter(wanted).map((e) => {
    const also = [...new Set(e.muscles.filter((m) => m.part !== e.bodyPart && m.effort !== 'light').map((m) => m.part))];
    return { id: e.id, name: e.timed ? `${e.name} (reps are seconds)` : e.steps ? `${e.name} (reps are steps)` : e.name, bodyPart: e.bodyPart, ...(also.length ? { also } : {}), ...(e.small ? { small: true } : {}) };
  });

/** Workouts as the AI sees them, with names taken out of the parts people wrote themselves. */
export const cleanWorkouts = (list: Workout[], names: string[]) => list.map((w) => brief(w, (text) => redact(text, names).text));

function brief(w: Workout, clean: (text: string) => string) {
  const did = (id: string, s: SetEntry) => (getExercise(id)?.timed ? `${s.reps} seconds` : `${s.kg}kg x ${s.reps}`);
  return {
    date: new Date(w.finishedAt!).toISOString().slice(0, 10),
    title: clean(w.title),
    exercises: w.exercises.map((e) => ({
      id: getExercise(e.exerciseId)?.custom ? clean(getExercise(e.exerciseId)!.name) : e.exerciseId,
      targetReps: e.targetReps,
      sets: e.sets.map((s) => (s.done ? `${did(e.exerciseId, s)}${s.rpe ? ` @RPE${s.rpe}` : ''}` : 'missed')),
    })),
  };
}

export async function call<T>(body: object): Promise<T> {
  if (!supabase) throw new Error('GymPal isn’t connected yet.');
  const { data, error } = await supabase.functions.invoke('coach', { body });
  if (error) {
    const detail = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new Error(detail?.message ?? 'Couldn’t reach GymPal. Check your connection and try again.');
  }
  return data as T;
}

export async function askCoach(messages: ChatMessage[]): Promise<string> {
  const names = await myNames();
  const clean = messages.slice(-12).map((m) => (m.role === 'user' ? { ...m, content: redact(m.content, names).text } : m));
  return (await call<{ reply: string }>({ action: 'chat', context: coachContext(Date.now(), names), messages: clean })).reply;
}

/** Asks for a new week. Returns false when the answer fails our checks, and the current week stays. */
export async function refreshPlan(): Promise<boolean> {
  const profile = useStore.getState().profile!;
  const plan = validateCoachPlan(await call({ action: 'plan', context: coachContext(Date.now(), await myNames()) }), profile);
  if (plan) useStore.getState().planWeek(plan.sessions, weekdaysOf(profile) ?? SPREAD[profile.daysPerWeek], 'gympal');
  return plan !== null;
}

/** Plain-rules notes, so the coach page is useful offline. */
export function coachNotes(workouts: Workout[], now = Date.now()): string[] {
  const { profile } = useStore.getState();
  const past = finished(workouts);
  if (!past.length) return ['Finish your first workout and I’ll start suggesting weights for the next one.'];
  const d = new Date(now);
  const month = monthStats(workouts, d.getFullYear(), d.getMonth());
  const notes: string[] = [];
  const up = [...new Set(past.slice(0, 6).flatMap((w) => w.exercises.map((e) => e.exerciseId)))]
    .map((id) => getExercise(id)!)
    .filter((e) => e && e.load !== 'bodyweight' && suggest(e, targetReps(e, profile ?? { goal: 'muscle' }), workouts, profile ?? undefined).change === 'up');
  if (up.length) notes.push(`Ready to go heavier: ${up.slice(0, 3).map((e) => e.name.toLowerCase()).join(', ')}.`);
  const streak = weekStreak(workouts, now);
  if (streak > 1) notes.push(`You’ve trained ${streak} weeks in a row.`);
  const least = month.parts[month.parts.length - 1];
  if (month.parts.length > 3 && least.sets < month.parts[0].sets / 3) notes.push('Your muscle balance is lopsided this month. The monthly summary in History shows which body parts are behind.');
  if (!notes.length) notes.push('Keep logging every set. Rating the effort of a set helps me judge when to add weight.');
  return notes;
}
