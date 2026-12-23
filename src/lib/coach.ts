import { FunctionsHttpError } from '@supabase/supabase-js';
import { EXERCISES, getExercise } from '@/data/exercises';
import { fits } from './setup';
import { useStore } from './store';
import { supabase } from './supabase';
import { finished, monthStats, suggest, targetReps, validateCoachPlan, weekStreak } from './training';
import type { SetEntry, Workout } from './types';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

/** Off until the coach function has its AI keys. See README. */
export const coachAvailable = supabase !== null && process.env.EXPO_PUBLIC_COACH_ENABLED === '1';

/** What the coach is told: goal, setup and recent sets. No name, email or body choice. */
export function coachContext() {
  const { profile, plan, workouts } = useStore.getState();
  return {
    goal: profile!.goal,
    daysPerWeek: profile!.daysPerWeek,
    place: profile!.place,
    unit: profile!.unit,
    plan: plan?.sessions.map((s) => ({ title: s.title, items: s.items })),
    library: EXERCISES.filter((e) => !e.manual && fits(e, profile!)).map((e) => ({ id: e.id, name: e.timed ? `${e.name} (reps are seconds)` : e.name, bodyPart: e.bodyPart })),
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

/** Asks for a new week. Returns false when the answer fails our checks, and the current plan stays. */
export async function refreshPlan(): Promise<boolean> {
  const { profile, setPlan } = useStore.getState();
  const plan = validateCoachPlan(await call({ action: 'plan', context: coachContext() }), profile!);
  if (plan) setPlan(plan);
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
    .filter((e) => e && e.load !== 'bodyweight' && suggest(e, targetReps(e, profile?.goal ?? 'muscle'), workouts, profile ?? undefined).change === 'up');
  if (up.length) notes.push(`Ready to go heavier: ${up.slice(0, 3).map((e) => e.name.toLowerCase()).join(', ')}.`);
  const streak = weekStreak(workouts, now);
  if (streak > 1) notes.push(`You’ve trained ${streak} weeks in a row.`);
  const least = month.parts[month.parts.length - 1];
  if (month.parts.length > 3 && least.sets < month.parts[0].sets / 3) notes.push('Your muscle balance is lopsided this month. The monthly summary in History shows which body parts are behind.');
  if (!notes.length) notes.push('Keep logging every set. Rating effort (RPE) helps me judge when to add weight.');
  return notes;
}
