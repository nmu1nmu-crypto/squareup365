import { getExercise } from '@/data/exercises';
import { FIGURES, POSTER } from '@/data/figures.generated';
import { READY_PAIRS, READY_WEEKS } from '@/data/ready-weeks';
import { READY_ROUTINES } from '@/data/routines';
import type { PlanItem, Routine } from './types';

/** How much of its picture the figure fills, up to a point: past that, bigger isn't better. */
function size(id: string): number {
  const box = FIGURES[id]?.male;
  return box ? Math.min(0.45, (box[2] * box[3]) / (POSTER.width * POSTER.height)) : 0;
}

/** The exercise that stands for a routine: one that fills its picture, near the top of the list, and seldom core. */
function pick(items: PlanItem[], less: (id: string) => number = () => 0): string | undefined {
  const core = items.every((i) => getExercise(i.exerciseId)?.bodyPart === 'core');
  let best: string | undefined;
  let most = -Infinity;
  items.forEach((i, n) => {
    const ex = getExercise(i.exerciseId);
    if (!ex) return;
    const score = size(i.exerciseId) - n * 0.02 - less(i.exerciseId) - (!core && ex.bodyPart === 'core' ? 0.3 : 0);
    if (score > most) [best, most] = [i.exerciseId, score];
  });
  return best;
}

/** For everything on Explore, chosen together so that the same picture seldom comes up twice in a category. */
const READY_LEAD: Record<string, string> = {};
const shown = new Map<string, number>();
for (const r of [...READY_ROUTINES, ...READY_WEEKS, ...READY_PAIRS]) {
  const seen = (key: string) => shown.get(key) ?? 0;
  const id = pick('workouts' in r ? r.workouts.flatMap((w) => w.items) : r.items, (x) => seen(`${r.category}/${x}`) * 0.25 + seen(x) * 0.03)!;
  READY_LEAD[r.id] = id;
  for (const key of [id, `${r.category}/${id}`]) shown.set(key, seen(key) + 1);
}
export const readyLead = (id: string): string => READY_LEAD[id];

/** The picture for one of your routines. A copy keeps the one it had on Explore while it still has that exercise. */
export function leadOf(r: Pick<Routine, 'items' | 'readyId'>): string | undefined {
  const ready = r.readyId ? READY_LEAD[r.readyId] : undefined;
  return ready && r.items.some((i) => i.exerciseId === ready) ? ready : pick(r.items);
}
