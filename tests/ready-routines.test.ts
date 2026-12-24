import { BODY_PARTS, getExercise } from '@/data/exercises';
import { CATEGORIES, LEVELS, READY_ROUTINES } from '@/data/routines';
import { CARD_COLORS } from '@/lib/card-colors';
import { colorOf, copyOf, needsNothing, readyColor, tipsFor } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { estimateMinutes, setsByPart } from '@/lib/training';

const WEEKLY = { Beginner: 12, Intermediate: 18, Advanced: 22 };
const LANDINGS = { Beginner: 0, Intermediate: 100, Advanced: 120 };

test('every category has two routines at each level, in different colours', () => {
  expect(new Set(READY_ROUTINES.map((r) => r.id)).size).toBe(READY_ROUTINES.length);
  for (const c of CATEGORIES)
    for (const [n, l] of LEVELS.entries()) expect(READY_ROUTINES.filter((r) => r.category === c.id && r.level === l).map(readyColor)).toEqual([n * 2, n * 2 + 1]);
  for (const r of READY_ROUTINES.filter((x) => x.category === 'ten' || x.category === 'none')) expect(needsNothing(r)).toBe(true);
  for (const r of READY_ROUTINES.filter((x) => x.category === 'ten')) expect(estimateMinutes(r.items, r.restSeconds)).toBeLessThanOrEqual(10);
});

// The rules under "Ready-made routines" in docs/training-evidence.md.
test.each(READY_ROUTINES.map((r) => [r.title, r] as const))('%s follows the training rules', (_, r) => {
  const list = r.items.map((i) => ({ ...i, ex: getExercise(i.exerciseId)! }));
  expect(list.every((i) => i.ex)).toBe(true);
  expect([2, 3]).toContain(r.timesPerWeek);

  const lifting = list.filter((i) => i.ex.timed !== 'cardio');
  const sets = setsByPart(lifting);
  sets.core = lifting.filter((i) => i.ex.bodyPart === 'core').reduce((n, i) => n + i.sets, 0);
  for (const p of BODY_PARTS) expect({ p, ok: sets[p] * r.timesPerWeek <= WEEKLY[r.level] }).toEqual({ p, ok: true });

  let small = false;
  for (const { ex, reps, sets: n } of list) {
    if (r.level === 'Beginner') {
      expect(ex.level).toBe('Beginner');
      expect(n).toBeLessThanOrEqual(3);
    }
    if (ex.small && !ex.timed) expect(reps).toBeGreaterThanOrEqual(10);
    if (ex.small) small = true;
    else if (ex.bodyPart !== 'core' && !ex.timed) expect({ id: ex.id, afterSmall: small }).toEqual({ id: ex.id, afterSmall: false });
    if (!ex.timed && !ex.steps && ex.load !== 'bodyweight' && reps <= 8) expect(r.restSeconds).toBeGreaterThanOrEqual(120);
    // Longer cardio is steady, not an interval.
    if (ex.timed === 'cardio' && reps <= 60) expect(r.restSeconds).toBeGreaterThanOrEqual(reps);
  }
  // Skaters land about every 1.2 seconds.
  const landings = list.reduce((n, i) => n + (['burpee', 'squat-jump', 'box-jump'].includes(i.exerciseId) ? i.sets * i.reps : i.exerciseId === 'skater' ? (i.sets * i.reps) / 1.2 : 0), 0);
  expect(landings).toBeLessThanOrEqual(LANDINGS[r.level]);
  expect(tipsFor(r).some((t) => t.includes('jumps'))).toBe(landings > 0 || list.some((i) => ['jump-rope', 'jumping-jack', 'high-knees'].includes(i.exerciseId)));
});

test('a copy keeps its colour until another is picked', () => {
  const s = useStore.getState;
  const ready = READY_ROUTINES.find((r) => r.level === 'Advanced')!;
  const id = s().createRoutine(copyOf(ready));
  const mine = () => s().routines.find((r) => r.id === id)!;
  expect(colorOf(mine())).toBe(readyColor(ready));
  s().updateRoutine(id, { color: 0 });
  expect(colorOf(mine())).toBe(0);
  // A colour from a newer version of the app, and routines that never had one.
  expect(CARD_COLORS[colorOf({ id: 'abc', color: 99 })]).toBeDefined();
  expect(colorOf({ id: 'abc' })).toBe(colorOf({ id: 'abc' }));
});
