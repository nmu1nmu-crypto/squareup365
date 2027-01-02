import { EXERCISES, getExercise } from '@/data/exercises';
import { amount, bestLabel, countLabel, dose, loadLabel } from '@/lib/format';
import { personalBests, weekSummary } from '@/lib/progress';
import { PRESETS } from '@/lib/setup';
import { listText, longLink, pack, readShared } from '@/lib/share';
import { buildSession, recentSets } from '@/lib/trainer';
import { buildPlan, estimateMinutes, monthStats, opening, startSets, suggest, targetReps, timedReps, validateCoachPlan } from '@/lib/training';
import type { Profile, SetEntry, Workout } from '@/lib/types';

const message = (r: Parameters<typeof pack>[0], custom: Parameters<typeof pack>[1]) => listText(r, longLink(pack(r, custom)));

const plank = getExercise('plank')!;
const run = getExercise('treadmill-run')!;
const side = getExercise('side-plank')!;
const bird = getExercise('bird-dog')!;
let n = 0;
const set = (reps: number, done = true): SetEntry => ({ id: `${n++}`, kg: 0, reps, rpe: 8, done });
const log = (when: string, exerciseId: string, targetReps: number, sets: SetEntry[]): Workout => {
  const at = new Date(when).getTime();
  return { id: when + exerciseId, title: 'Core', place: 'gym', startedAt: at - 3600e3, finishedAt: at, updatedAt: at, exercises: [{ exerciseId, targetReps, sets }] };
};

describe('timed exercises', () => {
  it('start with a time, not reps, and carry no weight', () => {
    for (const e of EXERCISES.filter((x) => x.timed)) expect(e).toMatchObject({ load: 'bodyweight', startKg: 0, target: expect.any(Number) });
    expect(['plank', 'superman', 'side-plank', 'childs-pose'].map((id) => targetReps(getExercise(id)!, { goal: 'strength' }))).toEqual([60, 30, 30, 15]);
    expect([startSets(run), startSets(plank), startSets(bird), startSets(getExercise('calf-stretch')!)]).toEqual([1, 3, 2, 1]);
  });
  it('read as time', () => {
    expect([dose(plank, 3, 30), dose(run, 1, 600), dose(bird, 2, 6), amount(plank, 90), amount(bird, 6)]).toEqual(['3 × 30 s', '1 × 10 min', '2 × 6', '1:30 min', '6 reps']);
    expect(loadLabel(run, 0, 'kg')).toBe('Steady pace');
  });
  it('get longer step by step, up to a limit', () => {
    expect(suggest(plank, 30, [])).toMatchObject({ reps: 30, change: 'first' });
    expect(suggest(plank, 30, [log('2026-12-10', 'plank', 30, [set(32), set(30)])])).toMatchObject({ kg: 0, reps: 35, change: 'up' });
    expect(suggest(plank, 30, [log('2026-12-10', 'plank', 40, [set(40), set(31)])])).toMatchObject({ reps: 40, change: 'hold' });
    expect(suggest(plank, 30, [log('2026-12-10', 'plank', 60, [set(60)])])).toMatchObject({ reps: 60, change: 'hold' });
    expect(suggest(run, 600, [log('2026-12-10', 'treadmill-run', 600, [set(600)])])).toMatchObject({ reps: 660, change: 'up' });
  });
  it('open at the full time again after a set that was cut short', () => {
    const open = (...reps: number[]) => opening(plank, { sets: 3, reps: 60 }, [log('2026-12-10', 'plank', 60, reps.map((r) => set(r)))], { place: 'gym' }).sets.map((s) => [s.reps, s.old?.reps]);
    expect(open(3, 2, 2)).toEqual([[60, false], [60, false], [60, false]]);
    // An honest shorter hold is still last time's number.
    expect(open(60, 45, 29)).toEqual([[60, true], [45, true], [60, false]]);
  });
  it('build up in small steps when done in rounds', () => {
    const ropes = getExercise('battle-ropes')!;
    expect(startSets(ropes)).toBe(3);
    expect(loadLabel(ropes, 0, 'kg')).toBe('Short rounds');
    expect(suggest(ropes, 30, [log('2026-12-10', 'battle-ropes', 30, [set(30)])])).toMatchObject({ reps: 40, change: 'up' });
  });
  it('log what the timer measured, split between two sides', () => {
    expect(timedReps(plank, 0, 31_600)).toBe(32);
    expect(timedReps(side, 0, 24_000)).toBe(12);
    expect(timedReps(plank, 0, 5 * 3600e3)).toBe(900);
  });
  it('count as time, never as reps', () => {
    const past = [log('2026-12-22T10:00', 'plank', 30, [set(45)]), log('2026-12-21T10:00', 'plank', 30, [set(30)])];
    const [best] = personalBests(past);
    expect(best).toMatchObject({ kind: 'time', value: 45 });
    expect(bestLabel(best, 'kg')).toBe('45 s');
    expect(weekSummary(past, new Date('2026-12-23T10:00').getTime())).toMatchObject({ sets: 2, reps: 0 });
    expect(estimateMinutes([{ exerciseId: 'treadmill-run', sets: 1, reps: 1800 }])).toBeGreaterThanOrEqual(30);
  });
  it('survive being shared', () => {
    const items = [{ exerciseId: 'treadmill-run', sets: 1, reps: 1200 }, { exerciseId: 'crunch', sets: 3, reps: 12 }];
    const text = message({ title: 'Mix', items, restSeconds: 60 }, []);
    expect(text).toContain('Treadmill run: 1 × 20 min');
    expect(readShared(text)!.items).toEqual(items);
  });
});

it('counts short rounds in seconds and long cardio in minutes', () => {
  for (const id of ['jumping-jack', 'high-knees', 'butt-kicks', 'skater', 'jump-rope', 'battle-ropes']) expect(countLabel(getExercise(id)!)).toBe('Seconds');
  expect(countLabel(run)).toBe('Minutes');
});

describe('the back extension bench', () => {
  const bench = getExercise('hyperextension')!;
  const done = (kg: number): Workout => log('2026-12-10', 'hyperextension', 10, [{ ...set(10), kg }]);
  it('starts at 0 kg and keeps the plate you held, whatever dumbbells you own', () => {
    const setup = { place: 'gym' as const, dumbbells: { gym: [4, 8] } };
    const kg = (past: Workout[]) => opening(bench, { sets: 3, reps: 10 }, past, setup).sets.map((s) => s.kg);
    expect(kg([])).toEqual([0, 0, 0]);
    expect(kg([done(0)])).toEqual([0, 0, 0]);
    expect(kg([done(15)])).toEqual([15, 15, 15]);
    expect(loadLabel(bench, 0, 'kg')).toBe('Bodyweight');
  });
});

describe('back care', () => {
  const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 5, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 0 };
  it('has its own section of ten or more floor exercises', () => {
    expect(EXERCISES.filter((e) => e.backCare).map((e) => e.id).sort()).toEqual(['back-extension', 'bear-plank', 'bird-dog', 'cat-cow', 'curl-up', 'dead-bug', 'glute-bridge', 'knee-rolls', 'knee-to-chest', 'pelvic-tilt', 'plank', 'side-plank', 'superman']);
    for (const e of EXERCISES.filter((x) => x.backCare)) expect(e.needs).toEqual([]);
  });
  it('is never put into a plan or a GymPal session for you, and neither are cardio and stretches', () => {
    const manual = new Set(EXERCISES.filter((e) => e.manual).map((e) => e.id));
    for (const e of EXERCISES.filter((x) => x.timed === 'cardio' || x.stretch)) expect(manual).toContain(e.id);
    expect(manual.size).toBe(59);
    for (const { place, kit } of PRESETS)
      for (const daysPerWeek of [2, 3, 4, 5] as const)
        for (const s of buildPlan({ goal: 'endurance', place, daysPerWeek, equipment: { [place]: kit } }).sessions) for (const i of s.items) expect(manual).not.toContain(i.exerciseId);
    for (const i of buildSession({ parts: ['core', 'back', 'quads'], minutes: 90, energy: 'high' }, profile, [])!.items) expect(manual).not.toContain(i.exerciseId);
    const items = ['push-up', 'plank', 'crunch', 'bird-dog'].map((exerciseId) => ({ exerciseId, sets: 3, reps: 10 }));
    const checked = validateCoachPlan({ sessions: [{ title: 'A', items }, { title: 'B', items }] }, { goal: 'muscle', place: 'gym', daysPerWeek: 2 })!;
    expect(checked.sessions[0].items).toEqual([{ exerciseId: 'push-up', sets: 3, reps: 10 }, { exerciseId: 'plank', sets: 3, reps: 60 }, { exerciseId: 'crunch', sets: 3, reps: 10 }]);
  });
  it('never pushes for more', () => {
    expect(suggest(bird, 6, [log('2026-12-10', 'bird-dog', 6, [set(9), set(9)])])).toMatchObject({ reps: 6, change: 'hold' });
  });
});

describe('stretch and mobility', () => {
  const stretches = EXERCISES.filter((e) => e.stretch);
  it('has moving ones for before training and timed holds for after', () => {
    expect(stretches).toHaveLength(27);
    for (const e of stretches.filter((x) => x.stretch === 'after')) expect(e).toMatchObject({ timed: 'hold', target: e.id === 'childs-pose' ? 15 : 30, needs: [] });
    expect(stretches.filter((e) => e.stretch === 'before').map((e) => e.id).sort()).toEqual(['adductor-rock-back', 'ankle-circles', 'ankle-rock', 'arm-circles', 'foam-roll-quads', 'hip-circles', 'hip-switch', 'leg-swings', 'open-book', 'shoulder-circles', 'thread-the-needle', 'wall-slide', 'worlds-greatest']);
  });
  it('never pushes for more, sets records or counts as training the muscle', () => {
    const past = [log('2026-12-22T10:00', 'calf-stretch', 30, [set(60)]), log('2026-12-21T10:00', 'calf-stretch', 30, [set(30)])];
    expect(suggest(getExercise('calf-stretch')!, 30, past)).toMatchObject({ reps: 30, change: 'hold' });
    expect(personalBests(past)).toEqual([]);
    expect(monthStats(past, 2026, 11)).toMatchObject({ count: 2, parts: [] });
    expect(recentSets(past, new Date('2026-12-23T10:00').getTime()).calves).toBe(0);
    expect(weekSummary(past, new Date('2026-12-23T10:00').getTime()).trained).toEqual([]);
  });
});
