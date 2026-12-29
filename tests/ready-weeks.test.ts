import { BODY_PARTS, getExercise } from '@/data/exercises';
import { READY_WEEKS, usualDays } from '@/data/ready-weeks';
import { READY_ROUTINES } from '@/data/routines';
import { copiesOf, turnsOf, weekOfCopy } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { runAt } from '@/lib/superset';
import { estimateMinutes, setsByPart } from '@/lib/training';

const MOST = { Beginner: 18, Intermediate: 18, Advanced: 22 };
/** Long sessions, past the usual limits on purpose. See "Long sessions" in docs/training-evidence.md. */
const LONG = ['week-first', 'week-switch', 'week-halves', 'week-grow', 'week-muscle', 'week-six', 'week-lean-six', 'week-long-lean', 'week-move', 'week-run'];
const LONG_MOST = { Beginner: 18, Intermediate: 24, Advanced: 30 };
const BIG_PARTS = ['chest', 'back', 'quads', 'glutes'] as const;
const lifts = (items: (typeof READY_WEEKS)[number]['workouts'][number]['items']) => items.filter((i) => getExercise(i.exerciseId)!.timed !== 'cardio');
/** Sets for each part. Core counts direct work only. */
const parts = (items: Parameters<typeof lifts>[0]) => ({ ...setsByPart(lifts(items)), core: lifts(items).filter((i) => getExercise(i.exerciseId)!.bodyPart === 'core').reduce((n, i) => n + i.sets, 0) });

test('Full body, Build muscle, Muscle definition and Lose weight each have weeks for Intermediate and Advanced', () => {
  for (const category of ['full', 'build', 'define', 'lose']) for (const level of ['Intermediate', 'Advanced']) expect(READY_WEEKS.some((w) => w.category === category && w.level === level)).toBe(true);
  // Most guidance for new people is two or three days, so there are only a few, each with every muscle twice at most.
  expect(READY_WEEKS.filter((w) => w.level === 'Beginner').map((w) => w.id)).toEqual(['week-first', 'week-grow']);
  const names = [...READY_ROUTINES, ...READY_WEEKS].map((r) => r.title);
  expect(new Set(names).size).toBe(names.length);
  const ids = [...READY_ROUTINES, ...READY_WEEKS].map((r) => r.id);
  expect(new Set(ids).size).toBe(ids.length);
});

// The rules under "Four-day weeks" in docs/training-evidence.md.
test.each(READY_WEEKS.filter((w) => !LONG.includes(w.id)).map((w) => [w.title, w] as const))('%s follows the training rules', (_, w) => {
  expect([2, 4]).toContain(w.workouts.length);
  const week = Object.fromEntries(BODY_PARTS.map((p) => [p, 0]));
  const lower = w.workouts.map((x) => parts(x.items).quads > 0 && parts(x.items).chest === 0);
  // Upper and lower take turns.
  lower.forEach((on, i) => expect(on).toBe(i % 2 === 1));
  for (const { workout } of turnsOf(w, usualDays(w))) {
    const p: Record<string, number> = parts(w.workouts[workout].items);
    for (const b of BODY_PARTS) {
      week[b] += p[b];
      expect({ b, ok: p[b] <= 11 }).toEqual({ b, ok: true });
    }
  }
  for (const b of BODY_PARTS) expect({ b, ok: week[b] <= MOST[w.level as keyof typeof MOST] }).toEqual({ b, ok: true });
  for (const b of ['chest', 'back', 'quads', 'glutes']) expect({ b, ok: week[b] >= 10 }).toEqual({ b, ok: true });

  for (const x of w.workouts) {
    const list = lifts(x.items);
    const [least, most] = w.category === 'define' ? [8, 10] : w.goal === 'strength' ? [3, 6] : [6, 8];
    expect(list.length).toBeGreaterThanOrEqual(least);
    expect(list.length).toBeLessThanOrEqual(most);
    expect(estimateMinutes(x.items, w.restSeconds)).toBeLessThanOrEqual(60);
    expect(x.items.some((i) => getExercise(i.exerciseId)!.timed === 'cardio')).toBe(w.category === 'lose');
    let small = false;
    for (const i of list) {
      const ex = getExercise(i.exerciseId)!;
      if (ex.small) {
        small = true;
        if (!ex.timed) expect(i.reps).toBeGreaterThanOrEqual(10);
      } else if (ex.bodyPart !== 'core') expect({ id: ex.id, afterSmall: small }).toEqual({ id: ex.id, afterSmall: false });
      if (!ex.timed && ex.load !== 'bodyweight' && i.reps <= 8) expect(w.restSeconds).toBeGreaterThanOrEqual(120);
    }
  }
});

test.each(READY_WEEKS.filter((w) => LONG.includes(w.id)).map((w) => [w.title, w] as const))('%s is long, but gives each big muscle a day off', (_, w) => {
  const days = usualDays(w);
  const turns = turnsOf(w, days);
  const direct = turns.map((t) => new Set(lifts(w.workouts[t.workout].items).filter((i) => !getExercise(i.exerciseId)!.small).map((i) => getExercise(i.exerciseId)!.bodyPart)));
  days.forEach((day, n) => {
    if (days[n + 1] === day + 1) expect(BIG_PARTS.filter((p) => direct[n].has(p) && direct[n + 1].has(p))).toEqual([]);
  });
  for (const b of BODY_PARTS) {
    const each = turns.map((t) => (parts(w.workouts[t.workout].items) as Record<string, number>)[b]);
    // Shoulders help in every press and row, and core recovers quickly. Six days have room for a little more.
    const room = (['shoulders', 'core'].includes(b) ? 10 : 0) + (w.days === 6 ? 8 : 0);
    expect({ b, ok: each.reduce((x, y) => x + y) <= LONG_MOST[w.level] + room }).toEqual({ b, ok: true });
    expect({ b, ok: Math.max(...each) <= (w.days === 6 ? 14 : 12) + (b === 'shoulders' ? 3 : 0) }).toEqual({ b, ok: true });
  }
  for (const x of w.workouts) {
    expect(new Set(x.items.map((i) => i.exerciseId)).size).toBe(x.items.length);
    expect(estimateMinutes(x.items, w.restSeconds)).toBeLessThanOrEqual(w.level === 'Beginner' ? 60 : 90);
    expect(x.items.some((i) => getExercise(i.exerciseId)!.timed === 'cardio') || w.category !== 'lose').toBe(true);
    let small = false;
    for (const [n, i] of x.items.entries()) {
      const ex = getExercise(i.exerciseId)!;
      if (w.level === 'Beginner') expect({ id: ex.id, level: ex.level, ok: i.sets <= 3 }).toEqual({ id: ex.id, level: 'Beginner', ok: true });
      if (ex.timed === 'cardio' && i.reps <= 60) expect(w.restSeconds).toBeGreaterThanOrEqual(i.reps);
      if (ex.timed) continue;
      expect({ id: ex.id, ok: i.reps >= 10 }).toEqual({ id: ex.id, ok: true });
      // A small move beside a big one in a superset rides along.
      if (ex.small) small ||= runAt(x.items, n).every((m) => getExercise(x.items[m].exerciseId)!.small || getExercise(x.items[m].exerciseId)!.bodyPart === 'core');
      else if (ex.bodyPart !== 'core') expect({ id: ex.id, afterSmall: small }).toEqual({ id: ex.id, afterSmall: false });
    }
  }
});

test('a six-day week fills six days', () => {
  const s = useStore.getState;
  const six = READY_WEEKS.find((w) => w.workouts.length === 3)!;
  s().completeOnboarding({ body: 'male', goal: 'muscle', daysPerWeek: 2, place: 'gym', theme: 'ember', unit: 'kg', experience: 'some' } as Parameters<ReturnType<typeof s>['completeOnboarding']>[0]);
  s().addWeek(six, usualDays(six));
  const [a, b, c] = s().routines.filter((r) => weekOfCopy(r.readyId) === six).map((r) => r.id);
  expect(s().profile!.week!.days).toEqual([a, b, c, a, b, c, null]);
});

test('adding a week makes one routine for each workout and puts them on the chosen days', () => {
  const s = useStore.getState;
  s().completeOnboarding({ body: 'male', goal: 'muscle', daysPerWeek: 2, place: 'gym', theme: 'ember', unit: 'kg', experience: 'some' } as Parameters<ReturnType<typeof s>['completeOnboarding']>[0]);
  const old = s().createRoutine({ title: 'Mine' });
  s().setRoutineDays(old, [2]);

  const two = READY_WEEKS.find((w) => w.workouts.length === 2 && !w.days)!;
  s().addWeek(two, usualDays(two));
  const copies = s().routines.filter((r) => weekOfCopy(r.readyId) === two);
  expect(copies.map((r) => r.title)).toEqual(copiesOf(two).map((c) => c.title));
  const [a, b] = copies.map((r) => r.id);
  expect(s().profile!.week!.days).toEqual([a, b, null, a, b, null, null]);
  expect(s().profile!.daysPerWeek).toBe(4);
  // The old one keeps its place in the list.
  expect(s().routines.find((r) => r.id === old)!.deletedAt).toBeFalsy();

  const four = READY_WEEKS.find((w) => w.workouts.length === 4)!;
  const before = s().profile!.week!.days;
  s().addWeek(four, null);
  expect(s().routines.filter((r) => weekOfCopy(r.readyId) === four)).toHaveLength(4);
  expect(s().profile!.week!.days).toEqual(before);
});
