import { getExercise } from '@/data/exercises';
import { FILLERS, LIFTS, MOBILITY, SPLITS } from '@/data/goal-weeks';
import { AIMS } from '@/lib/ask';
import { isMyWeek, simplest, weekFor, type GoalWeek } from '@/lib/goal-match';
import { MOVEMENTS } from '@/lib/movements';
import { readyCopy } from '@/lib/routine';
import { suits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { BIG, setsByPart } from '@/lib/training';
import type { Experience, Profile } from '@/lib/types';

const KINDS = AIMS.map((a) => a.kind).filter((k) => k !== 'own');
const base: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 4, place: 'gym', theme: 'green', unit: 'kg', experience: 'some', updatedAt: 0 };
const PLACES: Record<string, Partial<Profile>> = { gym: {}, home: { place: 'home' }, nothing: { place: 'home', equipment: { home: [] } } };
const everyone = Object.entries(PLACES).flatMap(([where, place]) => (['new', 'some', 'experienced'] as Experience[]).flatMap((experience) => ([2, 3, 4, 5] as const).map((daysPerWeek) => ({ where, p: { ...base, ...place, experience, daysPerWeek } }))));
const items = (w: GoalWeek) => w.days.flatMap((d) => d.copy.items);
const lifting = (w: GoalWeek) => w.days.filter((d) => d.slot === 'lift');

test('every routine a week can use is on Explore', () => {
  const refs = [...Object.values(LIFTS).flatMap((c) => Object.values(c).flat(2)), ...Object.values(SPLITS).flatMap((c) => Object.values(c!).flat(2)), ...Object.values(FILLERS).flatMap((c) => Object.values(c).flat()), ...MOBILITY];
  expect(refs.filter((id) => !readyCopy(id))).toEqual([]);
});

test.each(KINDS)('%s has a week for every level, number of days and place', (kind) => {
  for (const { where, p } of everyone) {
    const w = weekFor(kind, p)!;
    const who = { where, experience: p.experience, days: p.daysPerWeek };
    expect({ ...who, count: w?.days.length }).toEqual({ ...who, count: p.daysPerWeek });
    expect(items(w).every((i) => suits(getExercise(i.exerciseId)!, p))).toBe(true);
    for (const d of w.days) expect({ ...who, id: d.copy.readyId, ok: d.minutes <= 65 }).toEqual({ ...who, id: d.copy.readyId, ok: true });
    const one = simplest(kind, p, w);
    if (one) expect(w.days.map((d) => d.copy.readyId)).not.toContain(one.id);
  }
});

test('losing weight means at least two different lifting days, and cardio every time', () => {
  for (const kind of ['fat', 'weight'] as const) for (const { p } of everyone) {
    const w = weekFor(kind, p)!;
    expect(new Set(lifting(w).map((d) => d.copy.readyId)).size).toBe(2);
    expect(w.days.filter((d) => d.slot === 'cardio').length).toBe(p.daysPerWeek === 2 ? 0 : p.daysPerWeek === 3 ? 1 : 2);
    for (const d of w.days) expect(d.copy.items.some((i) => getExercise(i.exerciseId)!.timed === 'cardio')).toBe(true);
  }
});

test('every goal that needs strength trains each big muscle on two days, and none of them too much', () => {
  for (const kind of ['fat', 'weight', 'muscle', 'strength', 'balance'] as const) for (const { where, p } of everyone) {
    const days = lifting(weekFor(kind, p)!).map((d) => setsByPart(d.copy.items.filter((i) => getExercise(i.exerciseId)!.timed !== 'cardio')));
    for (const part of BIG) {
      const who = { kind, where, experience: p.experience, days: p.daysPerWeek, part };
      expect({ ...who, twice: days.filter((d) => d[part] > 0).length >= 2 }).toEqual({ ...who, twice: true });
      expect({ ...who, ok: days.reduce((n, d) => n + d[part], 0) <= 30 }).toEqual({ ...who, ok: true });
    }
  }
});

test('getting fitter has one hard day and easier cardio', () => {
  for (const { p } of everyone) {
    const slots = weekFor('fitness', p)!.days.map((d) => d.slot);
    expect(slots.filter((s) => s === 'hard')).toHaveLength(1);
    expect(slots).toContain('cardio');
  }
});

test('leaving out a kind of movement still gives something to do', () => {
  const nothing: string[] = [];
  for (const { value } of MOVEMENTS) for (const kind of KINDS) for (const { p } of everyone.filter((x) => x.where === 'gym')) {
    const mine: Profile = { ...p, leaveOut: [value] };
    const w = weekFor(kind, mine);
    if (w) expect(items(w).every((i) => suits(getExercise(i.exerciseId)!, mine))).toBe(true);
    if (!w && !simplest(kind, mine, w)) nothing.push(`${value} ${kind} ${p.experience} ${p.daysPerWeek}`);
  }
  expect(nothing).toEqual([]);
});

test('using a week saves each routine once and puts them on the chosen days', () => {
  const s = useStore.getState;
  s().completeOnboarding({ ...base, daysPerWeek: 5 } as Parameters<ReturnType<typeof s>['completeOnboarding']>[0]);
  const w = weekFor('weight', { ...base, daysPerWeek: 5 })!;
  const copies = w.days.map((d) => d.copy);
  const before = s().routines.length;
  s().addGoalWeek(copies, [0, 1, 2, 4, 5]);
  expect(s().routines.length).toBe(before + 3);
  const ids = s().profile!.week!.days;
  expect(ids.map((id) => s().routines.find((r) => r.id === id)?.readyId)).toEqual([copies[0].readyId, copies[1].readyId, copies[2].readyId, undefined, copies[3].readyId, copies[4].readyId, undefined]);
  expect(isMyWeek(w, s().profile!, s().routines)).toBe(true);
  // Doing it again uses the same ones.
  s().addGoalWeek(copies, null);
  expect(s().routines.length).toBe(before + 3);
});
