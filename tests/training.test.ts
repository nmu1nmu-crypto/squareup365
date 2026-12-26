import type { Kit } from '@/data/equipment';
import { EXERCISES, getExercise } from '@/data/exercises';
import { dose, fromUnit, loadLabel, weightNumber } from '@/lib/format';
import { isLocked } from '@/lib/premium';
import { fits, type Setup } from '@/lib/setup';
import { mergeWorkouts } from '@/lib/sync';
import { buildSession } from '@/lib/trainer';
import { BIG, buildPlan, daysTrainedInYear, estimateMinutes, monthStats, oneRepMax, outdated, setsByPart, startWorkout, suggest, validateCoachPlan, weekStreak, workoutVolume } from '@/lib/training';
import type { SetEntry, Workout } from '@/lib/types';

const press = getExercise('incline-press')!;
const set = (kg: number, reps: number, rpe: number | null = 8, done = true): SetEntry => ({ id: `${Math.random()}`, kg, reps, rpe, done });
const log = (when: string, exerciseId: string, targetReps: number, sets: SetEntry[], extra: Partial<Workout> = {}): Workout => {
  const at = new Date(when).getTime();
  return { id: when + exerciseId, title: 'Push', place: 'gym', startedAt: at - 3600e3, finishedAt: at, updatedAt: at, exercises: [{ exerciseId, targetReps, sets }], ...extra };
};

describe('library', () => {
  it('has at least two exercises for each body part, with unique ids', () => {
    const counts: Record<string, number> = {};
    for (const e of EXERCISES) counts[e.bodyPart] = (counts[e.bodyPart] ?? 0) + 1;
    expect(Object.keys(counts)).toHaveLength(9);
    expect(Math.min(...Object.values(counts))).toBeGreaterThanOrEqual(2);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
  });
});

describe('plan', () => {
  it.each(['strength', 'muscle', 'endurance', 'hiit'] as const)('fits every place and day count for %s', (goal) => {
    for (const place of ['gym', 'home', 'travel'] as const)
      for (const daysPerWeek of [2, 3, 4, 5] as const) {
        const plan = buildPlan({ goal, place, daysPerWeek });
        expect(plan.sessions).toHaveLength(daysPerWeek);
        for (const s of plan.sessions) {
          expect(s.items.length).toBeGreaterThanOrEqual(4);
          expect(new Set(s.items.map((i) => i.exerciseId)).size).toBe(s.items.length);
          for (const i of s.items) expect(fits(getExercise(i.exerciseId)!, { place })).toBe(true);
          expect(estimateMinutes(s.items, s.restSeconds)).toBeLessThanOrEqual(60);
        }
      }
  });
  it('uses the whole gym library in a 3-day week', () => {
    const ids = buildPlan({ goal: 'muscle', place: 'gym', daysPerWeek: 3 }).sessions.flatMap((s) => s.items.map((i) => i.exerciseId));
    expect(new Set(ids).size).toBeGreaterThanOrEqual(14);
  });
  it('trains every big muscle at least twice a week, without piling sets on one', () => {
    for (const goal of ['strength', 'muscle', 'endurance', 'hiit'] as const)
      for (const place of ['gym', 'home'] as const)
        for (const experience of ['new', 'some', 'experienced'] as const)
          for (const daysPerWeek of [2, 3, 4, 5] as const)
            for (const minutes of [undefined, 30, 45, 60]) {
              const { sessions } = buildPlan({ goal, place, experience, daysPerWeek, minutes });
              for (const part of BIG) expect(sessions.filter((s) => s.items.some((i) => getExercise(i.exerciseId)!.bodyPart === part)).length).toBeGreaterThanOrEqual(2);
              // Rounds of cardio aren't sets of lifting.
              const sets = setsByPart(sessions.flatMap((s) => s.items).filter((i) => getExercise(i.exerciseId)!.timed !== 'cardio'));
              for (const part of BIG) expect(sets[part]).toBeLessThanOrEqual(26);
            }
  });
  it('keeps raises, curls and calf work out of heavy low reps', () => {
    const items = buildPlan({ goal: 'strength', place: 'gym', daysPerWeek: 4 }).sessions.flatMap((s) => s.items);
    for (const i of items) expect(i.reps).toBeGreaterThanOrEqual(getExercise(i.exerciseId)!.small ? 10 : 6);
    expect(items.some((i) => i.reps === 6)).toBe(true);
  });
  it('makes plans from older rules again, but leaves a week the AI wrote', () => {
    const plan = buildPlan({ goal: 'muscle', place: 'gym', daysPerWeek: 3 });
    expect(outdated(plan)).toBe(false);
    expect(outdated({ ...plan, rules: undefined })).toBe(true);
    expect(outdated({ ...plan, source: 'coach', rules: undefined })).toBe(false);
    expect(outdated(null)).toBe(true);
  });
});

describe('choosing exercises by themselves', () => {
  const ids = (p: Parameters<typeof buildPlan>[0]) => buildPlan(p).sessions.map((s) => s.items.map((i) => i.exerciseId));
  const travel = { goal: 'muscle', place: 'travel', daysPerWeek: 3 } as const;

  it('trains the back and biceps with no equipment at all', () => {
    for (const daysPerWeek of [2, 3, 4, 5] as const) {
      const week = ids({ ...travel, daysPerWeek }).flat();
      expect(week).toContain('y-raise');
      expect(week).toContain('towel-curl');
    }
    const profile = { ...travel, experience: 'some' } as unknown as Parameters<typeof buildSession>[1];
    const session = buildSession({ parts: ['back', 'biceps'], minutes: 30, energy: 'normal' }, profile, []);
    expect(session!.items.map((i) => i.exerciseId)).toEqual(expect.arrayContaining(['y-raise', 'towel-curl']));
  });
  it('leaves the towel out once there are real weights', () => {
    for (const place of ['gym', 'home'] as const) expect(ids({ ...travel, place }).flat()).not.toContain('towel-curl');
  });
  it('gives new people knee push-ups and everyone else full ones, never both', () => {
    for (const place of ['gym', 'home', 'travel'] as const) {
      expect(ids({ ...travel, place, experience: 'new' }).flat()).not.toContain('push-up');
      expect(ids({ ...travel, place, experience: 'some' }).flat()).not.toContain('knee-push-up');
    }
  });
  it('starts each big muscle group with a big lift when there is one', () => {
    for (const place of ['gym', 'home'] as const)
      for (const session of ids({ ...travel, place, daysPerWeek: 4 }))
        for (const part of BIG) {
          const first = session.map((id) => getExercise(id)!).find((e) => e.bodyPart === part);
          expect(first?.small).toBeFalsy();
        }
  });
  it('counts a farmer’s carry in steps, outside volume and one-rep maxes', () => {
    const carry = getExercise('farmers-carry')!;
    const walked = log('2026-12-01', carry.id, 30, [set(20, 10)]);
    expect(dose(carry, 3, 30)).toBe('3 × 30 steps');
    expect(workoutVolume(walked)).toBe(0);
    expect(monthStats([walked], 2026, 11).bestLift).toBeNull();
  });
});

describe('coach plan checks', () => {
  const p = { goal: 'muscle', place: 'home', daysPerWeek: 2 } as const;
  const items = ['push-up', 'goblet-squat', 'crunch'].map((exerciseId) => ({ exerciseId, sets: 3, reps: 10 }));
  it('drops unknown or unavailable exercises and clamps volume', () => {
    const plan = validateCoachPlan({ sessions: [{ title: 'A', note: '', items: [...items, { exerciseId: 'lat-pulldown', sets: 3, reps: 10 }, { exerciseId: 'nope', sets: 3, reps: 10 }] }, { title: 'B', note: '', items: items.map((i) => ({ ...i, sets: 50, reps: 500 })) }] }, p)!;
    expect(plan.sessions[0].items.map((i) => i.exerciseId)).toEqual(['push-up', 'goblet-squat', 'crunch']);
    expect(plan.sessions[1].items[0]).toMatchObject({ sets: 5, reps: 20 });
  });
  it.each([null, {}, { sessions: 'x' }, { sessions: [{ title: 'A', items }] }, { sessions: [{ title: 'A', items }, { title: 'B', items: items.slice(0, 1) }] }, { sessions: [null, null] }])('rejects %j', (raw) => {
    expect(validateCoachPlan(raw, p)).toBeNull();
  });
});

describe('progression', () => {
  const good = log('2026-12-10', 'incline-press', 10, [set(20, 10), set(20, 10), set(20, 11)]);
  it('starts light', () => expect(suggest(press, 10, [])).toMatchObject({ kg: 8, change: 'first' }));
  it('goes up after an easy full session', () => expect(suggest(press, 10, [good])).toMatchObject({ kg: 22, change: 'up' }));
  it('holds when it was hard or a set was missed', () => {
    expect(suggest(press, 10, [log('2026-12-10', 'incline-press', 10, [set(20, 10, 10)])])).toMatchObject({ kg: 20, change: 'hold' });
    expect(suggest(press, 10, [log('2026-12-10', 'incline-press', 10, [set(20, 10), set(20, 10, 8, false)])])).toMatchObject({ kg: 20, change: 'hold' });
  });
  it('drops after two misses in a row at one weight', () => {
    const miss = (d: string) => log(d, 'incline-press', 10, [set(20, 10), set(20, 7, 10)]);
    expect(suggest(press, 10, [miss('2026-12-10'), miss('2026-12-07')])).toMatchObject({ kg: 18, change: 'down' });
  });
  it('builds reps before a jump of more than 10%, and only then goes up', () => {
    const raise = getExercise('lateral-raise')!;
    const did = (target: number, reps = target, kg = 4) => log('2026-12-10', 'lateral-raise', target, [set(kg, reps)]);
    expect(suggest(raise, 10, [did(10)])).toMatchObject({ kg: 4, reps: 11, change: 'up' });
    expect(suggest(raise, 10, [did(16)])).toMatchObject({ kg: 5, reps: 10, change: 'up' });
    // Two misses while building extra reps isn't a reason to drop, as long as the target itself is met.
    expect(suggest(raise, 10, [did(14, 12), did(14, 12)])).toMatchObject({ kg: 4, reps: 14, change: 'hold' });
    expect(suggest(raise, 10, [did(14, 9), did(14, 9)])).toMatchObject({ kg: 3, change: 'down' });
  });
  it('adds reps to bodyweight work, up to 20', () => {
    const pushup = getExercise('push-up')!;
    expect(suggest(pushup, 10, [log('2026-12-10', 'push-up', 10, [set(0, 10)])])).toMatchObject({ reps: 11, kg: 0 });
    expect(suggest(pushup, 10, [log('2026-12-10', 'push-up', 20, [set(0, 20)])])).toMatchObject({ reps: 20, change: 'hold' });
  });
  it('ignores deleted workouts, and keeps gym weights through a trip', () => {
    const split = getExercise('split-squat')!;
    const gym = log('2026-12-01', 'split-squat', 10, [set(12, 10)]);
    const trip = log('2026-12-10', 'split-squat', 10, [set(0, 10)], { place: 'travel' });
    expect(suggest(split, 10, [trip, gym], { place: 'gym' })).toMatchObject({ kg: 12, reps: 11, change: 'up' });
    expect(suggest(split, 10, [trip, gym], { place: 'travel' }).kg).toBe(0);
    expect(suggest(press, 10, [{ ...good, deletedAt: 1 }]).change).toBe('first');
  });
  it('opens a first workout on a starting weight', () => {
    const w = startWorkout({ title: 'Push', items: [{ exerciseId: 'incline-press', sets: 3, reps: 10 }] }, { place: 'gym' }, []);
    expect(w.exercises[0].sets.map((s) => [s.kg, s.reps, s.done, s.old])).toEqual([[8, 10, false, undefined], [8, 10, false, undefined], [8, 10, false, undefined]]);
  });
});

describe('barbells, kettlebells and bands', () => {
  const at = (equipment: Setup['equipment'], dumbbells?: number[]): Setup => ({ place: 'gym', equipment, ...(dumbbells && { dumbbells: { gym: dumbbells } }) });
  const squat = getExercise('back-squat')!;
  const swing = getExercise('kettlebell-swing')!;
  it('keeps a weight without any dumbbells, and ignores the dumbbell list', () => {
    expect(suggest(squat, 6, [], at({ gym: ['barbell', 'squat-rack'] })).kg).toBe(30);
    expect(suggest(swing, 10, [], at({ gym: ['kettlebells'] })).kg).toBe(12);
    // Plates come in their own sizes too, whatever dumbbells you own.
    expect(suggest(getExercise('plate-front-raise')!, 10, [], at({ gym: ['plates', 'dumbbells'] }, [4, 6])).kg).toBe(5);
    // A dumbbell row can use a kettlebell instead, but the dumbbells you own come first.
    const row = getExercise('one-arm-row')!;
    expect(suggest(row, 10, [], at({ gym: ['kettlebells', 'bench'] }, [4, 6])).kg).toBe(row.startKg);
    expect(suggest(row, 10, [], at({ gym: ['dumbbells', 'kettlebells', 'bench'] }, [4, 6])).kg).toBe(6);
    expect(suggest(row, 10, [], at({ gym: ['bench'] })).kg).toBe(0);
    expect(suggest(swing, 10, [], at({ gym: ['kettlebells', 'dumbbells'] }, [4, 6])).kg).toBe(12);
  });
  it('knows a sandbag, medicine ball or landmine is not a dumbbell', () => {
    for (const [id, kit, kg] of [['sandbag-squat', 'sandbag', 10], ['russian-twist', 'medicine-ball', 4], ['landmine-press', 'landmine', 10]] as const) {
      expect(suggest(getExercise(id)!, 10, [], at({ gym: [kit] })).kg).toBe(kg);
      expect(suggest(getExercise(id)!, 10, [], at({ gym: [kit, 'dumbbells'] }, [2, 24])).kg).toBe(kg);
    }
  });
  it('lets curls go lighter than a full-size bar', () => {
    const miss = (d: string) => log(d, 'barbell-curl', 10, [set(20, 10), set(20, 6, 10)]);
    expect(suggest(getExercise('barbell-curl')!, 10, [miss('2026-12-10'), miss('2026-12-07')])).toMatchObject({ kg: 17.5, change: 'down' });
  });
  it('never goes below an empty bar', () => {
    const miss = (d: string) => log(d, 'back-squat', 10, [set(20, 10), set(20, 6, 10)]);
    expect(suggest(squat, 10, [miss('2026-12-10'), miss('2026-12-07')]).kg).toBe(20);
  });
  it('labels and adds up each kind of weight', () => {
    expect(loadLabel(squat, 60, 'kg')).toBe('60 kg');
    expect(loadLabel(getExercise('band-row')!, 0, 'kg')).toBe('Band');
    expect(workoutVolume(log('2026-12-10', 'back-squat', 10, [set(60, 10)]))).toBe(600);
  });
  it('only offers them where you have the kit', () => {
    const ids = (kit: Kit[]) => EXERCISES.filter((e) => fits(e, at({ gym: kit }))).map((e) => e.id);
    expect(ids(['bands'])).toEqual(expect.arrayContaining(['band-row', 'band-pull-apart']));
    expect(ids(['barbell'])).not.toContain('back-squat');
    expect(ids([])).not.toContain('leg-press');
  });
});

describe('stats', () => {
  it('counts both dumbbells and both sides, and skips unticked sets', () => {
    expect(workoutVolume(log('2026-12-10', 'incline-press', 10, [set(20, 10), set(20, 10, 8, false)]))).toBe(400);
    expect(workoutVolume(log('2026-12-10', 'one-arm-row', 10, [set(20, 10)]))).toBe(400);
    expect(workoutVolume(log('2026-12-10', 'split-squat', 10, [set(10, 10)]))).toBe(400);
    expect(workoutVolume(log('2026-12-10', 'goblet-squat', 10, [set(20, 10)]))).toBe(200);
  });
  it('estimates 1RM only from 12 reps or fewer', () => {
    expect(oneRepMax(100, 1)).toBe(100);
    expect(oneRepMax(90, 10)).toBeCloseTo(120);
    expect(oneRepMax(50, 15)).toBeNull();
  });
  it('summarises a month and compares January with December', () => {
    const list = [log('2027-01-05T10:00', 'incline-press', 10, [set(20, 10)]), log('2026-12-20T10:00', 'crunch', 10, [set(0, 10)])];
    const s = monthStats(list, 2027, 0);
    expect(s).toMatchObject({ count: 1, previousCount: 1, volume: 400 });
    expect(s.byDay).toHaveLength(31);
    expect(s.byDay[4]).toEqual({ volume: 400, trained: true });
    expect(s.parts).toEqual([{ part: 'chest', sets: 1 }, { part: 'shoulders', sets: 0.5 }, { part: 'triceps', sets: 0.5 }]);
  });
  it('counts training days once and streaks by week', () => {
    const now = new Date('2026-12-21T12:00').getTime(); // a Monday
    const list = ['2026-12-16T09:00', '2026-12-16T18:00', '2026-12-08T09:00', '2026-11-20T09:00'].map((d) => log(d, 'crunch', 10, [set(0, 10)]));
    expect(daysTrainedInYear(list, now)).toBe(3);
    expect(weekStreak(list, now)).toBe(2);
    expect(weekStreak([], now)).toBe(0);
  });
});

describe('premium hook', () => {
  it('leaves everything free while it is off, then gates by count or flag', () => {
    expect(isLocked(press, 15, 'free')).toBe(false);
    expect(isLocked(press, 4, 'free', { enabled: true, freeExercises: 5 })).toBe(false);
    expect(isLocked(press, 5, 'free', { enabled: true, freeExercises: 5 })).toBe(true);
    expect(isLocked(press, 5, 'premium', { enabled: true, freeExercises: 5 })).toBe(false);
    expect(isLocked({ ...press, premium: true }, 0, 'free', { enabled: true, freeExercises: null })).toBe(true);
  });
});

describe('units and sync', () => {
  it('round-trips pounds', () => {
    expect(weightNumber(fromUnit(45, 'lb'), 'lb')).toBe('45');
    expect(loadLabel(press, 22.5, 'kg')).toBe('22.5 kg each');
  });
  it('keeps the newer edit of each workout', () => {
    const a = log('2026-12-10', 'crunch', 10, []);
    const newer = { ...a, title: 'Edited', updatedAt: a.updatedAt + 1 };
    expect(mergeWorkouts([a], [newer])).toEqual([newer]);
    expect(mergeWorkouts([newer], [a])).toEqual([newer]);
  });
});
