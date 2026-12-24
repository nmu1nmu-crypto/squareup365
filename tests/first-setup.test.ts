import { EQUIPMENT_GROUPS } from '@/data/equipment';
import { EQUIPMENT_PICTURE } from '@/data/equipment-pictures';
import { EXERCISES, getExercise } from '@/data/exercises';
import { bestAddition, fits, noEquipment, PRESETS, SPREAD, SUGGESTED, weekdaysOf } from '@/lib/setup';
import { buildPlan, nextRoutine } from '@/lib/training';
import type { Experience, Goal, Routine, Workout } from '@/lib/types';

const minutes = (items: { sets: number }[], rest = 90) => items.reduce((t, i) => t + i.sets * (40 + rest) + 60, 0) / 60;
const routine = (id: string, updatedAt: number, extra: Partial<Routine> = {}): Routine => ({ id, title: id, items: [{ exerciseId: 'crunch', sets: 3, reps: 10 }], restSeconds: 90, updatedAt, ...extra });
const did = (routineId: string, finishedAt: number): Workout => ({ id: `w${finishedAt}`, title: '', place: 'gym', startedAt: 1, finishedAt, updatedAt: 1, routineId, exercises: [] });

test('every piece of equipment has a picture, and every exercise asks for equipment that is listed', () => {
  const ids = EQUIPMENT_GROUPS.flatMap((g) => g.items.map((i) => i.id));
  expect(new Set(ids).size).toBe(ids.length);
  expect(Object.keys(EQUIPMENT_PICTURE).sort()).toEqual([...ids].sort());
  for (const e of EXERCISES) for (const k of e.needs.flat()) expect(ids).toContain(k);
});

test('the "No equipment" filter leaves out anything that needs a thing, even a towel, a step or something to hold', () => {
  const shown = EXERCISES.filter(noEquipment);
  // Read the exercise before adding its label here: a new one may need something the equipment list doesn't have.
  expect([...new Set(shown.map((e) => e.equipment))].sort()).toEqual(['A wall', 'Doorway', 'Mat', 'No equipment', 'Something steady to hold', 'Wall']);
  expect(shown.filter((e) => e.equipment === 'Something steady to hold').map((e) => e.id)).toEqual(['quad-stretch']);
  expect(EXERCISES.filter((e) => !e.needs.length && !noEquipment(e)).map((e) => e.id).sort()).toEqual(['calf-raise', 'leg-swings', 'towel-curl']);
  for (const id of ['jumping-jack', 'high-knees', 'butt-kicks', 'plank-shoulder-tap', 'bodyweight-lunge', 'bodyweight-russian-twist', 'burpee', 'squat-jump', 'skater', 'floor-dip', 'close-grip-push-up', 'plank-to-push-up', 'sumo-squat', 'donkey-kick', 'glute-bridge-march', 'hollow-hold']) expect(noEquipment(getExercise(id)!)).toBe(true);
  for (const id of ['bench-dip', 'pull-up', 'box-jump', 'band-row', 'jump-rope', 'foam-roll-quads']) expect(noEquipment(getExercise(id)!)).toBe(false);
});

test('a suggested week fits the time and the equipment, whatever people answer', () => {
  for (const experience of ['new', 'some', 'experienced'] as Experience[])
    for (const goal of ['strength', 'muscle', 'endurance', 'hiit'] as Goal[])
      for (const daysPerWeek of [2, 3, 4, 5] as const)
        for (const limit of [20, 30, 45, 60])
          for (const { place, kit } of PRESETS) {
            const p = { experience, goal, daysPerWeek, place, minutes: limit, equipment: { [place]: kit } };
            const { sessions } = buildPlan(p);
            expect(sessions).toHaveLength(daysPerWeek);
            for (const { items, restSeconds } of sessions) {
              expect(items.length).toBeGreaterThanOrEqual(2);
              expect(new Set(items.map((i) => i.exerciseId)).size).toBe(items.length);
              expect(minutes(items, restSeconds)).toBeLessThanOrEqual(limit);
              for (const i of items) {
                expect(fits(getExercise(i.exerciseId)!, p)).toBe(true);
                expect(i.sets).toBeGreaterThanOrEqual(2);
              }
            }
          }
});

test('suggested days line up with the week, and stop applying when the number of days changes', () => {
  for (const s of Object.values(SUGGESTED)) expect(SPREAD[s.days]).toHaveLength(s.days);
  expect(weekdaysOf({ daysPerWeek: 2, weekdays: [1, 4] })).toEqual([1, 4]);
  expect(weekdaysOf({ daysPerWeek: 3, weekdays: [1, 4] })).toBeNull();
  expect(weekdaysOf({ daysPerWeek: 3 })).toBeNull();
});

test('the piece it suggests really adds those exercises', () => {
  const s = { place: 'home' as const, equipment: { home: [] } };
  const best = bestAddition(s)!;
  expect(best.adds.length).toBeGreaterThan(0);
  for (const e of best.adds) {
    expect(fits(e, s)).toBe(false);
    expect(fits(e, { place: 'home', equipment: { home: [best.kit] } })).toBe(true);
  }
});

test('people who make their own workouts get the one they have left longest', () => {
  const a = routine('a', 1), b = routine('b', 2);
  expect(nextRoutine([], [])).toBeNull();
  expect(nextRoutine([b, a], [])?.id).toBe('a');
  expect(nextRoutine([b, a], [did('a', 10)])?.id).toBe('b');
  expect(nextRoutine([b, a], [did('a', 10), did('b', 20)])?.id).toBe('a');
  expect(nextRoutine([routine('c', 0, { items: [] }), routine('d', 0, { deletedAt: 5 }), b], [])?.id).toBe('b');
});
