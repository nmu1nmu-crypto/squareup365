import { everythingJson, workoutsCsv } from '@/lib/export';
import type { SetEntry, Workout } from '@/lib/types';

const at = new Date('2026-12-23T10:00:00').getTime();
const set = (change: Partial<SetEntry> = {}): SetEntry => ({ id: 's', kg: 20, reps: 10, rpe: null, done: true, ...change });
const workout = (change: Partial<Workout> = {}): Workout => ({ id: 'w', title: 'Push day', place: 'gym', startedAt: at, finishedAt: at + 1, updatedAt: at, exercises: [{ exerciseId: 'incline-press', targetReps: 10, sets: [set(), set({ done: false })] }], ...change });
const rows = (csv: string) => csv.replace('\uFEFF', '').trimEnd().split('\r\n');

test('the spreadsheet has one row for each finished set', () => {
  const csv = rows(workoutsCsv([workout({ effort: 7 }), workout({ deletedAt: at }), workout({ finishedAt: null })], 'kg'));
  expect(csv).toHaveLength(2);
  expect(csv[0]).toContain('Weight (kg)');
  expect(csv[1]).toMatch(/^2026-12-23,Push day,.+,1,20,each dumbbell,10,,7$/);
});

test('weights use the chosen unit, and timed sets are in seconds', () => {
  expect(rows(workoutsCsv([workout()], 'lb'))[1]).toContain(',44,');
  const plank = workout({ exercises: [{ exerciseId: 'plank', targetReps: 30, sets: [set({ kg: 0, reps: 30 })] }] });
  expect(rows(workoutsCsv([plank], 'kg'))[1]).toMatch(/,1,,,,30,$/);
});

test('names can’t break a row or run as a formula', () => {
  const [, row] = rows(workoutsCsv([workout({ title: '=HYPERLINK("x"),y' })], 'kg'));
  expect(row).toContain(`"'=HYPERLINK(""x""),y"`);
});

test('the full copy leaves out Apple Health readings and deleted things', () => {
  const measure = { updatedAt: at, at, kg: 80 };
  const routine = { title: 'A', items: [], restSeconds: 90, updatedAt: at };
  const out = JSON.parse(everythingJson({
    profile: null, workouts: [workout()], customExercises: [],
    routines: [{ ...routine, id: 'keep' }, { ...routine, id: 'gone', deletedAt: at }],
    measures: [{ ...measure, id: 'mine' }, { ...measure, id: 'health', fromHealth: true }],
  }));
  expect(out.measures.map((m: { id: string }) => m.id)).toEqual(['mine']);
  expect(out.routines.map((r: { id: string }) => r.id)).toEqual(['keep']);
  expect(out.workouts[0].exercises[0].name).not.toBe('Exercise');
});
