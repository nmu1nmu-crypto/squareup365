import { READY_WEEKS } from '@/data/ready-weeks';
import { items, READY_ROUTINES } from '@/data/routines';
import { withChanges } from '@/lib/ask';
import { itemsOf } from '@/lib/routine';
import { listText, longLink, pack, readShared } from '@/lib/share';
import { useStore } from '@/lib/store';
import { endsRound, joinNext, leaveRun, moveItem, nextInRun, runsOf } from '@/lib/superset';
import { estimateMinutes, minutesLeft } from '@/lib/training';
import type { Profile } from '@/lib/types';

const message = (r: Parameters<typeof pack>[0], custom: Parameters<typeof pack>[1]) => listText(r, longLink(pack(r, custom)));

type Row = { id: string; group?: number };
const rows = (text: string): Row[] => [...text.matchAll(/(\w)(\d?)/g)].map(([, id, g]) => ({ id, ...(g && { group: Number(g) }) }));
/** "ab c" for a superset of a and b, then c. */
const show = (list: Row[]) => runsOf(list).map((run) => run.map((i) => list[i].id).join('')).join(' ');

describe('putting supersets together', () => {
  it('only counts neighbours', () => {
    expect(show(rows('a1b1cd2e2f2'))).toBe('ab c def');
    expect(show(rows('a1bc1d2'))).toBe('a b c d');
    expect(runsOf([])).toEqual([]);
  });
  it('joins with the next one, along with whoever they are with', () => {
    expect(show(joinNext(rows('abc'), 0))).toBe('ab c');
    expect(show(joinNext(joinNext(rows('abc'), 0), 1))).toBe('abc');
    expect(show(joinNext(rows('a1b1c2d2'), 1))).toBe('abcd');
  });
  it('takes one out and leaves the rest together', () => {
    expect(show(leaveRun(rows('a1b1'), 0))).toBe('a b');
    expect(show(leaveRun(rows('a1b1c1'), 2))).toBe('ab c');
    expect(show(leaveRun(rows('a1b1c1d1e1'), 2))).toBe('ab c de');
  });
  it('follows an exercise that is dragged', () => {
    expect(show(moveItem(rows('a1b1c'), 2, 1))).toBe('acb');
    expect(show(moveItem(rows('a1b1c'), 0, 2))).toBe('b c a');
    expect(show(moveItem(rows('a1b1c'), 0, 1))).toBe('ba c');
    expect(show(moveItem(rows('a1b1c1d'), 1, 3))).toBe('ac d b');
    // Coming back near its old partner doesn't bring the superset back by surprise.
    expect(show(moveItem(moveItem(rows('a1b1c'), 0, 2), 1, 2))).toBe('b a c');
  });
});

describe('in a workout', () => {
  const sets = (done: number, of: number) => Array.from({ length: of }, (_, i) => ({ done: i < done }));
  const at = (...n: [number, number][]) => n.map(([d, of]) => ({ group: 1, sets: sets(d, of) }));
  it('goes round one set at a time and rests after each round', () => {
    const list = at([0, 2], [0, 2], [0, 2]);
    const order: string[] = [];
    let now = 0;
    for (let i = 0; i < 6; i++) {
      list[now].sets.find((s) => !s.done)!.done = true;
      order.push(`${now}${endsRound(list, now) ? ' rest' : ''}`);
      now = nextInRun(list, now) ?? now;
    }
    expect(order).toEqual(['0', '1', '2 rest', '0', '1', '2 rest']);
    expect(nextInRun(list, 0)).toBeNull();
  });
  it('copes with a different number of sets, and with starting in the middle', () => {
    expect(endsRound(at([2, 3], [2, 2]), 1)).toBe(true);
    expect(nextInRun(at([2, 3], [2, 2]), 1)).toBe(0);
    expect(endsRound(at([0, 2], [1, 2]), 1)).toBe(false);
    expect(endsRound([{ sets: sets(1, 3) }], 0)).toBe(true);
    expect(nextInRun([], -1)).toBeNull();
  });

  const two = items([['goblet-squat', 3, 10], ['push-up', 3, 10]], ['plank', 2, 30]);
  it('takes less time, because it rests half as often', () => {
    const apart = items(['goblet-squat', 3, 10], ['push-up', 3, 10], ['plank', 2, 30]);
    expect(estimateMinutes(two, 120)).toBeLessThan(estimateMinutes(apart, 120));
  });
  it('is kept from the routine to the workout, a swap, the history and a shared link', () => {
    const s = useStore.getState;
    s().completeOnboarding({ body: 'male', goal: 'muscle', daysPerWeek: 2, place: 'gym', theme: 'green', unit: 'kg', experience: 'some' } as Omit<Profile, 'updatedAt'>);
    s().start({ title: 'Two', items: two, restSeconds: 120 });
    expect(itemsOf(s().active!)).toEqual(two);
    const before = minutesLeft(s().active!, 120);
    s().editSet(null, 0, 0, { done: true });
    expect(minutesLeft(s().active!, 120)).toBeLessThanOrEqual(before);
    s().swapExercise(1, 'knee-push-up');
    expect(show(s().active!.exercises.map((e) => ({ id: e.exerciseId[0], group: e.group })))).toBe('gk p');
    expect(readShared(message({ title: 'Two', items: two, restSeconds: 120 }, []))!.items).toEqual(two);
    expect(withChanges({ items: two, restSeconds: 120 }, [{ kind: 'swap', exerciseId: 'push-up', toId: 'knee-push-up', sets: 3, reps: 10 } as never]).items[1]).toMatchObject({ exerciseId: 'knee-push-up', group: 1 });
  });
});

test('ready-made supersets have the same number of sets in each exercise', () => {
  const all = [...READY_ROUTINES.map((r) => ({ id: r.id, items: r.items })), ...READY_WEEKS.flatMap((w) => w.workouts.map((x) => ({ id: w.id, items: x.items })))];
  const joined = all.filter((r) => runsOf(r.items).some((run) => run.length > 1));
  expect([...new Set(joined.map((r) => r.id))].sort()).toEqual(['lose-finish', 'lose-gym', 'week-move', 'week-run']);
  for (const r of joined) for (const run of runsOf(r.items)) expect({ id: r.id, sets: new Set(run.map((i) => r.items[i].sets)).size }).toEqual({ id: r.id, sets: 1 });
});
