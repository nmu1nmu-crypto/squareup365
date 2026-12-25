import type { IconName } from '@/components/icon';
import { kitLabel } from '@/data/equipment';
import { getExercise } from '@/data/exercises';
import { READY_WEEKS, type ReadyWeek } from '@/data/ready-weeks';
import { CATEGORIES, LEVELS, READY_ROUTINES, type ReadyRoutine } from '@/data/routines';
import { CARD_COLORS } from './card-colors';
import { plural } from './format';
import { WEEKDAYS } from './options';
import { TRAINER_NAME } from './trainer';
import { estimateMinutes } from './training';
import type { Goal, PlanItem, Routine, Workout } from './types';

export const nameOf = (r: Pick<Routine, 'title'>): string => r.title.trim() || 'My routine';

/** Who made it, shown under every routine in a list. */
export function sourceOf(r: Pick<Routine, 'from'>): { icon: IconName; label: string } {
  switch (r.from) {
    case 'setup':
      return { icon: 'figure', label: 'Suggested for you' };
    case 'gympal':
      return { icon: 'spark', label: `Made by ${TRAINER_NAME}` };
    case 'ready':
      return { icon: 'explore', label: 'From Explore' };
    case 'friend':
      return { icon: 'share', label: 'From a friend' };
    default:
      return { icon: 'user', label: 'Made by you' };
  }
}

/** "4 exercises, 30 min" */
export const infoOf = (items: PlanItem[], restSeconds: number): string => (items.length ? `${plural(items.length, 'exercise')}, ${estimateMinutes(items, restSeconds)} min` : 'No exercises yet');

/** "Monday", "Monday and Friday", "Monday, Wednesday and Friday" */
export function dayNames(days: number[]): string {
  const names = days.map((d) => WEEKDAYS[d]);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? '');
}

/** What to start for a routine. `items` can differ from its own on a day that was changed. */
export const sessionOf = (r: Routine, items = r.items) => ({ title: nameOf(r), items, restSeconds: r.restSeconds, routineId: r.id });

/** The name of a workout started with nothing in it. */
export const EMPTY_TITLE = 'Workout';

/** A workout's exercises, as a routine would list them. */
export const itemsOf = (w: Pick<Workout, 'exercises'>): PlanItem[] => w.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length, reps: e.targetReps }));

/** The things to save when a ready-made routine is copied. */
export const copyOf = (r: ReadyRoutine) => ({ title: r.title, items: r.items, restSeconds: r.restSeconds, from: 'ready' as const, readyId: r.id });

/** Colour shows the level on Explore. Routines next to each other at the same level take turns with its two colours. */
export function readyColor(r: ReadyRoutine): number {
  const pair = READY_ROUTINES.filter((x) => x.category === r.category && x.level === r.level);
  return LEVELS.indexOf(r.level) * 2 + (pair.indexOf(r) % 2);
}

/** The id kept with a copy of one of a week's workouts. */
export const weekCopyId = (w: ReadyWeek, workout: number): string => `${w.id}:${workout}`;

/** The four-day week a copy came from, if it came from one. */
export const weekOfCopy = (readyId: string | undefined): ReadyWeek | undefined => READY_WEEKS.find((w) => readyId?.startsWith(`${w.id}:`));

/** The things to save when a four-day week is copied: one routine for each of its workouts. */
export const copiesOf = (w: ReadyWeek) => w.workouts.map((x, i) => ({ title: `${w.title}: ${x.title}`, items: x.items, restSeconds: w.restSeconds, from: 'ready' as const, readyId: weekCopyId(w, i) }));

/** Which workout falls on which of the chosen days: they take turns. */
export const turnsOf = (w: ReadyWeek, days: number[]): { day: number; workout: number }[] => days.map((day, i) => ({ day, workout: i % w.workouts.length }));

/** Weeks come after the single routines of their level, and carry on taking turns with its two colours. */
export function weekColor(w: ReadyWeek): number {
  const same = (x: Pick<ReadyWeek, 'category' | 'level'>) => x.category === w.category && x.level === w.level;
  return LEVELS.indexOf(w.level) * 2 + ((READY_ROUTINES.filter(same).length + READY_WEEKS.filter(same).indexOf(w)) % 2);
}

/** The colour someone picked, or the one it had on Explore, or one that stays the same for that routine. */
export function colorOf(r: Pick<Routine, 'id' | 'color' | 'readyId'>): number {
  if (r.color !== undefined && CARD_COLORS[r.color]) return r.color;
  const ready = READY_ROUTINES.find((x) => x.id === r.readyId);
  const week = weekOfCopy(r.readyId);
  return ready ? readyColor(ready) : week ? weekColor(week) : [...r.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % CARD_COLORS.length;
}

/** Exercises where a sturdy chair does the job of a bench. */
const CHAIR_WILL_DO = ['one-arm-row', 'shoulder-press', 'bench-dip', 'split-squat', 'step-up'];

/** What these exercises need, in words. */
export function kitFor(items: PlanItem[]): string[] {
  const list = items.map((i) => getExercise(i.exerciseId)!);
  const chair = list.every((e) => CHAIR_WILL_DO.includes(e.id) || !e.needs.some((group) => group[0] === 'bench'));
  // One item from each group is enough, so list the plainest one.
  return [...new Set(list.flatMap((e) => e.needs.map((group) => group[0])))].map((k) => (k === 'bench' && chair ? 'Bench or sturdy chair' : kitLabel(k)));
}

/** True when it can be done with nothing at all. */
export const needsNothing = (r: Pick<ReadyRoutine, 'items'>): boolean => r.items.every((i) => !getExercise(i.exerciseId)?.needs.length && !getExercise(i.exerciseId)?.prop);

const JUMPS = ['burpee', 'squat-jump', 'skater', 'box-jump', 'jump-rope', 'jumping-jack', 'high-knees'];

const GOAL_TIP: Record<Goal, string> = {
  strength: 'Stop each set with 2 or 3 good reps left. Once every set feels solid, add weight or pick a harder version.',
  muscle: 'Stop each set when you could still do 1 to 3 more.',
  endurance: 'Go lighter than usual, keep moving for every rep, and stop when your form slips.',
  hiit: 'Work hard, but keep every move tidy. If you can’t recover in the rest, take longer.',
};

/** "90 seconds", "2 minutes", "2 and a half minutes" */
export const restWords = (s: number): string => (s < 120 || s % 30 ? `${s} seconds` : `${Math.floor(s / 60)}${s % 60 ? ' and a half' : ''} minutes`);

/** How to do a ready-made routine well and safely. The reasons are in docs/training-evidence.md. */
export function tipsFor(r: Pick<ReadyRoutine, 'category' | 'restSeconds' | 'goal' | 'items' | 'level'>, week = false): string[] {
  const category = CATEGORIES.find((c) => c.id === r.category)!;
  return [
    `Warm up for 5 minutes first. Rest ${restWords(r.restSeconds)} between ${r.goal === 'hiit' ? 'rounds' : 'sets'}.`,
    GOAL_TIP[r.goal],
    week ? 'Upper and lower days take turns, so each part gets at least a day off. Keep them in this order.' : 'Leave at least a day between sessions.',
    ...(r.items.some((i) => JUMPS.includes(i.exerciseId)) ? ['This one has jumps. Land softly, and stop when your landings get heavy.'] : []),
    ...('pair' in category ? [category.pair] : []),
    ...(r.level === 'Beginner' ? [] : ['If you’re new to exercise or have a health condition, start with Beginner and check with your GP.']),
  ];
}

/** Which of several copies of the same exercise a row is. */
export const copyAt = (items: PlanItem[], index: number): number => items.slice(0, index).filter((i) => i.exerciseId === items[index].exerciseId).length;

/** Changes one exercise in a list, or takes it out when `change` is null. `copy` tells apart the same exercise listed twice. */
export function changeItem(items: PlanItem[], exerciseId: string, copy: number, change: Partial<PlanItem> | null): PlanItem[] {
  let seen = 0;
  return items.flatMap((i) => (i.exerciseId !== exerciseId || seen++ !== copy ? [i] : change ? [{ ...i, ...change }] : []));
}
