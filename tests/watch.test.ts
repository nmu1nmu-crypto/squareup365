/// <reference types="node" />
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXERCISES } from '@/data/exercises';
import { MEDIA } from '@/data/media.generated';
import { minutesOf } from '@/lib/progress';
import { VOICES } from '@/lib/rest-lines';
import { useStore } from '@/lib/store';
import type { Profile, Routine, Workout } from '@/lib/types';
import { collect } from '@/lib/watch';
import { easierLine, readFromWatch, readLive, watchPlan } from '@/lib/watch-plan';
import { roundOf } from '@/lib/week';

process.env.TZ = 'Europe/London';

const mockSaved: string[] = [];
jest.mock('@/lib/health', () => ({ saveToHealth: async (w: { id: string }) => void mockSaved.push(w.id), saveEffort: async () => true }));

const now = new Date(2026, 11, 30, 18, 0).getTime();
const push: Routine = { id: 'push', title: 'Push day', restSeconds: 90, updatedAt: 1, items: [{ exerciseId: 'bench-press', sets: 3, reps: 8 }, { exerciseId: 'shoulder-press', sets: 2, reps: 10, group: 1 }, { exerciseId: 'lateral-raise', sets: 2, reps: 12, group: 1 }, { exerciseId: 'plank', sets: 2, reps: 45 }] };
const pull: Routine = { id: 'pull', title: '', restSeconds: 60, updatedAt: 1, items: [{ exerciseId: 'one-arm-row', sets: 3, reps: 10 }] };
const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 2, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 1, bySession: true, week: { days: ['push', null, 'pull', null, null, null, null], round: 1, madeAt: 1 } };
const done: Workout = { id: 'old', title: 'Push day', place: 'gym', startedAt: now - 9e7, finishedAt: now - 8.8e7, routineId: 'push', updatedAt: 1, exercises: [{ exerciseId: 'bench-press', targetReps: 8, sets: [{ id: 'a', kg: 60, reps: 8, rpe: null, done: true }] }] };
const own = { profile, routines: [push, pull], workouts: [done] };
const fromWatch = (change: object = {}) => JSON.stringify({ id: 'w1', title: 'Pull', place: 'gym', routineId: 'pull', startedAt: Date.now() - 1.8e6, finishedAt: Date.now() - 1000, restSeconds: 60, inHealth: true, exercises: [{ exerciseId: 'one-arm-row', targetReps: 10, sets: [{ id: 's', kg: 20, reps: 10, done: true }] }], ...change });

beforeEach(() => {
  mockSaved.length = 0;
  useStore.setState({ profile, routines: [push, pull], workouts: [done], received: [], health: true, active: null });
});

it('sends the next session with last time’s numbers', () => {
  const p = watchPlan(own, null, [], now);
  expect(p.sessions).toEqual([{ n: 1, card: 'push', done: true }, { n: 2, card: 'pull', done: false }]);
  expect(p.routines).toEqual(['push', 'pull']);
  const card = p.cards.find((c) => c.id === 'push')!;
  expect(card.items[0].sets[0]).toEqual({ kg: 60, reps: 8, old: true });
  expect(card.items[1].group).toBe(1);
  expect(p.exercises.plank).toMatchObject({ timed: 'hold' });
  expect(p.exercises['shoulder-press']).toMatchObject({ weighted: true, each: true });
  expect(p.look).toBe('numbers');
  expect(JSON.stringify(watchPlan({ ...own, profile: { ...profile, watchLook: 'picture' } }, null, [], now))).toContain('"look":"picture"');
});

it('plans by day, with a card of its own for a day that was changed', () => {
  const week = { ...profile.week!, once: { '2026-12-30': { routineId: 'push', items: push.items.slice(0, 1) } } };
  const p = watchPlan({ ...own, profile: { ...profile, bySession: false, week } }, 'Slept badly.', [], now);
  expect(p.days).toHaveLength(7);
  expect(p.days[0]).toEqual({ date: '2026-12-30', card: 'push@2026-12-30', done: false });
  expect(p.cards.find((c) => c.id === 'push@2026-12-30')!.items).toHaveLength(1);
  expect(p.cards.find((c) => c.id === 'push')!.items).toHaveLength(4);
  expect(p.easier).toEqual({ date: '2026-12-30', text: 'Slept badly.' });
});

it('puts a watch workout in History once, and leaves Apple Health to the watch', async () => {
  const inbox = [{ file: '1', json: fromWatch() }, { file: '2', json: fromWatch({ effort: 8 }) }];
  const cleared: string[] = [];
  const link = { inbox: async () => inbox, clear: async (f: string[]) => void cleared.push(...f) };
  await collect(link);
  await collect(link);
  const { workouts, received } = useStore.getState();
  expect(workouts.map((w) => w.id)).toEqual(['w1', 'old']);
  expect(workouts[0]).toMatchObject({ effort: 8, routineId: 'pull' });
  expect(received).toEqual(['w1']);
  expect(cleared).toEqual(['1', '2', '1', '2']);
  expect(mockSaved).toEqual([]);
  expect(roundOf(useStore.getState() as never, workouts).next).toBeNull();
});

it('saves it to Apple Health from the phone when the watch could not', async () => {
  await collect({ inbox: async () => [{ file: '1', json: fromWatch({ inHealth: false }) }], clear: async () => undefined });
  await new Promise((r) => setTimeout(r, 5));
  expect(mockSaved).toEqual(['w1']);
});

it('keeps a workout deleted here deleted', async () => {
  const link = { inbox: async () => [{ file: '1', json: fromWatch({ effort: 5 }) }], clear: async () => undefined };
  await collect(link);
  useStore.getState().deleteWorkout('w1');
  await collect(link);
  expect(useStore.getState().workouts[0].deletedAt).toBeTruthy();
});

it('turns away anything broken', () => {
  for (const bad of ['', 'null', '[]', '{}', fromWatch({ finishedAt: 5 }), fromWatch({ exercises: [{ exerciseId: 'plank' }] }), fromWatch({ exercises: [{ exerciseId: 'plank', sets: [{ id: 's', kg: -1, reps: 5 }] }] })]) expect(readFromWatch(bad)).toBeNull();
  expect(readFromWatch(fromWatch({ exercises: [{ exerciseId: 'gone', sets: [] }] }))!.workout.exercises).toEqual([]);
  // The backup only sends edits newer than its last run.
  expect(readFromWatch(fromWatch(), Date.now())!.workout.updatedAt).toBeGreaterThan(Date.now() - 1000);
});

// The watch app's own tests read and write the same files (tests/watch).
const fixture = (name: string) => join(__dirname, 'watch/Tests/WatchCoreTests/Fixtures', `${name}.json`);

it('reads what the watch is doing, and forgets it after some hours', () => {
  const live = readLive(readFileSync(fixture('live'), 'utf8'), now + 60_000)!;
  expect(live).toMatchObject({ id: 'w1', title: 'Push day', startedAt: now, pausedMs: 30_000, pausedAt: null, resting: true, just: false, at: 0 });
  expect(live.rows.map((r) => `${r.exerciseId} ${r.done}/${r.of}`)).toEqual(['bench-press 1/3', 'plank 0/2']);
  // From a watch app older than this one.
  expect(readLive(JSON.stringify({ id: 'w', title: 'Push day', startedAt: now }), now + 60_000)).toEqual({ id: 'w', title: 'Push day', startedAt: now, pausedMs: 0, pausedAt: null, resting: false, just: false, at: null, rows: [], workout: null, holdFrom: null, restFrom: null, restUntil: null });
  expect(readLive(readFileSync(fixture('live'), 'utf8'), now + 7 * 3_600_000)).toBeNull();
  expect(readLive('null', now)).toBeNull();
  expect(easierLine(['4 h 50 min of sleep last night, and your usual is 7 h.'])).toBe('4 h 50 min of sleep last night. Go lighter if you need to.');
});

describe('using the phone instead', () => {
  const sets = (...done: boolean[]) => done.map((d, i) => ({ id: `s${i}`, kg: 0, reps: 2700, done: d, oldKg: false, oldReps: true }));
  const from = (more: object, e = 'exercise-bike', done = [false]) =>
    readLive(JSON.stringify({ id: 'spin', title: 'Spin', startedAt: Date.now() - 1_800_000, pausedMs: 0, resting: false, just: false, at: 0, rows: [{ e, done: 0, of: done.length }], workout: { id: 'spin', title: 'Spin', place: 'gym', startedAt: Date.now() - 1_800_000, routineId: 'pull', restSeconds: 60, exercises: [{ exerciseId: e, targetReps: 2700, sets: sets(...done) }] }, ...more }))!;
  beforeEach(() => useStore.setState({ active: null, running: null, restEndsAt: null, taken: null, profile, routines: [push, pull], workouts: [done], received: [] }));

  it('keeps a paused ride paused, and goes on with the clock where it stood', () => {
    const now = Date.now();
    useStore.getState().takeOver(from({ pausedAt: now - 600_000, holdFrom: now - 1_500_000 }));
    expect(useStore.getState()).toMatchObject({ pausedAt: now - 600_000, active: { pausedMs: 0 } });
    useStore.getState().resume();
    const s = useStore.getState();
    expect(s.pausedAt).toBeNull();
    expect(s.active).toMatchObject({ id: 'spin', title: 'Spin', routineId: 'pull', finishedAt: null });
    // 15 minutes ridden, then 10 minutes of pause that don't count.
    expect(Math.round((Date.now() - s.running!.startedAt) / 1000)).toBe(900);
    expect(Math.round(s.active!.pausedMs! / 1000)).toBe(600);
    expect(s.running!.setId).toBe('s0');
    expect(watchPlan({ profile, routines: [push, pull], workouts: [] }, null, [], now, s.taken).taken).toBe('spin');
  });

  it('keeps the sets done and the rest', () => {
    const now = Date.now();
    useStore.getState().takeOver(from({ resting: true, restFrom: now - 20_000, restUntil: now + 40_000 }, 'one-arm-row', [true, false]));
    const s = useStore.getState();
    expect(s.active!.exercises[0].sets.map((x) => x.done)).toEqual([true, false]);
    expect(s.active!.exercises[0].sets[1].old).toEqual({ kg: false, reps: true });
    expect(s.restEndsAt).toBe(now + 40_000);
    expect(s.running).toBeNull();
  });

  it('keeps what was left of a rest that was paused', () => {
    const now = Date.now();
    useStore.getState().takeOver(from({ resting: true, pausedAt: now - 300_000, restFrom: now - 320_000, restUntil: now - 260_000 }, 'one-arm-row', [true, false]));
    useStore.getState().resume();
    expect(Math.round((useStore.getState().restEndsAt! - Date.now()) / 1000)).toBe(40);
  });

  it('never replaces a workout on the phone', () => {
    useStore.getState().takeOver(from({}));
    useStore.getState().takeOver({ ...from({}), id: 'other' });
    expect(useStore.getState().taken).toBe('spin');
  });

  it('saves it once when the watch ended it as well', async () => {
    useStore.getState().takeOver(from({}));
    const cleared: string[] = [];
    const link = { inbox: async () => [{ file: '1', json: fromWatch({ id: 'spin', startedAt: Date.now() - 1_800_000, finishedAt: Date.now() }) }], clear: async (f: string[]) => void cleared.push(...f) };
    await collect(link);
    expect(cleared).toEqual([]);
    useStore.getState().finish('all');
    await collect(link);
    expect(cleared).toEqual(['1']);
    expect(useStore.getState().workouts.filter((w) => w.id === 'spin')).toHaveLength(1);
    expect(useStore.getState().workouts.find((w) => w.id === 'spin')!.exercises[0].exerciseId).toBe('exercise-bike');
  });
});

it('sends the voice for the rest, and none when it is off', () => {
  const voice = (change: Partial<Profile>) => watchPlan({ ...own, profile: { ...profile, ...change } }, null, [], now).voice;
  expect(voice({})).toBe('amelia');
  expect(voice({ restVoice: 'archer' })).toBe('archer');
  expect(voice({ muteRest: true })).toBeUndefined();
  // The watch app carries its own copies.
  const files = VOICES.flatMap((v) => [`rest_${v.id}_next.m4a`, `rest_${v.id}_ten.m4a`]);
  expect(readdirSync(join(__dirname, '../targets/watch/voice')).sort()).toEqual(files.sort());
});

it('sends a plan the watch app can read', () => {
  const plan = `${JSON.stringify(watchPlan(own, 'Slept badly. Go lighter if you need to.', ['old'], now), null, 1)}\n`;
  // After a change on purpose: UPDATE_WATCH=1 npx jest tests/watch.test.ts
  if (process.env.UPDATE_WATCH) writeFileSync(fixture('plan'), plan);
  expect(readFileSync(fixture('plan'), 'utf8')).toBe(plan);
});

it('reads a workout the watch app wrote', () => {
  const got = readFromWatch(readFileSync(fixture('workout'), 'utf8'), now + 86_400_000)!;
  expect(got).toMatchObject({ inHealth: true, workout: { id: '0b1d', effort: 5, pausedMs: 60_000, restSeconds: 90, routineId: 'push' } });
  expect(got.workout.exercises[0].sets[1]).toEqual({ id: 'b', kg: 62.5, reps: 8, rpe: null, done: false });
  expect(got.workout.exercises[1].group).toBe(1);
  expect(Math.round(minutesOf(got.workout))).toBe(25);
});

it('has a small picture for every exercise with a clip', () => {
  const have = new Set(readdirSync(join(__dirname, '../targets/watch/pictures')));
  expect(EXERCISES.filter((e) => MEDIA[e.id]).flatMap((e) => ['male', 'female'].map((b) => `${e.id}-${b}.jpg`)).filter((f) => !have.has(f))).toEqual([]);
  expect(have).toContain('own-exercise-male.jpg');
});
