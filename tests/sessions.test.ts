import { runShortcut } from '@/lib/app-shortcut';
import { linesFor } from '@/components/week-list';
import { useStore } from '@/lib/store';
import type { Profile, Workout } from '@/lib/types';
import { alreadyIn, planFor, roundOf, thisWeek, whenOf } from '@/lib/week';

const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 10 };
const at = (date: string) => new Date(`${date}T10:00:00`).getTime();
// A Wednesday. The suggested week trains on Monday, Wednesday and Friday.
const [LAST_WEEK, MON, WED, THU, NEXT_MON] = ['2026-12-16', '2026-12-21', '2026-12-23', '2026-12-24', '2026-12-28'].map(at);
const store = () => useStore.getState();
const weekly = () => ({ profile: store().profile!, routines: store().routines });
const round = (now = Date.now()) => roundOf(weekly(), store().workouts, now);
const names = () => round().sessions.map((d) => d.routine.title.slice(-1)).join('');
const did = (day: number, routineId: string): Workout => ({ id: `w${day}`, title: 'X', place: 'gym', startedAt: day - 1, finishedAt: day, updatedAt: day, routineId, exercises: [] });
const add = (w: Workout) => useStore.setState((s) => ({ workouts: [w, ...s.workouts] }));
const train = (n: number) => {
  const d = round().sessions[n - 1];
  store().startRoutine(d.routine.id);
  jest.advanceTimersByTime(60_000);
  store().finish('all');
};

beforeEach(() => {
  jest.useFakeTimers({ now: WED });
  store().reset();
  store().completeOnboarding(profile);
});
afterEach(() => jest.useRealTimers());

test('the training days are the sessions, and this week’s workouts count', () => {
  const [a, b] = store().routines;
  add(did(LAST_WEEK, b.id));
  add(did(MON, a.id));
  store().setTodayView(true, false);
  expect(names()).toBe('ABC');
  expect(round()).toMatchObject({ done: 1, next: { n: 2, at: 's2' }, last: { n: 1 } });
  // A new week doesn't start a new round.
  expect(round(NEXT_MON)).toMatchObject({ done: 1, next: { n: 2 } });
});

test('sessions can be done in any order, and the next is the first one left', () => {
  store().setTodayView(true, false);
  train(3);
  expect(round()).toMatchObject({ done: 1, next: { n: 1 }, last: { n: 3 } });
  // Starting one doesn't move days about in the week.
  expect(store().profile!.week!.once ?? {}).toEqual({});
  store().deleteWorkout(store().workouts[0].id);
  expect(round().done).toBe(0);
});

test('a finished round stays until the next day, then begins again', () => {
  store().setTodayView(true, false);
  [1, 2, 3].forEach(train);
  expect(round()).toMatchObject({ done: 3, next: null, over: false });
  expect(round(THU)).toMatchObject({ done: 0, next: { n: 1 }, over: true });
  jest.setSystemTime(THU);
  store().startRound();
  expect(round()).toMatchObject({ done: 0, over: false });
  train(1);
  expect(round()).toMatchObject({ done: 1, next: { n: 2 } });
});

test('a workout after the last session counts towards the next round by itself', () => {
  store().setTodayView(true, false);
  [1, 2, 3].forEach(train);
  store().startRoutine(store().routines[0].id);
  jest.advanceTimersByTime(60_000);
  store().finish('all');
  expect(round()).toMatchObject({ done: 1, next: { n: 2 } });
});

test('the same routine twice is two sessions', () => {
  const [a] = store().routines;
  store().changeDay(at('2026-12-26'), a.id, true);
  store().setTodayView(true, false);
  expect(names()).toBe('ABCA');
  train(1);
  expect(round().next!.n).toBe(2);
  add(did(Date.now() + 1, a.id));
  expect(round().sessions.map((d) => !!d.workout)).toEqual([true, false, false, true]);
});

test('a session can change for this round only, or for good', () => {
  const [a, b, c] = store().routines;
  store().setTodayView(true, false);
  store().editDay('s2', false, (items) => items.slice(1));
  expect(round().sessions[1].items).toHaveLength(b.items.length - 1);
  expect(planFor(WED, weekly()).items).toEqual(b.items);
  expect(alreadyIn({ day: 's2' }, weekly(), null)).toEqual(b.items.slice(1).map((i) => i.exerciseId));
  // Back to the usual, so nothing is left behind.
  store().editDay('s2', false, () => b.items);
  expect(store().profile!.week!.turn).toEqual({});

  store().changeDay('s0', c.id, false);
  expect(names()).toBe('CBC');
  store().startRound();
  expect(names()).toBe('ABC');
  store().changeDay('s0', b.id, true);
  expect(names()).toBe('BBC');
  expect(planFor(MON, weekly()).routine!.id).toBe(b.id);
  store().changeDay('s0', null, true);
  expect(names()).toBe('BC');
  expect(a.title).toBe('Full body A');
});

test('this round’s changes are what starts, and go when the round does', () => {
  store().setTodayView(true, false);
  store().editDay('s0', false, (items) => items.slice(0, 2));
  store().startRoutine(round().next!.routine.id);
  expect(store().active!.exercises).toHaveLength(2);
  store().finish('all');
  jest.advanceTimersByTime(1000);
  [2, 3].forEach(train);
  jest.setSystemTime(THU);
  expect(round().sessions[0].items.length).toBeGreaterThan(2);
});

test('moving a session keeps the training days, its ticks and its changes', () => {
  store().setTodayView(true, false);
  train(1);
  store().editDay('s4', false, (items) => items.slice(0, 1));
  store().moveSession(2, 0);
  expect(names()).toBe('CAB');
  expect(store().profile!.week!.days.map((d) => !!d)).toEqual([true, false, true, false, true, false, false]);
  expect(round().sessions.map((d) => !!d.workout)).toEqual([false, true, false]);
  expect(round().sessions[0].items).toHaveLength(1);
  expect(round().next!.n).toBe(1);
});

test('taking a routine out of the list takes it out of the round', () => {
  const [a, b, c] = store().routines;
  store().setTodayView(true, false);
  store().changeDay('s0', c.id, false);
  store().editDay('s2', false, (items) => items.slice(1));
  store().archiveRoutine(c.id);
  expect(names()).toBe('AB');
  store().archiveRoutine(b.id);
  store().archiveRoutine(a.id);
  expect(round()).toMatchObject({ sessions: [], next: null, endedAt: null, over: false });
});

test('going back to days leaves the week as it was, and the round carries on', () => {
  const { days } = store().profile!.week!;
  store().setTodayView(true, true);
  train(1);
  store().setTodayView(false, false);
  expect(store().profile).toMatchObject({ bySession: false, week: { days } });
  expect(thisWeek(weekly(), store().workouts).find((d) => d.today)!.workout).not.toBeNull();
  jest.setSystemTime(NEXT_MON);
  store().setTodayView(true, false);
  expect(round().next!.n).toBe(2);
});

test('the app icon starts the next session, unless one was done today', () => {
  store().setTodayView(true, false);
  runShortcut('today');
  expect(store().active!.routineId).toBe(store().routines[0].id);
  jest.advanceTimersByTime(1000);
  store().finish('all');
  runShortcut('today');
  expect(store().active).toBeNull();
});

test('addresses and the number of lines', () => {
  expect([whenOf('s3'), whenOf(String(WED))]).toEqual(['s3', WED]);
  expect(linesFor(700, 5, 1, 64)).toBeGreaterThanOrEqual(linesFor(700, 7, 1, 64));
});

describe('choosing the sessions of a routine', () => {
  test('replaces, takes out and adds at the end, on a free day', () => {
    const [a, b] = store().routines;
    store().setTodayView(true, false);
    // B takes the place of A.
    store().setRoutineSessions(b.id, [0, 2], 0);
    expect(names()).toBe('BBC');
    store().setRoutineSessions(a.id, [], 1);
    expect(names()).toBe('BBCA');
    expect(store().profile!.week!.days.filter(Boolean)).toHaveLength(4);
    store().setRoutineSessions(b.id, [2], 0);
    expect(names()).toBe('BCA');
  });

  test('stays last when only earlier days are free, and stops when the week is full', () => {
    const [a, b] = store().routines;
    store().setRoutineDays(b.id, [6]);
    expect(names()).toBe('ACB');
    store().setRoutineSessions(a.id, [0], 1);
    expect(names()).toBe('ACBA');
    store().setRoutineSessions(b.id, store().profile!.week!.days.flatMap((id, i) => (id === b.id ? [i] : [])), 9);
    expect(names()).toBe('ACBABBB');
  });
});
