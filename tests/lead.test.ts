import { EXERCISES } from '@/data/exercises';
import { FIGURES, POSTER } from '@/data/figures.generated';
import { READY_WEEKS } from '@/data/ready-weeks';
import { READY_ROUTINES } from '@/data/routines';
import { leadOf, readyLead } from '@/lib/lead';

test('the figure is found in every poster', () => {
  for (const e of EXERCISES)
    for (const body of ['male', 'female'] as const) {
      const [x, y, w, h] = FIGURES[e.id][body]!;
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(POSTER.width);
      expect(y + h).toBeLessThanOrEqual(POSTER.height);
      expect(Math.min(w, h)).toBeGreaterThan(40);
    }
});

test('everything on Explore is pictured by one of its own exercises', () => {
  for (const r of READY_ROUTINES) expect(r.items.map((i) => i.exerciseId)).toContain(readyLead(r.id));
  for (const w of READY_WEEKS) expect(w.workouts.flatMap((x) => x.items.map((i) => i.exerciseId))).toContain(readyLead(w.id));
});

test('a copy keeps its picture until that exercise is gone', () => {
  const ready = READY_ROUTINES.find((r) => r.id === 'dumbbell-full')!;
  const lead = readyLead(ready.id);
  expect(leadOf({ items: ready.items, readyId: ready.id })).toBe(lead);
  const rest = ready.items.filter((i) => i.exerciseId !== lead);
  expect(rest.map((i) => i.exerciseId)).toContain(leadOf({ items: rest, readyId: ready.id }));
  expect(leadOf({ items: [] })).toBeUndefined();
  // An exercise that was deleted.
  expect(leadOf({ items: [{ exerciseId: 'gone', sets: 3, reps: 10 }] })).toBeUndefined();
});
