import { BODY_PARTS, getExercise } from '@/data/exercises';
import { CATEGORIES as ALL_CATEGORIES, LEVELS, READY_ROUTINES as ALL_ROUTINES } from '@/data/routines';
import { ON_EXPLORE } from '@/lib/explore';
import { aimOf, BACK_CARE, copyOf, isSteady, kitFor, needsNothing, tipsFor } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { runAt } from '@/lib/superset';
import type { PlanItem } from '@/lib/types';
import { BIG, estimateMinutes, setsByPart } from '@/lib/training';

// Warm-ups, stretches and mobility aren't training for a goal, so they have rules of their own at the end.
const CATEGORIES = ALL_CATEGORIES.filter((c) => c.id !== 'warm' && c.id !== 'mobility');
const READY_ROUTINES = ALL_ROUTINES.flatMap((r) => (r.level ? [{ ...r, level: r.level }] : []));
const WEEKLY = { Beginner: 12, Intermediate: 18, Advanced: 22 };
/** Ten or more exercises, or a finisher: these go past the usual limits on purpose. See "Long sessions" in docs/training-evidence.md. */
const LONG = ['full-light', 'full-machines', 'full-twelves', 'full-complete', 'full-legs-lead', 'full-builder', 'full-works', 'build-first', 'build-twelve', 'build-glutes', 'build-fours', 'def-start', 'def-floor', 'def-rope', 'def-hard', 'lose-light', 'lose-skip', 'lose-finish', 'back-pullups'];
const LONG_WEEKLY = { Beginner: 18, Intermediate: 24, Advanced: 30 };
const LONG_MINUTES = { Beginner: 75, Intermediate: 85, Advanced: 90 };
const LANDINGS = { Beginner: 0, Intermediate: 100, Advanced: 120 };

test('every category has two or more routines at each level, except the sports', () => {
  expect(new Set(READY_ROUTINES.map((r) => r.id)).size).toBe(READY_ROUTINES.length);
  for (const c of CATEGORIES)
    for (const l of LEVELS) expect(ON_EXPLORE.filter((r) => r.category === c.id && r.level === l).length).toBeGreaterThanOrEqual(c.id === 'ski' ? (l === 'Advanced' ? 0 : 1) : c.id === 'cycle' ? 1 : 2);
  for (const r of READY_ROUTINES.filter((x) => ['ten', 'none', 'hiit'].includes(x.category))) expect(needsNothing(r)).toBe(true);
  for (const r of READY_ROUTINES.filter((x) => x.category === 'ten')) expect(estimateMinutes(r.items, r.restSeconds)).toBeLessThanOrEqual(10);
});

/** A small move beside a big one in a superset rides along, so it doesn’t count as coming first. */
const alone = (items: PlanItem[], i: number) => runAt(items, i).every((n) => getExercise(items[n].exerciseId)!.small || getExercise(items[n].exerciseId)!.bodyPart === 'core');

// The rules under "Ready-made routines" in docs/training-evidence.md.
test.each(READY_ROUTINES.map((r) => [r.title, r] as const))('%s follows the training rules', (_, r) => {
  const list = r.items.map((i) => ({ ...i, ex: getExercise(i.exerciseId)! }));
  expect(list.every((i) => i.ex)).toBe(true);
  expect([2, 3]).toContain(r.timesPerWeek);

  const lifting = list.filter((i) => i.ex.timed !== 'cardio');
  const sets = setsByPart(lifting);
  sets.core = lifting.filter((i) => i.ex.bodyPart === 'core').reduce((n, i) => n + i.sets, 0);
  const long = LONG.includes(r.id);
  // Shoulders help in every press and row, and core recovers quickly, so both get more room in the long ones.
  const most = (p: string) => (long ? LONG_WEEKLY[r.level] + (['shoulders', 'core'].includes(p) ? 12 : 0) : WEEKLY[r.level]);
  for (const p of BODY_PARTS) expect({ p, ok: sets[p] * r.timesPerWeek <= most(p) }).toEqual({ p, ok: true });
  if (long) expect(estimateMinutes(r.items, r.restSeconds)).toBeLessThanOrEqual(LONG_MINUTES[r.level]);
  // No exercise twice, so logging and history stay clear.
  expect(new Set(r.items.map((i) => i.exerciseId)).size).toBe(r.items.length);

  let small = false;
  for (const [index, { ex, reps, sets: n }] of list.entries()) {
    if (r.level === 'Beginner') {
      expect(ex.level).toBe('Beginner');
      expect(n).toBeLessThanOrEqual(ex.timed === 'cardio' ? 10 : 3);
    }
    if (ex.small && !ex.timed) expect(reps).toBeGreaterThanOrEqual(10);
    if (ex.small) small ||= alone(r.items, index);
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
  // Floor and Rope ends with a skipping rope.
  if (r.goal === 'endurance') expect({ cardio: cardio && r.id !== 'def-floor', long: r.restSeconds <= 60 }).toEqual({ cardio: false, long: true });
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

// Helping muscles count for half, so the check above can pass with no real pull or hip exercise.
test.each(READY_ROUTINES.filter((r) => ['full', 'home', 'define', 'lose'].includes(r.category) && !isSteady({ ...r, items: r.items.slice(0, 1) })).map((r) => [r.title, r] as const))('%s has a row or pulldown, and an exercise for glutes or hamstrings', (_, r) => {
  const lifts = r.items.map((i) => getExercise(i.exerciseId)!);
  expect(lifts.some((e) => e.bodyPart === 'glutes')).toBe(true);
  // Nothing but the floor leaves only a light raise for the back, and a skipping rope doesn’t help.
  if (!needsNothing(r) && r.id !== 'def-floor') expect(lifts.some((e) => e.bodyPart === 'back' && !e.small)).toBe(true);
});

test('heavy lifts come with lighter sets first, and nothing else does', () => {
  const lighter = (id: string) => tipsFor(READY_ROUTINES.find((r) => r.id === id)!).some((t) => t.includes('two lighter sets'));
  expect(['full-bar', 'full-big4', 'legs-heavy', 'upper-heavy'].map(lighter)).toEqual([true, true, true, true]);
  expect(['none-strong', 'home-start', 'hiit-twenty', 'cardio-easy'].map(lighter)).toEqual([false, false, false, false]);
});

test('cardio at one pace is called cardio, not HIIT', () => {
  expect(READY_ROUTINES.filter(isSteady).map((r) => r.id).sort()).toEqual(['cardio-easy', 'cardio-machines', 'cardio-steady', 'cardio-three', 'lose-bike']);
  const aim = (id: string) => aimOf(READY_ROUTINES.find((r) => r.id === id)!);
  expect(['cardio-easy', 'cardio-long', 'cardio-row', 'legs-heavy'].map(aim)).toEqual(['cardio', 'HIIT', 'HIIT', 'strength']);
});

test('one kettlebell and a chair are enough for Kettlebell Builder', () => {
  expect(kitFor(READY_ROUTINES.find((r) => r.id === 'home-kettle')!.items).map((k) => k.toLowerCase()).join()).not.toContain('dumbbell');
  expect(kitFor(READY_ROUTINES.find((r) => r.id === 'home-single')!.items).map((k) => k.toLowerCase()).join()).not.toContain('kettlebell');
});

test('long sets on each side take longer than the usual 40 seconds', () => {
  expect(estimateMinutes([{ exerciseId: 'bodyweight-lunge', sets: 4, reps: 20 }], 60)).toBeGreaterThan(estimateMinutes([{ exerciseId: 'bodyweight-lunge', sets: 4, reps: 5 }], 60));
});

// "Longer sessions with higher reps, for every muscle."
test.each(READY_ROUTINES.filter((r) => r.category === 'define' && r.id !== 'def-floor').map((r) => [r.title, r] as const))('%s is long, has higher reps and trains every muscle', (_, r) => {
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
  // Within a level. A long session for one level can be more work than a short one for the next.
  for (const l of LEVELS) for (const list of [all.filter((r) => r.level === l && r.goal !== 'strength'), all.filter((r) => r.level === l && r.goal === 'strength')]) {
    const scores = list.map(work);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
  }
  if (id === 'ski' || id === 'cycle') return;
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

test('a copy keeps its name and its link to Explore', () => {
  const s = useStore.getState;
  const ready = READY_ROUTINES.find((r) => r.level === 'Advanced')!;
  const id = s().createRoutine(copyOf(ready));
  // It is a copy, so a new name or new exercises on Explore never change it.
  s().updateRoutine(id, { title: 'An older name' });
  expect(s().routines.find((r) => r.id === id)).toMatchObject({ title: 'An older name', readyId: ready.id });
});

describe('warm-ups, stretches and mobility', () => {
  const list = ALL_ROUTINES.filter((r) => r.category === 'warm' || r.category === 'mobility');
  const exercises = (id: string) => list.find((r) => r.id === id)!.items.map((i) => getExercise(i.exerciseId)!);

  test('has seven routines, all gentle, for all levels and without a goal', () => {
    expect(list.map((r) => r.id)).toEqual(['mobility-warm-up', 'mobility-back', 'mobility-stretch', 'mobility-hips', 'mobility-shoulders', 'mobility-upper-back', 'mobility-ankles']);
    expect(ALL_ROUTINES.filter((r) => !r.goal)).toEqual(list);
    expect(ALL_ROUTINES.filter((r) => !r.level)).toEqual(list);
    expect(ON_EXPLORE.filter((r) => r.category === 'warm').map((r) => r.id)).toEqual(['mobility-warm-up', 'mobility-stretch']);
    expect(ON_EXPLORE.filter((r) => r.category === 'mobility')).toEqual(list.filter((r) => r.category === 'mobility'));
    expect(new Set(ALL_ROUTINES.map((r) => r.id)).size).toBe(ALL_ROUTINES.length);
    for (const r of list) {
      expect(new Set(r.items.map((i) => i.exerciseId)).size).toBe(r.items.length);
      for (const e of exercises(r.id)) expect(e).toMatchObject({ level: 'Beginner', needs: [] });
      // Full Body Stretch holds everything for 30 seconds, child's pose too.
      for (const i of r.items) expect(i.reps).toBe(r.id === 'mobility-stretch' ? 30 : (getExercise(i.exerciseId)!.target ?? 10));
      expect(tipsFor(r)).toEqual(expect.arrayContaining([r.care!.feel, r.care!.ask]));
    }
  });

  test('moves before it holds', () => {
    for (const id of ['mobility-stretch', 'mobility-hips', 'mobility-shoulders', 'mobility-ankles']) {
      const kinds = exercises(id).map((e) => e.stretch);
      expect(kinds.every(Boolean)).toBe(true);
      expect(kinds).toEqual([...kinds].sort((a, b) => (a === b ? 0 : a === 'before' ? -1 : 1)));
    }
  });

  test('the warm-up has no holds and says to do it before training', () => {
    expect(exercises('mobility-warm-up').every((e) => e.stretch !== 'after' && e.timed !== 'hold')).toBe(true);
    expect(tipsFor(list.find((r) => r.id === 'mobility-warm-up')!)[0]).toContain('just before you train');
  });

  test('stretches everything for a minute in all', () => {
    for (const i of list.find((r) => r.id === 'mobility-stretch')!.items) expect(i.sets * i.reps).toBe(60);
  });

  test('back care uses back care moves, then a rest in child’s pose', () => {
    const all = exercises('mobility-back');
    expect(all.pop()!.id).toBe('childs-pose');
    expect(all.every((e) => e.backCare)).toBe(true);
    expect(BACK_CARE).toBe('mobility-back');
  });
});
