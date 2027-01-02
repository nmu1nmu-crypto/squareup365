import { getExercise } from '@/data/exercises';
import { FILLERS, LIFTS, MOBILITY, SPLITS } from '@/data/goal-weeks';
import { AIMS, CHOICES, choiceOf, keepGoal } from '@/lib/ask';
import { isMyWeek, simplest, weekFor, type GoalWeek } from '@/lib/goal-match';
import { MOVEMENTS } from '@/lib/movements';
import { readyCopy } from '@/lib/routine';
import { suits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { runsOf } from '@/lib/superset';
import { BIG, estimateMinutes, setsByPart } from '@/lib/training';
import { applyPlan, mergeWeekly, untouched } from '@/lib/week';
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

describe('with little time', () => {
  const MINUTES = [30, 45, 60, 90] as const;

  test.each(KINDS)('%s workouts are cut to fit', (kind) => {
    for (const minutes of MINUTES) for (const { where, p } of everyone) {
      const full = weekFor(kind, p)!;
      weekFor(kind, { ...p, minutes })!.days.forEach((d, i) => {
        const who = { kind, where, minutes, experience: p.experience, days: p.daysPerWeek, id: d.copy.readyId };
        expect({ ...who, ok: d.minutes <= minutes }).toEqual({ ...who, ok: true });
        expect(d.copy.readyId).toBe(full.days[i].copy.readyId);
        expect(d.was).toBe(full.days[i].minutes > minutes ? full.days[i].minutes : undefined);
        if (!d.was) expect(d.copy).toEqual(full.days[i].copy);
        // Still a workout, with cardio where there was some, and every superset whole.
        expect({ ...who, ok: d.minutes >= minutes / 2 || !d.was }).toEqual({ ...who, ok: true });
        const cardio = (x: typeof d) => x.copy.items.some((y) => getExercise(y.exerciseId)!.timed === 'cardio');
        expect({ ...who, cardio: cardio(d) }).toEqual({ ...who, cardio: cardio(full.days[i]) });
        for (const run of runsOf(d.copy.items)) if (d.copy.items[run[0]].group) expect(run.length).toBeGreaterThan(1);
      });
    }
  });

  test('the routine on Explore stays as it was', () => {
    const before = estimateMinutes(readyCopy('lose-squat-bike')!.items, readyCopy('lose-squat-bike')!.restSeconds);
    weekFor('weight', { ...base, minutes: 30 });
    expect(estimateMinutes(readyCopy('lose-squat-bike')!.items, readyCopy('lose-squat-bike')!.restSeconds)).toBe(before);
  });
});

describe('the week from setup', () => {
  const s = useStore.getState;
  const { updatedAt: _, ...p } = { ...base, daysPerWeek: 5 as const, minutes: 45 as const, weekdays: [0, 1, 2, 4, 5] };
  const live = () => s().routines.filter((r) => !r.deletedAt);
  beforeEach(() => useStore.setState({ profile: null, routines: [], aims: [] }));

  test('is the one that was shown, with each routine once', () => {
    const w = weekFor('weight', { ...p, updatedAt: 0 })!;
    s().completeOnboarding(p, w.days);
    expect(live().map((r) => r.readyId).sort()).toEqual([...new Set(w.days.map((d) => d.copy.readyId))].sort());
    expect(s().profile!.week!.days.map((id) => live().find((r) => r.id === id)?.items)).toEqual([0, 1, 2, 3, 4, 5, 6].map((i) => w.days.find((d) => d.day === i)?.copy.items));
    expect(isMyWeek(weekFor('weight', s().profile!)!, s().profile!, s().routines)).toBe(true);
    keepGoal('weight');
    expect(s().aims.map((a) => a.kind)).toEqual(['weight']);
  });

  test('makes way for the next plan, and for a backup that is newer', () => {
    s().completeOnboarding(p, weekFor('weight', { ...p, updatedAt: 0 })!.days);
    const mine = { profile: s().profile!, routines: s().routines };
    expect(mine.routines.every(untouched)).toBe(true);
    expect(applyPlan(mine, [{ title: 'A', note: '', items: [] }], [0], 'setup', Date.now() + 5).routines.filter((r) => !r.deletedAt).map((r) => r.title)).toEqual(['A']);
    const theirs = { ...mine.profile, week: { days: Array(7).fill(null), madeAt: 1 } };
    expect(mergeWeekly(mine, theirs, mine.routines, true).routines.filter((r) => !r.deletedAt)).toEqual([]);
  });
});

test('body fat is part of losing weight', () => {
  expect(CHOICES.map((a) => a.kind)).not.toContain('fat');
  expect(AIMS.every((a) => CHOICES.some((c) => c.kind === choiceOf(a.kind)))).toBe(true);
});
