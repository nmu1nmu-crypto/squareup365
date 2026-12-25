import { BODY_PARTS, getExercise } from '@/data/exercises';
import { DAYS_A_WEEK, READY_WEEKS, USUAL_DAYS } from '@/data/ready-weeks';
import { READY_ROUTINES } from '@/data/routines';
import { colorOf, copiesOf, readyColor, turnsOf, weekColor, weekOfCopy } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { estimateMinutes, setsByPart } from '@/lib/training';

const MOST = { Intermediate: 18, Advanced: 22 };
const lifts = (items: (typeof READY_WEEKS)[number]['workouts'][number]['items']) => items.filter((i) => getExercise(i.exerciseId)!.timed !== 'cardio');
/** Sets for each part. Core counts direct work only. */
const parts = (items: Parameters<typeof lifts>[0]) => ({ ...setsByPart(lifts(items)), core: lifts(items).filter((i) => getExercise(i.exerciseId)!.bodyPart === 'core').reduce((n, i) => n + i.sets, 0) });

test('Full body, Muscle definition and Lose weight each have four-day weeks for Intermediate and Advanced', () => {
  for (const category of ['full', 'define', 'lose']) for (const level of ['Intermediate', 'Advanced']) expect(READY_WEEKS.some((w) => w.category === category && w.level === level)).toBe(true);
  // Guidance for new people is two or three days.
  expect(READY_WEEKS.filter((w) => w.level === 'Beginner')).toEqual([]);
  const names = [...READY_ROUTINES, ...READY_WEEKS].map((r) => r.title);
  expect(new Set(names).size).toBe(names.length);
  const ids = [...READY_ROUTINES, ...READY_WEEKS].map((r) => r.id);
  expect(new Set(ids).size).toBe(ids.length);
});

// The rules under "Four-day weeks" in docs/training-evidence.md.
test.each(READY_WEEKS.map((w) => [w.title, w] as const))('%s follows the training rules', (_, w) => {
  expect([2, 4]).toContain(w.workouts.length);
  const week = Object.fromEntries(BODY_PARTS.map((p) => [p, 0]));
  const lower = w.workouts.map((x) => parts(x.items).quads > 0 && parts(x.items).chest === 0);
  // Upper and lower take turns.
  lower.forEach((on, i) => expect(on).toBe(i % 2 === 1));
  for (const { workout } of turnsOf(w, USUAL_DAYS)) {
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

test('adding a week makes one routine for each workout and puts them on the chosen days', () => {
  const s = useStore.getState;
  s().completeOnboarding({ body: 'male', goal: 'muscle', daysPerWeek: 2, place: 'gym', theme: 'ember', unit: 'kg', experience: 'some' } as Parameters<ReturnType<typeof s>['completeOnboarding']>[0]);
  const old = s().createRoutine({ title: 'Mine' });
  s().setRoutineDays(old, [2]);

  const two = READY_WEEKS.find((w) => w.workouts.length === 2)!;
  s().addWeek(two, USUAL_DAYS);
  const copies = s().routines.filter((r) => weekOfCopy(r.readyId) === two);
  expect(copies.map((r) => r.title)).toEqual(copiesOf(two).map((c) => c.title));
  const [a, b] = copies.map((r) => r.id);
  expect(s().profile!.week!.days).toEqual([a, b, null, a, b, null, null]);
  expect(s().profile!.daysPerWeek).toBe(DAYS_A_WEEK);
  // The old one keeps its place in the list.
  expect(s().routines.find((r) => r.id === old)!.deletedAt).toBeFalsy();
  expect(copies.map(colorOf)).toEqual([weekColor(two), weekColor(two)]);

  const four = READY_WEEKS.find((w) => w.workouts.length === 4)!;
  const before = s().profile!.week!.days;
  s().addWeek(four, null);
  expect(s().routines.filter((r) => weekOfCopy(r.readyId) === four)).toHaveLength(4);
  expect(s().profile!.week!.days).toEqual(before);
});

test('a week never has the same colour as the card before it', () => {
  for (const w of READY_WEEKS) {
    const same = <T extends { category: string; level: string }>(list: T[]) => list.filter((r) => r.category === w.category && r.level === w.level);
    const row = [...same(READY_ROUTINES).map(readyColor), ...same(READY_WEEKS).map(weekColor)];
    row.slice(1).forEach((c, i) => expect(c).not.toBe(row[i]));
  }
});
