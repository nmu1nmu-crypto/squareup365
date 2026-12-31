import { BODY_PARTS, EXERCISES, getExercise } from '@/data/exercises';
import { READY_ROUTINES } from '@/data/routines';
import { addWeeks, awards, byDay, effortOf, exerciseTrend, goalProgress, monthBuckets, monthTotals, personalBests, weekBuckets, weekSummary } from '@/lib/progress';
import { fits, goalsOf } from '@/lib/setup';
import { listText, longLink, pack, readShared } from '@/lib/share';
import { useStore } from '@/lib/store';
import { recordsOf } from '@/lib/sync';
import { buildSession, overdue, partLevels, readRequest, type Energy } from '@/lib/trainer';
import { buildPlan, estimateMinutes, suggest } from '@/lib/training';
import type { CustomExercise, Profile, SetEntry, Workout } from '@/lib/types';

const message = (r: Parameters<typeof pack>[0], custom: Parameters<typeof pack>[1]) => listText(r, longLink(pack(r, custom)));

const press = getExercise('incline-press')!;
const curl = getExercise('dumbbell-curl')!;
const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 1 };
let n = 0;
const set = (kg: number, reps: number, done = true): SetEntry => ({ id: `${n++}`, kg, reps, rpe: 8, done });
const log = (when: string, exerciseId: string, targetReps: number, sets: SetEntry[], extra: Partial<Workout> = {}): Workout => {
  const at = new Date(when).getTime();
  return { id: `w${n++}`, title: 'X', place: 'gym', startedAt: at - 1800e3, finishedAt: at, updatedAt: at, exercises: [{ exerciseId, targetReps, sets }], ...extra };
};
const mine: CustomExercise = { id: '00000000-0000-4000-8000-0000000000aa', name: 'Cable fly – élan 💪', bodyPart: 'chest', load: 'machine', perSide: false, notes: 'Slow', updatedAt: 1 };

describe('equipment', () => {
  it('only plans what the equipment allows', () => {
    const p = { ...profile, place: 'home' as const, equipment: { home: [] } };
    const plan = buildPlan(p);
    for (const s of plan.sessions) {
      expect(s.items.length).toBeGreaterThanOrEqual(4);
      for (const i of s.items) expect(fits(getExercise(i.exerciseId)!, p)).toBe(true);
    }
    expect(buildPlan({ ...profile, place: 'home', equipment: { home: ['cable', 'dumbbells', 'chair'] } }).sessions.flatMap((s) => s.items).some((i) => i.exerciseId === 'lat-pulldown')).toBe(true);
  });
  it('gives newcomers fewer sets and experienced lifters more', () => {
    const sets = (experience: Profile['experience']) => buildPlan({ ...profile, experience }).sessions[0].items[0].sets;
    expect([sets('new'), sets('some'), sets('experienced')]).toEqual([2, 3, 4]);
  });
});

describe('the dumbbells you own', () => {
  const at = (dumbbells: number[]) => ({ place: 'gym' as const, dumbbells: { gym: dumbbells } });
  it('starts on one you have', () => {
    expect(suggest(press, 10, [], at([5, 7.5, 10])).kg).toBe(7.5);
    expect(suggest(press, 10, [], at([12, 14])).kg).toBe(12);
  });
  it('goes up to the next one, and builds reps first before a big jump', () => {
    const ten = log('2026-12-10', 'incline-press', 10, [set(10, 10)]);
    expect(suggest(press, 10, [ten], at([8, 10, 11]))).toMatchObject({ kg: 11, reps: 10, change: 'up' });
    expect(suggest(press, 10, [ten], at([10, 20]))).toMatchObject({ kg: 10, reps: 11, change: 'up' });
    expect(suggest(press, 10, [log('2026-12-12', 'incline-press', 16, [set(10, 16)])], at([10, 20]))).toMatchObject({ kg: 20, reps: 10 });
  });
  it('adds reps on the heaviest one, up to 20', () => {
    expect(suggest(curl, 10, [log('2026-12-10', 'dumbbell-curl', 12, [set(10, 12)])], at([8, 10]))).toMatchObject({ kg: 10, reps: 13 });
    expect(suggest(curl, 10, [log('2026-12-10', 'dumbbell-curl', 20, [set(10, 20)])], at([8, 10]))).toMatchObject({ kg: 10, reps: 20, change: 'hold' });
  });
  it('keeps built-up reps after a missed set, and never suggests a weight you lack', () => {
    expect(suggest(curl, 10, [log('2026-12-10', 'dumbbell-curl', 13, [set(10, 11)])], at([8, 10]))).toMatchObject({ kg: 10, reps: 13, change: 'hold' });
    const heavy = log('2026-12-10', 'incline-press', 10, [set(22, 10)]);
    expect(suggest(press, 10, [heavy], at([6, 10, 40])).kg).toBe(10);
    const miss = (d: string) => log(d, 'incline-press', 10, [set(20, 6)]);
    expect(suggest(press, 10, [miss('2026-12-10'), miss('2026-12-07')], at([10, 15, 20]))).toMatchObject({ kg: 15, change: 'down' });
  });
});

describe('trainer', () => {
  it('stays inside the time, the equipment and the muscles asked for', () => {
    for (const minutes of [15, 30, 45, 60])
      for (const energy of ['low', 'normal', 'high'] as Energy[])
        for (const place of ['gym', 'home', 'travel'] as const) {
          const p = { ...profile, place };
          const s = buildSession({ parts: ['quads', 'chest', 'back', 'core'], minutes, energy }, p, [])!;
          expect(s.items.length).toBeGreaterThan(0);
          expect(estimateMinutes(s.items, s.restSeconds)).toBeLessThanOrEqual(minutes + 5);
          expect(new Set(s.items.map((i) => i.exerciseId)).size).toBe(s.items.length);
          for (const i of s.items) {
            expect(fits(getExercise(i.exerciseId)!, p)).toBe(true);
            expect(['quads', 'chest', 'back', 'core']).toContain(getExercise(i.exerciseId)!.bodyPart);
            expect(s.why[i.exerciseId]).toBeTruthy();
          }
        }
  });
  it('puts the least trained muscle first and does less when you are tired', () => {
    const now = new Date('2026-12-21T12:00').getTime();
    const past = [log('2026-12-18', 'push-up', 10, [set(0, 10), set(0, 10), set(0, 10)])];
    const ask = (energy: Energy) => buildSession({ parts: ['chest', 'quads'], minutes: 45, energy }, profile, past, [], now)!;
    expect(getExercise(ask('normal').items[0].exerciseId)!.bodyPart).toBe('quads');
    const total = (e: Energy) => ask(e).items.reduce((t, i) => t + i.sets, 0);
    expect(total('low')).toBeLessThan(total('high'));
  });
  it('does big lifts before small ones, and keeps to a few exercises so they can progress', () => {
    const now = new Date('2026-12-21T12:00').getTime();
    const order = buildSession({ parts: ['biceps', 'back', 'core', 'quads'], minutes: 45, energy: 'normal' }, profile, [], [], now)!.items.map((i) => getExercise(i.exerciseId)!.bodyPart);
    expect(order.slice(0, 2).sort()).toEqual(['back', 'quads']);
    const past = ['back-squat', 'leg-press', 'split-squat'].map((id, i) => log(`2026-12-${10 + i * 2}`, id, 10, [set(20, 10)]));
    expect(buildSession({ parts: ['quads'], minutes: 45, energy: 'normal' }, profile, past, [], now)!.items.map((i) => i.exerciseId)).toEqual(['back-squat', 'leg-press', 'split-squat']);
  });
  it.each([
    ['20 minutes, legs, feeling tired', { parts: ['quads', 'glutes', 'calves'], minutes: 20, energy: 'low' }],
    ['Half an hour of chest and back at home', { parts: ['chest', 'back'], minutes: 30, place: 'home' }],
    ['full body but no legs', { parts: ['chest', 'back', 'shoulders', 'core'] }],
    ['forty five minutes push day, I feel great', { parts: ['chest', 'shoulders', 'triceps'], minutes: 45, energy: 'high' }],
    ['I just got back home, quick arms', { parts: ['biceps', 'triceps'], minutes: 15, place: 'home' }],
    ['hello', {}],
  ])('understands “%s”', (text, want) => expect(readRequest(text)).toEqual(want));
  it('finds something for every body part with no equipment, and returns nothing when no part is picked', () => {
    const travel = { ...profile, place: 'travel' as const };
    for (const part of BODY_PARTS) expect(buildSession({ parts: [part], minutes: 30, energy: 'normal' }, travel, [])?.items.length).toBeGreaterThan(0);
    expect(buildSession({ parts: [], minutes: 30, energy: 'normal' }, travel, [])).toBeNull();
  });
  it('leaves yesterday’s muscles to recover', () => {
    const now = new Date('2026-12-21T12:00').getTime();
    const yesterday = log('2026-12-20T18:00', 'incline-press', 10, [set(10, 10), set(10, 10), set(10, 10)]);
    expect(overdue([yesterday], now)).not.toContain('chest');
  });
});

describe('ready-made routines', () => {
  it('use real exercises and light the body map', () => {
    for (const r of READY_ROUTINES) {
      for (const i of r.items) expect(EXERCISES.some((e) => e.id === i.exerciseId)).toBe(true);
      expect(Math.max(...Object.values(partLevels(r.items)))).toBe(1);
    }
  });
});

describe('sharing', () => {
  const routine = { title: 'Lunch – été', restSeconds: 60, items: [{ exerciseId: 'push-up', sets: 3, reps: 12 }, { exerciseId: mine.id, sets: 2, reps: 15 }] };
  it('survives a round trip inside a chat message, with your own exercises', () => {
    const back = readShared(`Hey, try this!\n${message(routine, [mine])}\nSee you`)!;
    expect(back).toMatchObject({ title: routine.title, restSeconds: 60, items: routine.items });
    expect(back.custom).toEqual([{ id: mine.id, name: mine.name, bodyPart: 'chest', load: 'machine', perSide: false, notes: 'Slow' }]);
  });
  it('drops nonsense', () => {
    const pack = (x: unknown) => `?d=${btoa(JSON.stringify(x)).replace(/=+$/, '')}`;
    expect(readShared('hello there')).toBeNull();
    expect(readShared('?d=%%%')).toBeNull();
    expect(readShared(pack({ v: 1, t: 'A', i: [['nope', 3, 10]] }))).toBeNull();
    expect(readShared(pack({ v: 1, t: 5, r: 7, i: [['push-up', 999, 'x'], null], x: [null, { id: '../x' }] }))).toMatchObject({ title: 'Shared routine', restSeconds: 90, items: [{ sets: 10, reps: 1 }], custom: [] });
  });
});

describe('progress', () => {
  const list = [log('2026-12-02T10:00', 'incline-press', 10, [set(20, 10)]), log('2026-12-09T10:00', 'incline-press', 10, [set(22, 10)]), log('2026-12-16T10:00', 'incline-press', 10, [set(22, 9)])];
  const now = new Date('2026-12-17T12:00').getTime();
  it('counts a best only when an old one is beaten', () => {
    expect(personalBests(list).map((b) => b.workoutId)).toEqual([list[1].id]);
    expect(exerciseTrend('incline-press', list)).toHaveLength(3);
  });
  it('tracks goals, with sensible defaults', () => {
    expect(goalsOf(profile)).toEqual({ week: 3, month: 13, year: 156 });
    expect(goalProgress(list, profile, now).map((g) => g.done)).toEqual([1, 3, 3]);
  });
  it('sums up a week', () => {
    const s = weekSummary(list, addWeeks(now, -1));
    expect(s).toMatchObject({ count: 1, previousCount: 1, minutes: 30, sets: 1, volume: 440 });
    expect(s.bests).toHaveLength(1);
    expect(s.trained).toEqual(['chest']);
  });
  it('gives awards for what was done and dates them', () => {
    const got = awards(list, 1).filter((a) => a.earnedAt);
    expect(got.map((a) => a.id)).toEqual(['first', 'b1', 'goal']);
    expect(got[0].earnedAt).toBe(list[0].finishedAt);
    expect(awards([{ ...list[0], deletedAt: 1 }], 1).every((a) => !a.earnedAt)).toBe(true);
    expect(awards(list, 1).find((a) => a.id === 's4')!.done).toBe(3);
  });
  it('fills 12 weeks and 12 months, this one last', () => {
    expect(weekBuckets(list, now).map((b) => b.count)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1]);
    const months = monthBuckets(list, now);
    expect(months).toHaveLength(12);
    expect(months[11].count).toBe(3);
  });
});

describe('store', () => {
  const s = () => useStore.getState();
  beforeEach(() => {
    s().reset();
    s().completeOnboarding(profile);
  });
  it('uses your own exercise in a routine and a workout, and remembers it after deletion', () => {
    const ex = s().saveExercise({ name: 'Cable fly', bodyPart: 'chest', load: 'machine', perSide: false, notes: '' });
    const id = s().createRoutine({ title: 'Mine' });
    s().addToRoutine(id, ex);
    s().addToRoutine(id, 'push-up');
    const routine = () => s().routines.find((r) => r.id === id)!;
    s().start({ ...routine(), routineId: id });
    expect(s().active!.exercises).toHaveLength(2);
    s().editSet(null, 0, 0, { done: true });
    s().startRest();
    expect(s().restEndsAt! - Date.now()).toBeGreaterThan(80_000);
    const done = s().finish()!;
    s().deleteExercise(ex);
    expect(routine().items.map((i) => i.exerciseId)).toEqual(['push-up']);
    expect(getExercise(done.exercises[0].exerciseId)!.name).toBe('Cable fly');
  });
  it('changes the live workout without losing anything', () => {
    const items = ['bench-press', 'goblet-squat', 'plank'].map((exerciseId) => ({ exerciseId, sets: 3, reps: 10 }));
    const list = () => s().active!.exercises;
    const names = () => list().map((e) => e.exerciseId);
    s().start({ title: 'Mine', items });
    // A new weight carries down to the sets still to do, one typed number at a time.
    s().editSet(null, 0, 0, { done: true });
    s().editSet(null, 0, 2, { kg: 99 });
    s().editSet(null, 0, 1, { kg: 7 });
    s().editSet(null, 1, 0, { kg: 3 });
    s().editSet(null, 1, 0, { kg: 30 });
    expect(list()[0].sets.map((x) => x.kg).slice(1)).toEqual([7, 99]);
    expect(list()[1].sets.map((x) => x.kg)).toEqual([30, 30, 30]);
    // One set out, and back.
    const [, second] = list()[1].sets;
    s().removeSet(null, 1, 1);
    expect(list()[1].sets).toHaveLength(2);
    s().insertSet(null, 1, 1, second);
    expect(list()[1].sets[1]).toBe(second);
    s().postponeExercise(1);
    expect(names()).toEqual(['bench-press', 'plank', 'goblet-squat']);
    s().swapExercise(1, 'crunch');
    expect(names()[1]).toBe('crunch');
    // Sets already done stay logged when the rest are swapped.
    s().swapExercise(0, 'push-up');
    expect(names()).toEqual(['bench-press', 'push-up', 'crunch', 'goblet-squat']);
    expect(list().map((e) => e.sets.length).slice(0, 2)).toEqual([1, 2]);
    const gone = list()[2];
    s().removeExercise(2);
    s().insertExercise(2, gone);
    expect(list()[2]).toBe(gone);
    // A finished workout is only changed where you change it.
    const done = s().finish()!;
    s().addSet(done.id, 0);
    s().editSet(done.id, 0, 0, { kg: 50 });
    expect(s().workouts[0].exercises[0].sets[1].kg).not.toBe(50);
  });
  it('gives imported exercises new ids', () => {
    const id = s().importRoutine({ title: 'Theirs', restSeconds: 60, items: [{ exerciseId: mine.id, sets: 3, reps: 10 }], custom: [mine], missing: 0 });
    const item = s().routines.find((r) => r.id === id)!.items[0];
    expect(item.exerciseId).not.toBe(mine.id);
    expect(getExercise(item.exerciseId)!.name).toBe(mine.name);
  });
  it('never backs up measurements from Apple Health, and imports each once', () => {
    s().importMeasures([{ id: 'h1', at: 1, kg: 80 }, { id: 'h2', at: 1, bodyFat: 18 }]);
    s().importMeasures([{ id: 'h1', at: 1, kg: 80 }]);
    s().addMeasure({ at: 2, kg: 79 });
    expect(s().measures).toHaveLength(3);
    expect(recordsOf(s()).filter((r) => r.kind === 'measure').map((r) => (r.data as { kg?: number }).kg)).toEqual([79]);
  });
});

describe('history', () => {
  const a = log('2026-12-14T18:00', 'incline-press', 10, [set(20, 10)]);
  const b = log('2026-12-14T07:00', 'incline-press', 10, [set(20, 10)]);
  const c = log('2026-12-20T23:59', 'incline-press', 10, [set(25, 10)], { startedAt: new Date('2026-12-20T22:29').getTime() });
  const gone = log('2026-12-16T18:00', 'incline-press', 10, [set(20, 10)], { deletedAt: 1 });
  const monday = new Date('2026-12-14T00:00').getTime();

  it('puts each workout on its own day and leaves out deleted ones', () => {
    expect(byDay([a, b, c, gone], monday, 7).map((l) => l.map((w) => w.id))).toEqual([[a.id, b.id], [], [], [], [], [], [c.id]]);
  });
  it('keeps days straight when the clocks change', () => {
    const w = log('2026-10-26T00:30', 'incline-press', 10, [set(20, 10)]);
    expect(byDay([w], new Date('2026-10-19T00:00').getTime(), 14).findIndex((l) => l.length)).toBe(7);
  });
  it('weights heart rate by time and only adds up what was measured', () => {
    const stats = new Map([[a.id, { average: 120, highest: 150, kcal: 200 }], [c.id, { average: 140, highest: 160, kcal: null }]]);
    expect(effortOf([a, b, c], stats)).toEqual({ bpm: 135, kcal: 200 });
    expect(effortOf([b], stats)).toEqual({ bpm: null, kcal: null });
  });
  it('counts a month, including across new year', () => {
    expect(monthTotals([a, b, c, gone], 2026, 11)).toEqual({ minutes: 150, bests: 1 });
    expect(monthTotals([a, b, c, gone], 2027, -1)).toEqual({ minutes: 150, bests: 1 });
  });
});
