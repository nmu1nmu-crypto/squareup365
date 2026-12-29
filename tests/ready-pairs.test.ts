import { READY_PAIRS, READY_WEEKS, pairOf, usualDays } from '@/data/ready-weeks';
import { LIFTS } from '@/data/goal-weeks';
import { LEVELS, READY_ROUTINES } from '@/data/routines';
import { ON_EXPLORE } from '@/lib/explore';
import { cardsOf, copiesOf, readyCopy, weekOfCopy } from '@/lib/routine';
import { useStore } from '@/lib/store';

const s = useStore.getState;
const lose = ON_EXPLORE.filter((r) => r.category === 'lose');
const pair = READY_PAIRS[0];
const ids = pair.workouts.map((x) => x.id!);

test('Lose weight stays short, with every pair on one card', () => {
  expect(LEVELS.map((l) => lose.filter((r) => r.level === l).length)).toEqual([6, 5, 5]);
  for (const p of READY_PAIRS) expect(lose).toContain(p);
  expect(ON_EXPLORE.filter((r) => pairOf(r.id))).toEqual([]);
  const all = [...READY_ROUTINES, ...READY_WEEKS, ...READY_PAIRS];
  expect(new Set(all.map((r) => r.id)).size).toBe(all.length);
  expect(new Set(all.map((r) => r.title)).size).toBe(all.length);
});

test('the halves of a pair match, and take turns in the weeks for losing weight', () => {
  const taken = Object.values(LIFTS.fat).flat().map((x) => x.join());
  for (const p of READY_PAIRS) {
    const [a, b] = p.workouts.map((x) => READY_ROUTINES.find((r) => r.id === x.id)!);
    expect([b.level, b.goal, b.category, b.restSeconds]).toEqual([a.level, a.goal, a.category, a.restSeconds]);
    expect(taken).toContain([a.id, b.id].join());
    expect(copiesOf(p)).toEqual([readyCopy(a.id), readyCopy(b.id)]);
    expect(weekOfCopy(a.id)).toBe(p);
  }
});

test('a pair is yours once you have both halves, and adding it keeps the one you had', () => {
  expect(cardsOf([ids[0], 'full-first', undefined]).has(pair.id)).toBe(false);
  expect(cardsOf([ids[0], 'full-first', undefined]).has('full-first')).toBe(true);
  expect(cardsOf(ids).has(pair.id)).toBe(true);
  s().completeOnboarding({ body: 'male', goal: 'muscle', daysPerWeek: 2, place: 'gym', theme: 'ember', unit: 'kg', experience: 'new' } as Parameters<ReturnType<typeof s>['completeOnboarding']>[0]);
  const old = s().createRoutine(readyCopy(ids[0]));
  s().addGoalWeek(copiesOf(pair), usualDays(pair));
  const mine = (id: string) => s().routines.filter((r) => r.readyId === id);
  expect(ids.map((id) => mine(id).length)).toEqual([1, 1]);
  expect(s().profile!.week!.days).toEqual([old, null, null, mine(ids[1])[0].id, null, null, null]);
});
