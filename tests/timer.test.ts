import { monthTotals, weekDays, weekSummary } from '@/lib/progress';
import { useStore } from '@/lib/store';
import type { Profile, Workout } from '@/lib/types';

const profile: Profile = { body: 'female', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'ember', unit: 'kg', restSeconds: 60, updatedAt: 1 };
const store = () => useStore.getState();
const T0 = new Date('2026-12-22T10:00:00').getTime();

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  store().reset();
  store().completeOnboarding(profile);
  const { title, items, restSeconds } = store().routines[0];
  store().start({ title, items, restSeconds });
});
afterEach(() => jest.useRealTimers());

describe('the set timer', () => {
  it('times the set, then the rest', () => {
    store().startSet('a');
    expect(store()).toMatchObject({ running: { setId: 'a', startedAt: T0 }, restEndsAt: null });
    jest.setSystemTime(T0 + 40_000);
    store().startRest();
    expect(store()).toMatchObject({ running: null, lastSetMs: 40_000, restStartedAt: T0 + 40_000, restEndsAt: T0 + 100_000 });
    store().startSet('b');
    expect(store()).toMatchObject({ running: { setId: 'b' }, restStartedAt: null, restEndsAt: null, lastSetMs: null });
  });
  it('rests without a time for a set that was only ticked', () => {
    store().startRest();
    expect(store()).toMatchObject({ lastSetMs: null, restEndsAt: T0 + 60_000 });
  });
  it('keeps the rest’s start when time is added, and clears it on skip', () => {
    store().startRest();
    store().setRest(T0 + 90_000);
    expect(store()).toMatchObject({ restStartedAt: T0, restEndsAt: T0 + 90_000 });
    store().setRest(null);
    expect(store()).toMatchObject({ restStartedAt: null, restEndsAt: null });
  });
  it('makes the rest longer or shorter, and never ends it in the past', () => {
    store().adjustRest(10);
    expect(store().restEndsAt).toBeNull();
    store().startRest();
    store().adjustRest(10);
    expect(store()).toMatchObject({ restStartedAt: T0, restEndsAt: T0 + 70_000 });
    store().adjustRest(-10);
    store().adjustRest(-10);
    expect(store().restEndsAt).toBe(T0 + 50_000);
    jest.setSystemTime(T0 + 45_000);
    store().adjustRest(-10);
    expect(store().restEndsAt).toBe(T0 + 45_000);
    jest.setSystemTime(T0 + 48_000);
    store().adjustRest(10);
    expect(store().restEndsAt).toBe(T0 + 58_000);
  });
  it('goes back to the time that matters at the next step, but keeps Total', () => {
    store().setTimer({ timerShows: 'rest' });
    store().startSet('a');
    expect(store().timerShows).toBe('auto');
    store().setTimer({ timerShows: 'total', timerStyle: 'squares' });
    store().startRest();
    expect(store()).toMatchObject({ timerShows: 'total', timerStyle: 'squares' });
  });
  it('stands still while paused, then goes on where it was', () => {
    store().startSet('a');
    jest.setSystemTime(T0 + 30_000);
    store().pause();
    jest.setSystemTime(T0 + 90_000);
    store().pause();
    expect(store().pausedAt).toBe(T0 + 30_000);
    store().resume();
    expect(store()).toMatchObject({ pausedAt: null, running: { setId: 'a', startedAt: T0 + 60_000 }, active: { pausedMs: 60_000 } });
    store().startRest();
    expect(store()).toMatchObject({ lastSetMs: 30_000, restEndsAt: T0 + 150_000 });
    store().pause();
    jest.setSystemTime(T0 + 100_000);
    store().adjustRest(-10);
    expect(store()).toMatchObject({ pausedAt: T0 + 90_000, restEndsAt: T0 + 140_000 });
    store().resume();
    expect(store()).toMatchObject({ restStartedAt: T0 + 100_000, restEndsAt: T0 + 150_000, active: { pausedMs: 70_000 } });
  });
  it('ends a pause with the next set or rest, and leaves it out of the finished time', () => {
    store().startSet('a');
    jest.setSystemTime(T0 + 10_000);
    store().pause();
    jest.setSystemTime(T0 + 30_000);
    store().startRest();
    expect(store()).toMatchObject({ pausedAt: null, lastSetMs: 10_000, restEndsAt: T0 + 90_000, active: { pausedMs: 20_000 } });
    store().pause();
    jest.setSystemTime(T0 + 35_000);
    store().startSet('b');
    expect(store()).toMatchObject({ pausedAt: null, active: { pausedMs: 25_000 }, running: { startedAt: T0 + 35_000 } });
    store().pause();
    jest.setSystemTime(T0 + 95_000);
    expect(store().finish('time')).toMatchObject({ pausedMs: 85_000, finishedAt: T0 + 95_000 });
    expect(store()).toMatchObject({ active: null, pausedAt: null });
  });
  it('stops with the workout', () => {
    store().startSet('a');
    store().discard();
    expect(store()).toMatchObject({ active: null, running: null, restEndsAt: null });
  });
});

describe('the week strip', () => {
  const done = (when: string, extra: Partial<Workout> = {}): Workout => {
    const at = new Date(when).getTime();
    return { id: when, title: 'X', place: 'gym', startedAt: at - 60_000, finishedAt: at, updatedAt: at, exercises: [{ exerciseId: 'push-up', targetReps: 10, sets: [{ id: when, kg: 0, reps: 12, rpe: null, done: true }] }], ...extra };
  };
  it('runs Monday to Sunday and links each day’s workout', () => {
    const days = weekDays([done('2026-12-21T23:30:00'), done('2026-12-20T12:00:00'), done('2026-12-22T08:00:00', { deletedAt: 1 })], T0);
    expect(days.map((d) => new Date(d.at).getDate())).toEqual([21, 22, 23, 24, 25, 26, 27]);
    expect(days.map((d) => d.workoutId)).toEqual(['2026-12-21T23:30:00', null, null, null, null, null, null]);
    expect(days.findIndex((d) => d.today)).toBe(1);
  });
  it('counts reps', () => {
    expect(weekSummary([done('2026-12-21T12:00:00'), done('2026-12-22T09:00:00')], T0).reps).toBe(24);
  });
  it('adds up a month', () => {
    const list = [done('2026-11-30T23:59:00'), done('2026-12-01T00:30:00'), done('2026-12-22T09:00:00')];
    expect(monthTotals(list, 2026, 11)).toEqual({ minutes: 2, bests: 0 });
    expect(monthTotals(list, 2026, 10)).toMatchObject({ minutes: 1 });
  });
});
