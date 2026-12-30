import type { IconName } from '@/components/icon';
import { kitLabel, type Kit } from '@/data/equipment';
import { getExercise } from '@/data/exercises';
import { pairOf, READY_WEEKS, type ReadyWeek } from '@/data/ready-weeks';
import { CATEGORIES, READY_ROUTINES, type ReadyRoutine } from '@/data/routines';
import { plural } from './format';
import { goalOf, WEEKDAYS } from './options';
import { joinNext, leaveRun, partnerOf, runAt, runsOf } from './superset';
import { estimateMinutes } from './training';
import type { Goal, PlanItem, Routine, Workout } from './types';

export const nameOf = (r: Pick<Routine, 'title'>): string => r.title.trim() || 'My routine';

/** Who made it, shown under every routine in a list. */
export function sourceOf(r: Pick<Routine, 'from'>): { icon: IconName; label: string } {
  switch (r.from) {
    case 'setup':
      return { icon: 'figure', label: 'Suggested for you' };
    case 'gympal':
      return { icon: 'spark', label: 'Built for you' };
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
export const dayNames = (days: number[]): string => listOf(days.map((d) => WEEKDAYS[d]));

/** "Session 2", "Sessions 2 and 4" */
export const sessionNames = (numbers: number[]): string => `${numbers.length > 1 ? 'Sessions' : 'Session'} ${listOf(numbers.map(String))}`;

const listOf = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? ''));

/** What to start for a routine. `items` can differ from its own on a day that was changed. */
export const sessionOf = (r: Routine, items = r.items) => ({ title: nameOf(r), items, restSeconds: r.restSeconds, routineId: r.id });

/** The name of a workout started with nothing in it. */
export const EMPTY_TITLE = 'Workout';

/** A workout's exercises, as a routine would list them. */
export const itemsOf = (w: Pick<Workout, 'exercises'>): PlanItem[] => w.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length, reps: e.targetReps, ...(e.group && { group: e.group }) }));

/** The ready-made routine that always comes with the back care advice. */
export const BACK_CARE = 'mobility-back';

/** The things to save when a ready-made routine is copied. */
export const copyOf = (r: ReadyRoutine) => ({ title: r.title, items: r.items, restSeconds: r.restSeconds, from: 'ready' as const, readyId: r.id });

/** The id kept with a copy of one of a week's workouts. */
export const weekCopyId = (w: ReadyWeek, workout: number): string => w.workouts[workout].id ?? `${w.id}:${workout}`;

/** The name of one of a week's workouts on its own. */
export const weekTitle = (w: ReadyWeek, workout: number): string => (w.workouts[workout].id ? w.workouts[workout].title : `${w.title}: ${w.workouts[workout].title}`);

/** The week or pair a copy came from, if it came from one. */
export const weekOfCopy = (readyId: string | undefined): ReadyWeek | undefined => readyId === undefined ? undefined : (READY_WEEKS.find((w) => readyId.startsWith(`${w.id}:`)) ?? pairOf(readyId));

/** The cards on Explore that these copies came from. A pair counts once both halves are there. */
export function cardsOf(readyIds: (string | undefined)[]): Set<string> {
  return new Set(readyIds.flatMap((id) => {
    const w = weekOfCopy(id);
    if (!w) return id ? [id] : [];
    return w.days !== 2 || w.workouts.every((x) => readyIds.includes(x.id)) ? [w.id] : [];
  }));
}

/** The things to save when a week is copied: one routine for each of its workouts. */
export const copiesOf = (w: ReadyWeek) => w.workouts.map((x, i) => ({ title: weekTitle(w, i), items: x.items, restSeconds: w.restSeconds, from: 'ready' as const, readyId: weekCopyId(w, i) }));

/** What gets saved when something from Explore is copied. */
export type ReadyCopy = ReturnType<typeof copyOf>;

/** The copy for a routine's id, or for one workout of a ready-made week, such as "week-grow:1". */
export function readyCopy(id: string): ReadyCopy | undefined {
  const week = weekOfCopy(id);
  if (week) return copiesOf(week).find((c) => c.readyId === id);
  const r = READY_ROUTINES.find((x) => x.id === id);
  return r && copyOf(r);
}

/** Which workout falls on which of the chosen days: they take turns. */
export const turnsOf = (w: ReadyWeek, days: number[]): { day: number; workout: number }[] => days.map((day, i) => ({ day, workout: i % w.workouts.length }));

/** Exercises where a sturdy chair does the job of a bench. */
const CHAIR_WILL_DO = ['one-arm-row', 'shoulder-press', 'bench-dip', 'split-squat', 'step-up'];

/** What these exercises need, in words. */
export function kitFor(items: PlanItem[]): string[] {
  const list = items.map((i) => getExercise(i.exerciseId)!);
  const chair = list.every((e) => CHAIR_WILL_DO.includes(e.id) || !e.needs.some((group) => group[0] === 'bench'));
  // One item from each group is enough, so list the plainest one, unless something else here already needs another.
  const sure = new Set(list.flatMap((e) => e.needs.filter((group) => group.length === 1).map((group) => group[0])));
  const pick = (group: Kit[]) => (sure.has(group[0]) ? group[0] : (group.find((k) => sure.has(k)) ?? group[0]));
  return [...new Set(list.flatMap((e) => e.needs.map(pick)))].map((k) => (k === 'bench' && chair ? 'Bench or sturdy chair' : kitLabel(k)));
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

/** Cardio at one pace, with or without lifting first. It sits under the HIIT goal, but has no intervals. */
export function isSteady(r: Pick<ReadyRoutine, 'goal' | 'items'>): boolean {
  const cardio = r.items.filter((i) => getExercise(i.exerciseId)?.timed === 'cardio');
  return r.goal === 'hiit' && cardio.length > 0 && cardio.every((i) => i.sets === 1);
}

/** What a card on Explore is for, in one word to follow its level. */
export const aimOf = (r: Pick<ReadyRoutine, 'goal' | 'items'>): string | null => (!r.goal ? null : isSteady(r) ? 'cardio' : r.goal === 'hiit' ? goalOf(r.goal).label : goalOf(r.goal).label.toLowerCase());

/** Heavy enough to need lighter sets first. */
const isHeavy = (i: PlanItem): boolean => {
  const ex = getExercise(i.exerciseId);
  return !!ex && ex.load !== 'bodyweight' && !ex.timed && !ex.steps && i.reps <= 8;
};

/** "90 seconds", "2 minutes", "2 and a half minutes" */
export const restWords = (s: number): string => (s < 120 || s % 30 ? `${s} seconds` : `${Math.floor(s / 60)}${s % 60 ? ' and a half' : ''} minutes`);

/** How to do a ready-made routine well and safely. The reasons are in docs/training-evidence.md. */
export function tipsFor(r: Pick<ReadyRoutine, 'category' | 'restSeconds' | 'goal' | 'items' | 'level' | 'care'>, week?: ReadyWeek): string[] {
  const category = CATEGORIES.find((c) => c.id === r.category)!;
  if (!r.goal)
    return [
      `${r.care?.when ?? 'Walk around for a few minutes first, or do it after training.'} Rest ${restWords(r.restSeconds)} between moves.`,
      ...(r.care ? [r.care.feel] : []),
      'It’s gentle enough for most days, also next to your other workouts.',
      ...('pair' in category ? [category.pair] : []),
      ...(r.care ? [r.care.ask] : []),
    ];
  const steady = isSteady(r);
  const lifts = r.items.some((i) => getExercise(i.exerciseId)?.timed !== 'cardio');
  return [
    `Warm up for 5 minutes first. Rest ${restWords(r.restSeconds)} between ${steady && !lifts ? 'exercises' : steady ? 'sets' : r.goal === 'hiit' ? 'rounds' : 'sets'}.`,
    ...(runsOf(r.items).some((run) => run.length > 1) ? ['Exercises joined as a superset go one after the other. Rest once you’ve done one set of each.'] : []),
    // The long ones are more than a new person needs at first.
    ...(r.level === 'Beginner' && (week?.days === 2 ? 0 : r.items.length) >= 8 && lifts && !steady ? ['If you’re new, do 2 sets of each for the first two weeks, then build up.'] : []),
    ...(r.items.some(isHeavy) ? ['Before each heavy lift, do two lighter sets of about 6: one at 40% of your weight for the day, then one at 80%.'] : []),
    ...(steady && lifts ? ['Stop each set when you could still do 1 to 3 more.'] : []),
    steady ? `${lifts ? 'On the machines, go' : 'Go'} at a pace where you can still talk in short sentences. Slow down if you can’t.` : GOAL_TIP[r.goal],
    week?.days === 2 ? 'Take turns with the two workouts, with at least a day between them.' : week ? 'The workouts take turns, so the big muscles get a day off in between. Keep them in this order.' : 'Leave at least a day between sessions.',
    ...(r.items.some((i) => JUMPS.includes(i.exerciseId)) ? ['This one has jumps. Land softly, and stop when your landings get heavy.'] : []),
    ...('pair' in category ? [category.pair] : []),
    ...(r.level === 'Beginner' ? [] : ['If you’re new to exercise or have a health condition, start with Beginner and check with your GP.']),
  ];
}

/** Which of several copies of the same exercise a row is. */
export const copyAt = (items: PlanItem[], index: number): number => items.slice(0, index).filter((i) => i.exerciseId === items[index].exerciseId).length;

/** Where an exercise is in a list, or -1. `copy` tells apart the same exercise listed twice. */
export const indexOfItem = (items: PlanItem[], exerciseId: string, copy: number): number => items.findIndex((i, at) => i.exerciseId === exerciseId && copyAt(items, at) === copy);

/** Joins an exercise with `partner` as a superset, or takes it out of its superset when that is null. Leaves a list alone where the two aren't side by side. */
export function pairItem(items: PlanItem[], exerciseId: string, copy: number, partner: string | null): PlanItem[] {
  const at = indexOfItem(items, exerciseId, copy);
  if (at < 0) return items;
  if (partner === null) return runAt(items, at).length > 1 ? leaveRun(items, at) : items;
  const other = partnerOf(items, at);
  return other !== null && items[other].exerciseId === partner ? joinNext(items, Math.min(at, other)) : items;
}

/** Changes one exercise in a list, or takes it out when `change` is null. `copy` tells apart the same exercise listed twice. */
export function changeItem(items: PlanItem[], exerciseId: string, copy: number, change: Partial<PlanItem> | null): PlanItem[] {
  let seen = 0;
  return items.flatMap((i) => (i.exerciseId !== exerciseId || seen++ !== copy ? [i] : change ? [{ ...i, ...change }] : []));
}
