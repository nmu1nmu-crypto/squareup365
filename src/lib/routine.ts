import type { IconName } from '@/components/icon';
import type { ReadyRoutine } from '@/data/routines';
import { plural } from './format';
import { WEEKDAYS } from './options';
import { TRAINER_NAME } from './trainer';
import { estimateMinutes } from './training';
import type { PlanItem, Routine, Workout } from './types';

export const nameOf = (r: Pick<Routine, 'title'>): string => r.title.trim() || 'My routine';

/** Who made it, shown under every routine in a list. */
export function sourceOf(r: Pick<Routine, 'from'>): { icon: IconName; label: string } {
  switch (r.from) {
    case 'setup':
      return { icon: 'figure', label: 'Suggested for you' };
    case 'gympal':
      return { icon: 'spark', label: `Made by ${TRAINER_NAME}` };
    case 'ready':
      return { icon: 'list', label: 'From ready-made' };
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

/** Which of several copies of the same exercise a row is. */
export const copyAt = (items: PlanItem[], index: number): number => items.slice(0, index).filter((i) => i.exerciseId === items[index].exerciseId).length;

/** Changes one exercise in a list, or takes it out when `change` is null. `copy` tells apart the same exercise listed twice. */
export function changeItem(items: PlanItem[], exerciseId: string, copy: number, change: Partial<PlanItem> | null): PlanItem[] {
  let seen = 0;
  return items.flatMap((i) => (i.exerciseId !== exerciseId || seen++ !== copy ? [i] : change ? [{ ...i, ...change }] : []));
}
