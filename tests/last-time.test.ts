import { getExercise } from '@/data/exercises';
import { ratingOf } from '@/lib/effort';
import { setsLabel } from '@/lib/format';
import { useStore } from '@/lib/store';
import { opening, startWorkout, suggest } from '@/lib/training';
import type { Profile, SetEntry, Workout } from '@/lib/types';

const squat = getExercise('goblet-squat')!;
const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 1 };
let n = 0;
const set = (kg: number, reps: number, done = true): SetEntry => ({ id: `${n++}`, kg, reps, rpe: null, done });
const log = (day: number, id: string, sets: SetEntry[], extra: Partial<Workout> = {}): Workout => {
  const at = Date.UTC(2026, 11, day);
  return { id: `w${n++}`, title: 'X', place: 'gym', startedAt: at - 1800e3, finishedAt: at, updatedAt: at, exercises: [{ exerciseId: id, targetReps: 10, sets }], ...extra };
};
const numbers = (sets: SetEntry[]) => sets.map((s) => [s.kg, s.reps]);
const item = { sets: 3, reps: 10 };

describe('opening on last time’s numbers', () => {
  const last = log(22, 'goblet-squat', [set(10, 10), set(10, 10), set(12, 9)]);
  it('uses each set you did, and marks them as last time’s', () => {
    const e = opening(squat, item, [last, log(20, 'goblet-squat', [set(30, 5)])], profile);
    expect(numbers(e.sets)).toEqual([[10, 10], [10, 10], [12, 9]]);
    expect(e.sets.every((s) => s.old?.kg && s.old.reps && !s.done && s.rpe === null)).toBe(true);
    expect(e.targetReps).toBe(suggest(squat, 10, [last], profile).reps);
  });
  it('leaves out sets you missed, and repeats the last one to fill up', () => {
    expect(numbers(opening(squat, item, [log(22, 'goblet-squat', [set(10, 10), set(10, 8), set(10, 10, false)])], profile).sets)).toEqual([[10, 10], [10, 8], [10, 8]]);
  });
  it('keeps a set you added in the same routine, but not in another one', () => {
    const four = log(22, 'goblet-squat', [10, 10, 9, 8].map((r) => set(10, r)), { routineId: 'a' });
    const from = (routineId?: string) => startWorkout({ title: 'X', items: [{ exerciseId: 'goblet-squat', ...item }], routineId }, profile, [four]).exercises[0].sets.length;
    expect([from('a'), from('b'), from()]).toEqual([4, 3, 3]);
  });
  it('doesn’t open on weights you don’t have here', () => {
    const rack = { ...profile, dumbbells: { gym: [6, 8] } };
    const e = opening(squat, item, [last], rack);
    expect(e.sets.every((s) => !s.old && [6, 8].includes(s.kg))).toBe(true);
    const bare = { ...profile, place: 'home' as const, equipment: { home: [] } };
    expect(opening(squat, item, [last], bare).sets.every((s) => s.kg === 0)).toBe(true);
    // A session without weights isn't what you lift at the gym either.
    expect(numbers(opening(squat, item, [log(24, 'goblet-squat', [set(0, 15)], { place: 'home' }), last], profile).sets)[0]).toEqual([10, 10]);
  });
});

describe('changing them in a live workout', () => {
  const s = () => useStore.getState();
  const sets = () => s().active!.exercises[0].sets;
  beforeEach(() => {
    useStore.setState({ profile, active: null, workouts: [log(22, 'goblet-squat', [set(10, 10), set(10, 10), set(10, 9)])] });
    s().start({ title: 'Legs', items: [{ exerciseId: 'goblet-squat', ...item }] });
  });
  it('stops marking a number once it’s changed, also on the sets a weight carries on to', () => {
    s().editSet(null, 0, 1, { kg: 12 });
    expect(sets().map((x) => [x.kg, !!x.old?.kg, !!x.old?.reps])).toEqual([[10, true, true], [12, false, true], [12, false, true]]);
    s().editSet(null, 0, 0, { reps: 10 });
    expect(sets()[0].old).toEqual({ kg: true, reps: false });
  });
  it('copies the last set when one is added, and saves everything for next time', () => {
    s().editSet(null, 0, 2, { kg: 12, reps: 8 });
    s().addSet(null, 0);
    expect(sets()[3]).toMatchObject({ kg: 12, reps: 8, done: false });
    expect(sets()[3].old).toBeUndefined();
    [0, 1, 2, 3].forEach((i) => s().editSet(null, 0, i, { done: true }));
    const saved = s().finish()!;
    expect(saved.exercises[0].sets.some((x) => 'old' in x)).toBe(false);
    s().addExercise('goblet-squat');
    s().start({ title: 'Legs', items: [{ exerciseId: 'goblet-squat', sets: 4, reps: 10 }] });
    expect(numbers(sets())).toEqual([[10, 10], [10, 10], [12, 8], [12, 8]]);
  });
});

describe('words', () => {
  it('lists the numbers of a row', () => {
    expect(setsLabel(squat, [set(10, 10), set(10, 10)], 'kg')).toBe('2 × 10 reps · 10 kg');
    expect(setsLabel(squat, [set(10, 10), set(12, 9)], 'kg')).toBe('10, 9 reps · 10 to 12 kg');
    expect(setsLabel(getExercise('wall-sit')!, [set(0, 25), set(0, 20)], 'kg')).toBe('25 s, 20 s');
  });
  it('names a rating, old ones included', () => {
    expect([7, 8, 9, 10].map((r) => ratingOf(squat, r)!.short)).toEqual(['3+ left', '2 left', '1 left', '0 left']);
    expect(ratingOf(getExercise('plank')!, 9)!.short).toBe('Hard');
    expect(ratingOf(squat, null)).toBeNull();
  });
});
