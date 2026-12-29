import type { Category } from '@/data/routines';
import { getExercise } from '@/data/exercises';
import type { AimKind } from './ask-types';
import { ON_EXPLORE, type ReadyCard } from './explore';
import { LEVELS } from './options';
import { experienceOf, suits } from './setup';
import type { Goal, Profile } from './types';

/** What on Explore serves each goal: whole categories first, then anything tagged with the training goal. */
const SERVES: Record<AimKind, { rows: Category[]; goal?: Goal }> = {
  fat: { rows: ['lose', 'define'] },
  weight: { rows: ['lose'] },
  muscle: { rows: ['build'], goal: 'muscle' },
  strength: { rows: [], goal: 'strength' },
  fitness: { rows: ['cardio', 'hiit'], goal: 'hiit' },
  mobility: { rows: ['mobility'] },
  balance: { rows: ['full'] },
  own: { rows: [] },
};
const itemsOf = (r: ReadyCard) => ('workouts' in r ? r.workouts.flatMap((w) => w.items) : r.items);
export const daysAWeek = (r: ReadyCard): number => ('workouts' in r ? (r.days ?? 4) : r.timesPerWeek);

/** The ready-made routines that suit a goal, best first. Worked out on the phone, with no AI. */
export function routinesFor(kind: AimKind, profile: Profile): ReadyCard[] {
  const { rows, goal } = SERVES[kind];
  const level = LEVELS.find((l) => l.value === experienceOf(profile))!.label;
  const score = (r: ReadyCard) => (rows.includes(r.category) ? 0 : 2) + Math.abs(daysAWeek(r) - profile.daysPerWeek);
  return ON_EXPLORE.filter((r) => (rows.includes(r.category) || (!!goal && r.goal === goal)) && (!r.level || r.level === level) && itemsOf(r).every((i) => suits(getExercise(i.exerciseId)!, profile))).sort((a, b) => score(a) - score(b));
}
