import { FILLERS, LIFTS, MOBILITY, PATTERN, SPLITS, WHY, type PlannedKind, type Slot } from '@/data/goal-weeks';
import { getExercise } from '@/data/exercises';
import { LEVELS, type Category, type Level } from '@/data/routines';
import type { AimKind } from './ask-types';
import { ON_EXPLORE, type ReadyCard } from './explore';
import { plural } from './format';
import { readyCopy, type ReadyCopy } from './routine';
import { experienceOf, kitFor as kitOf, noEquipment, SPREAD, suits, weekdaysOf } from './setup';
import { estimateMinutes, listed, shorten } from './training';
import type { Goal, PlanItem, Profile, Routine } from './types';
import { weekRoutines } from './week';

/** What on Explore serves each goal: whole categories first, then anything tagged with the training goal. */
const SERVES: Record<AimKind, { rows: Category[]; goal?: Goal }> = {
  fat: { rows: ['lose', 'define'] },
  weight: { rows: ['lose'] },
  muscle: { rows: ['build'], goal: 'muscle' },
  strength: { rows: [], goal: 'strength' },
  fitness: { rows: ['cardio', 'hiit'], goal: 'hiit' },
  mobility: { rows: ['warm', 'mobility'] },
  balance: { rows: ['full'] },
  own: { rows: [] },
};
const workoutsOf = (r: ReadyCard): PlanItem[][] => ('workouts' in r ? r.workouts.map((w) => w.items) : [r.items]);
export const daysAWeek = (r: ReadyCard): number => ('workouts' in r ? (r.days ?? 4) : r.timesPerWeek);
const levelOf = (p: Profile): Level => ({ new: 'Beginner', some: 'Intermediate', experienced: 'Advanced' } as const)[experienceOf(p)];
const canDo = (items: PlanItem[], p: Profile) => items.every((i) => suits(getExercise(i.exerciseId)!, p));
const isCardio = (i: PlanItem) => getExercise(i.exerciseId)?.timed === 'cardio';
/** The longest its workouts take, in minutes. */
export const longest = (r: ReadyCard): number => Math.max(...workoutsOf(r).map((x) => estimateMinutes(x, r.restSeconds)));

/** The ready-made routines that suit a goal, best first. Worked out on the phone, with no AI. */
export function routinesFor(kind: AimKind, profile: Profile): ReadyCard[] {
  const { rows, goal } = SERVES[kind];
  const level = levelOf(profile);
  const time = profile.minutes ?? 60;
  // Losing weight takes both lifting and cardio.
  const half = (r: ReadyCard) => (kind === 'fat' || kind === 'weight') && !workoutsOf(r).every((x) => x.some(isCardio) && !x.every(isCardio));
  // Someone with weights or machines gets more from using them.
  const kit = kitOf(profile).some((k) => k !== 'chair' && k !== 'mat');
  const bare = (r: ReadyCard) => kit && !!r.level && workoutsOf(r).every((x) => x.every((i) => noEquipment(getExercise(i.exerciseId)!)));
  const score = (r: ReadyCard) => (rows.includes(r.category) ? 0 : 2) + (half(r) ? 3 : 0) + (bare(r) ? 3 : 0) + Math.max(0, longest(r) - time) / 2.5 + Math.abs(daysAWeek(r) - profile.daysPerWeek) * 1.5;
  return ON_EXPLORE.filter((r) => (rows.includes(r.category) || (!!goal && r.goal === goal)) && (!r.level || r.level === level) && workoutsOf(r).every((x) => canDo(x, profile))).sort((a, b) => score(a) - score(b));
}

/** `was` is how long the routine on Explore takes, when it had to be shortened to the time they have. */
export type GoalDay = { slot: Slot; day: number; copy: ReadyCopy; minutes: number; was?: number };
export type GoalWeek = { days: GoalDay[]; title: string; why: string; cardio: number };

const SLOT: Record<Slot, string> = { lift: 'lifting day', cardio: 'cardio day', hard: 'interval day', mobility: 'mobility day' };

/** The week that serves a goal best with these days, this level, this equipment and this much time. Null when there is nothing they can lift. */
export function weekFor(kind: AimKind, profile: Profile): GoalWeek | null {
  if (kind === 'own') return null;
  const level = levelOf(profile);
  // Something easier beats nothing, so the levels below are next in line.
  const levels = LEVELS.slice(0, LEVELS.indexOf(level) + 1).reverse();
  const ok = (ref: string) => canDo(readyCopy(ref)!.items, profile);
  const first = <V,>(lists: V[][], fits: (v: V) => boolean): V | undefined => lists.flat().find(fits);

  const count = profile.daysPerWeek;
  const split = count >= 4 ? SPLITS[kind]?.[level].find((x) => x.every(ok)) : undefined;
  const pattern: Slot[] = split ? (count === 5 ? ['lift', 'lift', 'cardio', 'lift', 'lift'] : ['lift', 'lift', 'lift', 'lift']) : PATTERN[kind][count];
  const pairs = levels.map((l) => LIFTS[kind as PlannedKind][l]);
  // Repeating the half of a pair they can do comes last.
  const lifts = split ?? first(pairs, (x) => x.every(ok)) ?? first(pairs, (x) => x.some(ok))?.filter(ok) ?? [];
  if (pattern.includes('lift') && !lifts.length) return null;
  const hard = pattern.includes('hard') ? first(levels.map((l) => FILLERS.hard[l]), ok) : undefined;
  const others = { hard, cardio: first(levels.map((l) => FILLERS.cardio[l]), (ref) => ref !== hard && ok(ref)) };
  const loose = MOBILITY.filter(ok);

  const on = weekdaysOf(profile) ?? SPREAD[count];
  const seen: Record<Slot, number> = { lift: 0, cardio: 0, hard: 0, mobility: 0 };
  const days = pattern.flatMap((slot, i): GoalDay[] => {
    const n = seen[slot]++;
    const ref = slot === 'lift' ? lifts[n % lifts.length] : slot === 'mobility' ? loose[n % loose.length] : others[slot];
    // With no cardio they can do here, that day is a walk outside.
    if (!ref) return [];
    const copy = readyCopy(ref)!;
    const day = { slot, day: on[i], copy, minutes: estimateMinutes(copy.items, copy.restSeconds) };
    if (!profile.minutes || day.minutes <= profile.minutes) return [day];
    const items = shorten(copy.items, profile.minutes, copy.restSeconds);
    // The one name that promises a length.
    return [{ ...day, copy: { ...copy, title: copy.title.replace('Forty Steady Minutes', 'Steady Minutes'), items }, minutes: estimateMinutes(items, copy.restSeconds), was: day.minutes }];
  });
  if (!days.length) return null;
  const parts = (['lift', 'hard', 'cardio', 'mobility'] as Slot[]).flatMap((s) => {
    const n = days.filter((d) => d.slot === s).length;
    return n ? [plural(n, SLOT[s])] : [];
  });
  const cardio = days.reduce((n, d) => n + (d.slot === 'lift' ? d.copy.items.filter((i) => isCardio(i)).reduce((x, i) => x + i.sets * i.reps, 0) / 60 : d.slot === 'mobility' ? 0 : d.minutes), 0);
  return { days, title: parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0], why: WHY[kind], cardio: Math.round(cardio / 5) * 5 };
}

/** One routine to repeat instead, for anyone who would rather keep it simple. */
export function simplest(kind: AimKind, profile: Profile, week: GoalWeek | null): ReadyCard | undefined {
  // Stretching is best varied, and the week already is.
  if (kind === 'mobility') return undefined;
  // One routine has to train the whole body, and only losing weight needs lifting and cardio in one.
  const whole: Category[] = ['full', 'home', 'none', ...(kind === 'fat' || kind === 'weight' ? (['lose', 'define'] as const) : kind === 'fitness' ? (['cardio', 'hiit'] as const) : (['build', 'define'] as const))];
  const used = new Set(week?.days.map((d) => d.copy.readyId.split(':')[0]));
  return routinesFor(kind, profile).find((r) => whole.includes(r.category) && !used.has(r.id) && !('workouts' in r && r.days === 2));
}

/** True when their week already is this one. */
export function isMyWeek(week: GoalWeek, profile: Profile, routines: Routine[]): boolean {
  const mine = new Set(weekRoutines(profile, routines.filter(listed)).map((r) => r.readyId));
  const theirs = new Set(week.days.map((d) => d.copy.readyId));
  return mine.size === theirs.size && [...theirs].every((id) => mine.has(id));
}
