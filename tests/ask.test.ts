import { EXERCISES, getExercise } from '@/data/exercises';
import { askContext, checkReview, checkedIn, healthFacts, madeLine, madeSummary, monthLater, problemWith, progressLine, standing, stillFits, typedCount, withChanges, type Asking } from '@/lib/ask';
import type { Aim } from '@/lib/ask-types';
import { coachContext } from '@/lib/coach';
import { everythingJson } from '@/lib/export';
import { MOVEMENTS, isLeftOut } from '@/lib/movements';
import { useStore } from '@/lib/store';
import { buildPlan } from '@/lib/training';
import type { Profile, Routine } from '@/lib/types';
import { REVIEW } from '../supabase/functions/coach/prompts';

const now = new Date('2026-12-28T12:00').getTime();
const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', experience: 'some', updatedAt: now };
const routine = (id: string, title: string, ...items: [string, number, number][]): Routine => ({ id, title, restSeconds: 90, updatedAt: now, items: items.map(([exerciseId, sets, reps]) => ({ exerciseId, sets, reps })) });
const full = routine('r-one', 'Full body NM', ['bench-press', 3, 10], ['back-squat', 3, 10], ['plank', 3, 30]);
const bike = routine('r-two', 'Jane Example’s bike', ['exercise-bike', 1, 1200]);
const state = { profile, routines: [full, bike], workouts: [] };
const asking: Asking = { kind: 'fat', words: '', start: 19, target: 16, routineIds: ['r-one', 'r-two'] };
const answer = (changes: object[]) => checkReview({ summary: 'Routine 1 suits you.', good: [], habits: [], ask: '', changes }, asking, state, now);
const change = (c: object) => ({ routine: 1, kind: 'swap', exerciseId: '', toId: '', sets: 0, reps: 0, restSeconds: 0, why: 'Because.', ...c });

it('puts routine names back, however the AI lists them', () => {
  const said = (summary: string) => checkReview({ summary, good: [], habits: [], ask: '', changes: [] }, asking, state, now)?.summary;
  expect(said('Routines 1 and 2 fit.')).toBe('Full body NM and Jane Example’s bike fit.');
  expect(said('Routine 2, then routine 1.')).toBe('Jane Example’s bike, then Full body NM.');
  expect(said('Routines 1 and 9 fit.')).toBe('Routines 1 and 9 fit.');
});

describe('what is sent', () => {
  it('has the goal and the routines, but no names, ids or dates', () => {
    const sent = JSON.stringify(askContext({ ...asking, words: 'I am Jane, email jane@example.com' }, state, ['Jane'], now));
    expect(sent).toContain('"start":19');
    for (const gone of ['Full body NM', 'Jane', 'jane@', 'r-one', '2026', 'male']) expect(sent).not.toContain(gone);
  });
  it('has nothing from Apple Health', () => {
    expect(typedCount('bodyFat', [{ id: 'h', at: now, updatedAt: now, bodyFat: 18, fromHealth: true }, { id: 'm', at: now - 1, updatedAt: now, bodyFat: 19 }])).toBe(19);
    expect(REVIEW).not.toMatch(/Apple Health/);
  });
  it('fits the server’s size limit with every exercise in it', () => {
    expect(JSON.stringify(askContext({ ...asking, kind: 'mobility' }, state, [], now)).length).toBeLessThan(35_000);
  });
  it('offers stretches only to someone who asks to move more freely', () => {
    const ids = (kind: Asking['kind']) => askContext({ ...asking, kind }, state, [], now).library.map((e) => e.id);
    expect(ids('fat')).not.toContain('calf-stretch');
    expect(ids('mobility')).toContain('calf-stretch');
  });
});

describe('what comes back', () => {
  it('keeps good changes and puts routine names back', () => {
    const r = answer([change({ exerciseId: 'bench-press', toId: 'dumbbell-bench-press', sets: 3, reps: 10 }), change({ routine: 2, kind: 'dose', exerciseId: 'exercise-bike', sets: 1, reps: 1800 }), change({ kind: 'rest', restSeconds: 62 })])!;
    expect(r.summary).toBe('Full body NM suits you.');
    expect(r.changes).toMatchObject([{ routineId: 'r-one', kind: 'swap', toId: 'dumbbell-bench-press' }, { routineId: 'r-two', reps: 1800 }, { kind: 'rest', restSeconds: 60 }]);
  });
  it('drops anything unknown, unsuitable, repeated or pointless, and caps the numbers', () => {
    const r = answer([
      change({ routine: 9, exerciseId: 'bench-press', toId: 'push-up' }),
      change({ exerciseId: 'deadlift', toId: 'push-up' }),
      change({ kind: 'add', toId: 'made-up' }),
      change({ kind: 'add', toId: 'calf-stretch' }),
      change({ kind: 'add', toId: 'plank', sets: 3, reps: 30 }),
      change({ kind: 'dose', exerciseId: 'plank', sets: 3, reps: 30 }),
      change({ kind: 'add', toId: 'leg-curl', sets: 40, reps: 500 }),
      change({ kind: 'add', toId: 'leg-curl', sets: 3, reps: 10 }),
      change({ kind: 'remove', exerciseId: 'back-squat', why: '' }),
    ])!;
    expect(r.changes).toEqual([{ routineId: 'r-one', kind: 'add', toId: 'leg-curl', sets: 5, reps: 25, why: 'Because.' }]);
    expect(checkReview({ changes: [] }, asking, state)).toBeNull();
    expect(checkReview('no', asking, state)).toBeNull();
  });
  it('changes a routine, with lifts before cardio, and leaves later edits alone', () => {
    const mixed = { ...full, items: [...full.items, { exerciseId: 'exercise-bike', sets: 1, reps: 600 }] };
    const [add, swap] = answer([change({ kind: 'add', toId: 'leg-curl', sets: 3, reps: 12 }), change({ exerciseId: 'back-squat', toId: 'leg-press', sets: 3, reps: 10 })])!.changes;
    expect(withChanges(mixed, [add, swap]).items.map((i) => i.exerciseId)).toEqual(['bench-press', 'leg-press', 'plank', 'leg-curl', 'exercise-bike']);
    const edited = { ...full, items: full.items.filter((i) => i.exerciseId !== 'back-squat') };
    expect(stillFits(swap, edited, profile)).toBe(false);
    expect(withChanges(edited, [swap]).items).toEqual(edited.items);
  });
});

describe('goal numbers', () => {
  it.each([[19, 16, null], [19, 20, /lower/], [12, 8, /under 10%/], [190, 16, /doesn’t look right/]] as const)('body fat %s to %s', (start, target, problem) => {
    const found = problemWith('fat', start, target);
    if (problem) expect(found).toMatch(problem);
    else expect(found).toBeNull();
  });
  it('asks for a weight target one step at a time', () => {
    expect(problemWith('weight', 90, 70)).toMatch(/within 10%/);
    expect(problemWith('muscle', 80, 84)).toBeNull();
  });
  it('checks in a month later, also from the end of January', () => {
    expect(monthLater(now)).toBe(new Date('2027-01-28T09:00').getTime());
    expect(monthLater(new Date('2027-01-31T20:00').getTime())).toBe(new Date('2027-02-28T09:00').getTime());
  });
  it('compares a check-in with the start, and says when it may be the scale', () => {
    const aim = { ...asking, id: 'a', createdAt: now, checkAt: now, checks: [], review: {} } as unknown as Aim;
    expect(progressLine(checkedIn(aim, { value: 18.2 }), 'kg')).toBe('19% at the start, 18.2% now. Down 0.8. Scales can be out by that much, so look at the trend over a few months.');
    expect(progressLine(checkedIn(aim, { value: 16.9 }), 'kg')).toBe('19% at the start, 16.9% now. Down 2.1.');
    expect(checkedIn(aim, { value: 18 }, now).checkAt).toBe(monthLater(now));
  });
  it('knows how far along a goal is', () => {
    const aim = { ...asking, id: 'a', createdAt: now, checkAt: now, checks: [] } as Aim;
    expect(standing(aim)).toEqual({ now: 19, way: 0 });
    expect(standing(checkedIn(aim, { value: 17.5 }))).toEqual({ now: 17.5, way: 0.5 });
    expect(standing(checkedIn(aim, { value: 20 })).way).toBe(0);
    expect(standing(checkedIn(aim, { value: 15 })).way).toBe(1);
    expect(standing({ ...aim, start: undefined })).toEqual({ now: undefined });
  });
  it('sums up the changes that were made', () => {
    const [swap, rest] = answer([change({ exerciseId: 'back-squat', toId: 'leg-press', sets: 3, reps: 10 }), change({ kind: 'rest', restSeconds: 60 })])!.changes;
    expect([swap, rest].map(madeLine)).toEqual(['Swapped Barbell back squat for Leg press', 'Set the rest to 60 seconds']);
    expect(madeSummary([])).toBeNull();
    expect(madeSummary([swap, rest])).toBe('2 suggested changes to look at.');
    expect(madeSummary([{ ...swap, used: true }, rest])).toBe('Workout optimised with 1 of 2 suggested changes.');
    expect(madeSummary([{ ...swap, used: true }, { ...rest, used: true }])).toBe('Workout optimised with both suggested changes.');
  });
  it('reads sleep on the phone', () => {
    const asleep = [20, 21, 22, 23, 24].map((d) => ({ from: new Date(`2026-12-${d}T00:00`).getTime(), to: new Date(`2026-12-${d}T06:10`).getTime() }));
    expect(healthFacts({ asleep, resting: [] })[0]).toMatch(/^You’ve averaged 6 h 10 min of sleep\. Adults/);
    expect(healthFacts({ asleep: asleep.slice(0, 2), resting: [] })).toEqual([]);
  });
});

describe('movements to leave out', () => {
  it('names only real exercises', () => {
    for (const m of MOVEMENTS) for (const id of m.ids) expect(getExercise(id)?.id).toBe(id);
  });
  it('keeps them out of plans, the chat and Ask AI', () => {
    for (const { value } of MOVEMENTS) {
      const p = { ...profile, leaveOut: [value] };
      const planned = buildPlan(p).sessions;
      expect(planned.every((s) => s.items.length >= 3 && s.items.every((i) => !isLeftOut(i.exerciseId, [value])))).toBe(true);
      expect(askContext(asking, { ...state, profile: p }, [], now).library.some((e) => isLeftOut(e.id, [value]))).toBe(false);
    }
    useStore.getState().completeOnboarding({ ...profile, leaveOut: ['jumping'] });
    expect(coachContext().library.some((e) => e.id === 'burpee')).toBe(false);
    expect(EXERCISES.some((e) => e.id === 'burpee')).toBe(true);
  });
  it('marks the ones a routine already has, so they are swapped first', () => {
    const sent = askContext(asking, { ...state, profile: { ...profile, leaveOut: ['squats'] } }, [], now);
    expect(sent.routines[0].items.filter((i) => 'leaveOut' in i).map((i) => i.exerciseId)).toEqual(['back-squat']);
  });
});

it('gives people their goals in the full export', () => {
  expect(JSON.parse(everythingJson({ profile, workouts: [], routines: [], customExercises: [], measures: [], aims: [{ id: 'a' } as Aim] })).goals).toEqual([{ id: 'a' }]);
});
