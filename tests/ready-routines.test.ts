import { BODY_PARTS, getExercise } from '@/data/exercises';
import { CATEGORIES, LEVELS, READY_ROUTINES } from '@/data/routines';
import { CARD_COLORS } from '@/lib/card-colors';
import { colorOf, copyOf, needsNothing, readyColor, tipsFor } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { BIG, estimateMinutes, setsByPart } from '@/lib/training';

const WEEKLY = { Beginner: 12, Intermediate: 18, Advanced: 22 };
const LANDINGS = { Beginner: 0, Intermediate: 100, Advanced: 120 };

test('every category has two or more routines at each level, and neighbours have different colours', () => {
  expect(new Set(READY_ROUTINES.map((r) => r.id)).size).toBe(READY_ROUTINES.length);
  for (const c of CATEGORIES)
    for (const [n, l] of LEVELS.entries()) expect(READY_ROUTINES.filter((r) => r.category === c.id && r.level === l).map(readyColor)).toEqual(expect.arrayContaining([n * 2, n * 2 + 1]));
  for (const [i, r] of READY_ROUTINES.entries()) {
    const next = READY_ROUTINES[i + 1];
    if (next?.category === r.category && next.level === r.level) expect(readyColor(next)).not.toBe(readyColor(r));
  }
  for (const r of READY_ROUTINES.filter((x) => ['ten', 'none', 'hiit'].includes(x.category))) expect(needsNothing(r)).toBe(true);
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
      expect(n).toBeLessThanOrEqual(ex.timed === 'cardio' ? 8 : 3);
    }
    if (ex.small && !ex.timed) expect(reps).toBeGreaterThanOrEqual(10);
    if (ex.small) small = true;
    else if (ex.bodyPart !== 'core' && !ex.timed) expect({ id: ex.id, afterSmall: small }).toEqual({ id: ex.id, afterSmall: false });
    if (!ex.timed && !ex.steps && ex.load !== 'bodyweight' && reps <= 8) expect(r.restSeconds).toBeGreaterThanOrEqual(120);
    // Longer cardio is steady, not an interval.
    if (ex.timed === 'cardio' && reps <= 60) expect(r.restSeconds).toBeGreaterThanOrEqual(reps);
  }
  // The goal has to match what the sets do.
  const first = list[0];
  const cardio = list.some((i) => i.ex.timed === 'cardio');
  if (r.goal === 'strength') {
    expect(first.reps).toBeLessThanOrEqual(8);
    expect(r.restSeconds).toBeGreaterThanOrEqual(120);
  }
  if (r.goal === 'muscle') expect(r.restSeconds).toBeGreaterThanOrEqual(45);
  if (r.goal === 'endurance') expect({ cardio, long: r.restSeconds <= 60 }).toEqual({ cardio: false, long: true });
  if (r.goal === 'hiit') expect(cardio || r.restSeconds <= 45).toBe(true);
  // Skaters land about every 1.2 seconds.
  const landings = list.reduce((n, i) => n + (['burpee', 'squat-jump', 'box-jump'].includes(i.exerciseId) ? i.sets * i.reps : i.exerciseId === 'skater' ? (i.sets * i.reps) / 1.2 : 0), 0);
  expect(landings).toBeLessThanOrEqual(LANDINGS[r.level]);
  expect(tipsFor(r).some((t) => t.includes('jumps'))).toBe(landings > 0 || list.some((i) => ['jump-rope', 'jumping-jack', 'high-knees'].includes(i.exerciseId)));
});

// Explore promises "every big muscle in one session" and "the whole body" for these.
test.each(READY_ROUTINES.filter((r) => r.category === 'full' || r.category === 'home').map((r) => [r.title, r] as const))('%s trains every big muscle', (_, r) => {
  const sets = setsByPart(r.items);
  expect(BIG.filter((p) => !sets[p])).toEqual([]);
});

// "Longer sessions with higher reps, for every muscle."
test.each(READY_ROUTINES.filter((r) => r.category === 'define').map((r) => [r.title, r] as const))('%s is long, has higher reps and trains every muscle', (_, r) => {
  const lifts = r.items.filter((i) => getExercise(i.exerciseId)!.timed !== 'cardio');
  const direct = new Set(lifts.map((i) => getExercise(i.exerciseId)!.bodyPart));
  expect(lifts.length).toBeGreaterThanOrEqual(8);
  expect(BODY_PARTS.filter((p) => p !== 'calves' && !direct.has(p))).toEqual([]);
  expect(Math.min(...lifts.map((i) => i.reps))).toBeGreaterThanOrEqual(10);
  expect(tipsFor(r).some((t) => t.includes('less body fat'))).toBe(true);
});

/** How hard a session is: its sets, with harder moves worth half as much again, and 5 minutes of steady cardio worth one set. */
const work = (r: (typeof READY_ROUTINES)[number]) =>
  r.items.reduce((n, i) => {
    const ex = getExercise(i.exerciseId)!;
    return n + (ex.timed === 'cardio' && i.reps > 60 ? (i.sets * i.reps) / 300 : i.sets * (ex.level === 'Beginner' ? 1 : 1.5));
  }, 0);

// Strength gets harder with weight, so it is only compared with itself. "Heart rate up" is checked by time, below.
test.each(CATEGORIES.filter((c) => c.id !== 'cardio').map((c) => [c.title, c.id] as const))('%s gets steadily harder', (_, id) => {
  const all = READY_ROUTINES.filter((r) => r.category === id);
  for (const list of [all.filter((r) => r.goal !== 'strength'), all.filter((r) => r.goal === 'strength')]) {
    const scores = list.map(work);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
  }
  const top = (l: string) => Math.max(...all.filter((r) => r.level === l).map(work));
  expect(top('Intermediate')).toBeGreaterThan(top('Beginner'));
  expect(top('Advanced')).toBeGreaterThan(top('Intermediate'));
});

test('cardio sessions get longer with each level', () => {
  const seconds = (id: string) => READY_ROUTINES.find((r) => r.id === id)!.items.reduce((n, i) => n + i.sets * i.reps, 0);
  expect(seconds('cardio-machines')).toBeGreaterThan(seconds('cardio-easy'));
  expect(seconds('cardio-row')).toBeGreaterThan(seconds('cardio-bike'));
  expect(seconds('cardio-long')).toBeGreaterThan(seconds('cardio-row'));
});

test('levels go in order and no two cards share a name', () => {
  for (const c of CATEGORIES) {
    const levels = READY_ROUTINES.filter((r) => r.category === c.id).map((r) => LEVELS.indexOf(r.level));
    expect(levels).toEqual([...levels].sort());
  }
  expect(new Set(READY_ROUTINES.map((r) => r.title)).size).toBe(READY_ROUTINES.length);
});

test('home workouts only need things people keep at home', () => {
  const kit = new Set(READY_ROUTINES.filter((r) => r.category === 'home').flatMap((r) => r.items.flatMap((i) => getExercise(i.exerciseId)!.needs.map((group) => (group.includes('chair') ? 'chair' : group[0])))));
  expect([...kit].sort()).toEqual(['bands', 'chair', 'dumbbells', 'kettlebells']);
});

test('weight loss routines mix lifting and cardio, and are honest about food', () => {
  const lose = READY_ROUTINES.filter((r) => r.category === 'lose');
  for (const r of lose) expect(r.items.some((i) => getExercise(i.exerciseId)!.timed === 'cardio')).toBe(true);
  for (const l of LEVELS) expect(lose.some((r) => r.level === l && r.items.some((i) => getExercise(i.exerciseId)!.timed !== 'cardio'))).toBe(true);
  for (const r of lose) expect(tipsFor(r).some((t) => t.includes('Eating a little less'))).toBe(true);
});

test('every goal has routines for every level, with and without equipment where that can work', () => {
  for (const goal of ['strength', 'muscle', 'endurance', 'hiit'])
    for (const level of LEVELS) {
      const some = READY_ROUTINES.filter((r) => r.goal === goal && r.level === level);
      expect(some.length).toBeGreaterThanOrEqual(2);
      // Getting strong needs something heavy, so only Intermediate has a bodyweight one.
      if (goal !== 'strength') expect(some.some(needsNothing)).toBe(true);
    }
});

test('a copy keeps its colour until another is picked', () => {
  const s = useStore.getState;
  const ready = READY_ROUTINES.find((r) => r.level === 'Advanced')!;
  const id = s().createRoutine(copyOf(ready));
  const mine = () => s().routines.find((r) => r.id === id)!;
  expect(colorOf(mine())).toBe(readyColor(ready));
  s().updateRoutine(id, { color: 0 });
  expect(colorOf(mine())).toBe(0);
  // It is a copy, so a new name or new exercises on Explore never change it.
  s().updateRoutine(id, { title: 'An older name' });
  expect(mine()).toMatchObject({ title: 'An older name', readyId: ready.id });
  // A colour from a newer version of the app, and routines that never had one.
  expect(CARD_COLORS[colorOf({ id: 'abc', color: 99 })]).toBeDefined();
  expect(colorOf({ id: 'abc' })).toBe(colorOf({ id: 'abc' }));
});
