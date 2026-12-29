import { getExercise } from '@/data/exercises';
import { aimOf, AIMS, keepGoal, soundsLikeGoal } from '@/lib/ask';
import type { Aim } from '@/lib/ask-types';
import { longest, routinesFor } from '@/lib/goal-match';
import { suits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import type { Experience, Profile } from '@/lib/types';

const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 4, place: 'gym', theme: 'green', unit: 'kg', experience: 'some', updatedAt: 0 };
const items = (r: ReturnType<typeof routinesFor>[number]) => ('workouts' in r ? r.workouts.flatMap((w) => w.items) : r.items);

describe('routines for a goal', () => {
  it('finds some for every goal and level in a gym', () => {
    for (const { kind } of AIMS.filter((a) => a.kind !== 'own')) for (const experience of ['new', 'some', 'experienced'] as Experience[]) expect({ kind, experience, any: routinesFor(kind, { ...profile, experience }).length > 0 }).toEqual({ kind, experience, any: true });
  });
  it('only offers what can be done with their equipment and movements', () => {
    const home: Profile = { ...profile, place: 'home', equipment: { home: ['dumbbells'] } };
    for (const { kind } of AIMS) for (const r of routinesFor(kind, home)) for (const i of items(r)) expect(suits(getExercise(i.exerciseId)!, home)).toBe(true);
  });
  it('puts lifting with cardio, in sessions of an hour or less, first for losing weight', () => {
    for (const experience of ['new', 'some', 'experienced'] as Experience[]) for (const daysPerWeek of [2, 3, 4, 5] as const) {
      const [first] = routinesFor('weight', { ...profile, experience, daysPerWeek });
      expect(first.category).toBe('lose');
      expect(longest(first)).toBeLessThanOrEqual(65);
      expect(first.id).not.toBe('lose-long');
    }
  });
});

describe('keeping a goal', () => {
  beforeEach(() => useStore.setState({ aims: [] }));
  it('keeps one, and drops a goal that was only looked at', () => {
    const fat = keepGoal('fat');
    expect(keepGoal('fat')).toBe(fat);
    const muscle = keepGoal('muscle');
    expect(useStore.getState().aims.map((a) => a.id)).toEqual([muscle]);
  });
  it('never drops a goal with a review, a check-in or a reminder', () => {
    const id = keepGoal('fat');
    const aim = useStore.getState().aims[0];
    const kept: Aim[] = [{ ...aim, checks: [{ at: 1, value: 18 }] }, { ...aim, reminderId: 'x' }, { ...aim, review: { at: 1, summary: 'Good.', good: [], changes: [], habits: [], ask: '' } }];
    for (const a of kept) {
      useStore.setState({ aims: [a] });
      keepGoal('strength');
      expect(useStore.getState().aims.map((x) => x.id)).toContain(id);
    }
  });
});

it('tells a longer goal from a workout for today', () => {
  for (const s of ['I want to lose body fat', 'get fitter', 'run a 10k', 'tone my legs']) expect(soundsLikeGoal(s)).toBe(true);
  for (const s of ['20 minutes, legs, tired', 'Chest and back, 45 minutes', 'light arms at home']) expect(soundsLikeGoal(s)).toBe(false);
  expect(aimOf('fat').title).toBe('Reduce body fat %');
});
