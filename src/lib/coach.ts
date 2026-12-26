import { FunctionsHttpError } from '@supabase/supabase-js';
import { EXERCISES, getExercise } from '@/data/exercises';
import { DEFAULT_REST, experienceOf, fits, SPREAD, weekdaysOf } from './setup';
import { useStore } from './store';
import { supabase } from './supabase';
import { finished, monthStats, restFor, suggest, targetReps, validateCoachPlan, weekStreak } from './training';
import { recentSets } from './trainer';
import type { SetEntry, Workout } from './types';
import { weekRoutines } from './week';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

/** Off until the coach function has its AI keys. See README. */
export const coachAvailable = supabase !== null && process.env.EXPO_PUBLIC_COACH_ENABLED === '1';

/** What the coach is told: goal, setup, plan and recent sets. No name, email or body choice, and nothing from Apple Health. */
export function coachContext(now = Date.now()) {
  const { profile, routines, workouts } = useStore.getState();
  const p = profile!;
  const week = weekRoutines(p, routines);
  const planned = new Map(week.flatMap((r) => r.items).map((i) => [i.exerciseId, i.reps]));
  // Someone with under two weeks of history is averaged over the time they have, so a good first week doesn't look like half of one.
  const first = finished(workouts).at(-1)?.finishedAt ?? now;
  const weeks = Math.min(2, Math.max(1, (now - first) / (7 * 86_400_000)));
  return {
    goal: p.goal,
    experience: experienceOf(p),
    daysPerWeek: p.daysPerWeek,
    minutesPerSession: p.minutes,
    restSeconds: restFor(p.goal, p.minutes) ?? p.restSeconds ?? DEFAULT_REST,
    place: p.place,
    unit: p.unit,
    dumbbellsKg: p.dumbbells?.[p.place]?.length ? p.dumbbells[p.place] : undefined,
    plan: week.length ? week.map((r) => ({ title: r.title, items: r.items })) : undefined,
    nextWeights: [...planned].flatMap(([id, reps]) => {
      const ex = getExercise(id);
      if (!ex) return [];
      const next = suggest(ex, reps, workouts, p);
      return [{ id, ...(next.kg ? { kg: next.kg } : {}), [ex.timed ? 'seconds' : 'reps']: next.reps, why: next.reason }];
    }),
    library: EXERCISES.filter((e) => !e.manual && fits(e, p)).map((e) => {
      const also = [...new Set(e.muscles.filter((m) => m.part !== e.bodyPart && m.effort !== 'light').map((m) => m.part))];
      return { id: e.id, name: e.timed ? `${e.name} (reps are seconds)` : e.steps ? `${e.name} (reps are steps)` : e.name, bodyPart: e.bodyPart, ...(also.length ? { also } : {}), ...(e.small ? { small: true } : {}) };
    }),
    weeklySets: Object.fromEntries(Object.entries(recentSets(workouts, now)).map(([part, sets]) => [part, Math.round(sets / weeks)])),
    recentWorkouts: finished(workouts).slice(0, 8).map(brief),
  };
}

function brief(w: Workout) {
  const did = (id: string, s: SetEntry) => (getExercise(id)?.timed ? `${s.reps} seconds` : `${s.kg}kg x ${s.reps}`);
  return {
    date: new Date(w.finishedAt!).toISOString().slice(0, 10),
    title: w.title,
    exercises: w.exercises.map((e) => ({
      id: getExercise(e.exerciseId)?.custom ? getExercise(e.exerciseId)!.name : e.exerciseId,
      targetReps: e.targetReps,
      sets: e.sets.map((s) => (s.done ? `${did(e.exerciseId, s)}${s.rpe ? ` @RPE${s.rpe}` : ''}` : 'missed')),
    })),
  };
}

async function call<T>(body: object): Promise<T> {
  if (!supabase) throw new Error('GymPal isn’t connected yet.');
  const { data, error } = await supabase.functions.invoke('coach', { body });
  if (error) {
    const detail = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new Error(detail?.message ?? 'Couldn’t reach GymPal. Check your connection and try again.');
  }
  return data as T;
}

export async function askCoach(messages: ChatMessage[]): Promise<string> {
  return (await call<{ reply: string }>({ action: 'chat', context: coachContext(), messages: messages.slice(-12) })).reply;
}

/** Asks for a new week. Returns false when the answer fails our checks, and the current week stays. */
export async function refreshPlan(): Promise<boolean> {
  const profile = useStore.getState().profile!;
  const plan = validateCoachPlan(await call({ action: 'plan', context: coachContext() }), profile);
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
