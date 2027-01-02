import { getExercise } from '@/data/exercises';
import { countLabel, loadLabel, shortRounds } from '@/lib/format';
import { goalOf, GOALS } from '@/lib/options';
import { restWords } from '@/lib/routine';
import { DEFAULT_REST } from '@/lib/setup';
import { buildSession, readRequest } from '@/lib/trainer';
import { buildPlan, estimateMinutes, suggest, targetReps, validateCoachPlan } from '@/lib/training';
import type { Profile, SetEntry, Workout } from '@/lib/types';
import { applyPlan, settle } from '@/lib/week';

const profile: Profile = { body: 'male', theme: 'ember', unit: 'kg', goal: 'muscle', place: 'gym', daysPerWeek: 3, updatedAt: 1 };
const ex = (id: string) => getExercise(id)!;
const isCardio = (id: string) => ex(id).timed === 'cardio';
const log = (exerciseId: string, targetReps: number, kg: number, sets = 3, rpe = 8): Workout => {
  const done = Array.from({ length: sets }, (_, i): SetEntry => ({ id: `${i}`, kg, reps: targetReps, rpe, done: true }));
  const at = Date.now() - 86_400_000;
  return { id: 'w', title: '', place: 'gym', startedAt: at, finishedAt: at, updatedAt: at, exercises: [{ exerciseId, targetReps, sets: done }] };
};

describe('the four goals', () => {
  it('have a name, a promise and numbers each', () => {
    expect(GOALS.map((g) => g.label)).toEqual(['Strength', 'Muscle', 'Endurance', 'HIIT']);
    for (const g of GOALS) expect(goalOf(g.value)).toBe(g);
  });
  it('set the reps', () => {
    const reps = (id: string, goal: Profile['goal'], experience?: Profile['experience']) => targetReps(ex(id), { goal, experience });
    expect([reps('bench-press', 'strength'), reps('bench-press', 'strength', 'new'), reps('bench-press', 'muscle'), reps('machine-chest-press', 'endurance'), reps('bench-press', 'hiit')]).toEqual([6, 8, 10, 15, 10]);
    // Raises stay at 10 or more, hard bodyweight moves stay low and timed ones keep their time.
    expect([reps('lateral-raise', 'strength'), reps('pull-up', 'endurance'), reps('bodyweight-squat', 'endurance'), reps('plank', 'endurance')]).toEqual([10, 6, 15, 60]);
    // The back extension bench starts without a weight, so it stays at 10 or more too.
    expect([reps('hyperextension', 'strength'), reps('hyperextension', 'endurance')]).toEqual([10, 15]);
  });
  it('turn an old "fitness" profile into Endurance and leave its week alone', () => {
    const old = { ...profile, goal: 'fitness' as Profile['goal'] };
    const week = { ...settle({ profile, routines: [] }, buildPlan(profile)) };
    const next = settle({ profile: { ...week.profile, goal: old.goal }, routines: week.routines }, null);
    expect(next.profile.goal).toBe('endurance');
    expect(next.profile.week).toEqual(week.profile.week);
    expect(next.routines).toBe(week.routines);
    expect(settle({ profile: old, routines: [] }, null).profile.goal).toBe('endurance');
  });
});

describe('a planned week', () => {
  const week = (goal: Profile['goal'], daysPerWeek: Profile['daysPerWeek'], minutes = 45) => buildPlan({ goal, place: 'gym', daysPerWeek, minutes }).sessions;
  it('rests for as long as the goal needs, and passes that on to the routines', () => {
    expect([week('strength', 3)[0].restSeconds, week('strength', 3, 30)[0].restSeconds, week('muscle', 3)[0].restSeconds, week('endurance', 3)[0].restSeconds]).toEqual([150, 120, undefined, 45]);
    const rests = (goal: Profile['goal']) => applyPlan({ profile, routines: [] }, week(goal, 3), [1, 3, 5], 'setup').routines.map((r) => r.restSeconds);
    expect(new Set(rests('strength'))).toEqual(new Set([150]));
    expect(new Set(rests('muscle'))).toEqual(new Set([DEFAULT_REST]));
  });
  it('ends with intervals for HIIT, on three days at most and never two in a row', () => {
    for (const days of [2, 3, 4, 5] as const) {
      const cardio = week('hiit', days).map((s) => s.items.filter((i) => isCardio(i.exerciseId)));
      expect(cardio.map((c) => c.length)).toEqual({ 2: [1, 1], 3: [1, 1, 1], 4: [1, 0, 1, 0], 5: [1, 0, 1, 0, 1] }[days]);
      for (const s of week('hiit', days)) for (const i of s.items.slice(0, -1)) expect(isCardio(i.exerciseId)).toBe(false);
      for (const c of cardio.flat()) expect(c.reps).toBeLessThanOrEqual(60);
    }
  });
  it('keeps heavy barbell lifts out of long sets, and bodyweight moves out of heavy ones, when there is a choice', () => {
    const loads = (goal: Profile['goal']) => week(goal, 3).flatMap((s) => s.items).map((i) => ex(i.exerciseId)).filter((e) => !e.small);
    expect(loads('endurance').filter((e) => e.load === 'barbell')).toEqual([]);
    expect(loads('strength').filter((e) => ['chest', 'quads', 'glutes'].includes(e.bodyPart) && e.load === 'bodyweight')).toEqual([]);
  });
  it('gets the same intervals and rest when the AI writes it', () => {
    const items = ['bench-press', 'lat-pulldown', 'leg-press'].map((exerciseId) => ({ exerciseId, sets: 2, reps: 10 }));
    const plan = validateCoachPlan({ sessions: [{ title: 'A', items }, { title: 'B', items }] }, { goal: 'hiit', place: 'gym', daysPerWeek: 2, minutes: 45 })!;
    for (const s of plan.sessions) {
      expect(isCardio(s.items.at(-1)!.exerciseId)).toBe(true);
      expect(s.restSeconds).toBe(60);
      expect(estimateMinutes(s.items, s.restSeconds)).toBeLessThanOrEqual(45);
    }
  });
});

describe('GymPal', () => {
  const ask = { parts: ['chest', 'quads', 'back'] as const, minutes: 45, energy: 'normal' as const };
  const session = (goal?: Profile['goal'], p = profile, minutes = 45) => buildSession({ ...ask, parts: [...ask.parts], minutes, goal }, p, [])!;
  it('uses the goal in the profile unless today has its own', () => {
    expect(session().restSeconds).toBe(DEFAULT_REST);
    expect(session(undefined, { ...profile, goal: 'strength' }).restSeconds).toBe(150);
    expect(session('endurance').restSeconds).toBe(45);
    expect(session('endurance').items[0].reps).toBe(15);
  });
  it('makes intervals for HIIT that fit the time and suit the person', () => {
    for (const place of ['gym', 'home', 'travel'] as const)
      for (const experience of ['new', 'some'] as const)
        for (const minutes of [10, 15, 30, 60]) {
          const s = session('hiit', { ...profile, place, experience }, minutes);
          expect(s.items.length).toBeGreaterThan(0);
          expect(s.minutes).toBeLessThanOrEqual(Math.min(30, minutes));
          for (const i of s.items) {
            // Mountain climbers count as a timed floor move, not as cardio.
            expect(ex(i.exerciseId).timed).toBeTruthy();
            expect(s.restSeconds).toBeGreaterThanOrEqual(i.reps);
            if (experience === 'new') expect(ex(i.exerciseId).level).toBe('Beginner');
          }
        }
    expect(session('hiit', profile, 60).note).toContain('30 minutes is plenty');
    expect(buildSession({ parts: [], minutes: 30, energy: 'normal', goal: 'hiit' }, profile, [])).toBeNull();
  });
  it('hears a goal in a sentence', () => {
    const goal = (s: string) => readRequest(s).goal;
    expect([goal('20 minutes of HIIT'), goal('heavy legs'), goal('stamina, upper body'), goal('build muscle at home'), goal('30 minutes, chest'), goal('legs, no cardio')]).toEqual(['hiit', 'strength', 'endurance', 'muscle', undefined, undefined]);
    expect(readRequest('heavy legs').parts).toEqual(['quads', 'glutes', 'calves']);
  });
});

describe('what to lift after changing goal', () => {
  it('goes lighter for longer sets', () => {
    const next = suggest(ex('bench-press'), 15, [log('bench-press', 6, 80)]);
    expect(next).toMatchObject({ kg: 62.5, reps: 15, change: 'hold' });
  });
  it('never jumps up on a guess for shorter sets', () => {
    expect(suggest(ex('bench-press'), 6, [log('bench-press', 15, 50)])).toMatchObject({ kg: 50, reps: 6, change: 'hold' });
  });
  it('goes back to the last weight for sets of that length', () => {
    const heavy = log('bench-press', 6, 80);
    const light = { ...log('bench-press', 15, 50), id: 'x', finishedAt: Date.now() - 1000 };
    expect(suggest(ex('bench-press'), 6, [heavy, light]).kg).toBeGreaterThanOrEqual(80);
  });
  it('stays above an empty bar and says why', () => {
    const next = suggest(ex('bench-press'), 15, [log('bench-press', 6, 20)]);
    expect(next.kg).toBe(20);
    expect(next.reason).not.toContain('Lighter');
  });
});

describe('intervals on a machine', () => {
  const bike = ex('exercise-bike');
  it('keep their length and get harder by going faster, while steady cardio gets longer', () => {
    expect(suggest(bike, 30, [log('exercise-bike', 30, 0, 8, 6)])).toMatchObject({ reps: 30, change: 'hold' });
    expect(suggest(bike, bike.target!, [log('exercise-bike', bike.target!, 0, 1, 6)]).reps).toBeGreaterThan(bike.target!);
  });
  it('are set in seconds', () => {
    expect([shortRounds(bike, 8, 30), shortRounds(bike, 1, 600), shortRounds(ex('treadmill-run'), 4, 240)]).toEqual([true, false, false]);
    expect([countLabel(bike, true), countLabel(bike)]).toEqual(['Seconds', 'Minutes']);
    expect([loadLabel(bike, 0, 'kg', 8), loadLabel(bike, 0, 'kg')]).toEqual(['Hard rounds', 'Steady pace']);
  });
  it('read well as rest', () => expect([45, 90, 120, 150, 180].map(restWords)).toEqual(['45 seconds', '90 seconds', '2 minutes', '2 and a half minutes', '3 minutes']));
});
