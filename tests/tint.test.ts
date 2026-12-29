import { READY_PAIRS, READY_WEEKS } from '@/data/ready-weeks';
import { READY_ROUTINES } from '@/data/routines';
import { ON_EXPLORE } from '@/lib/explore';
import { copiesOf } from '@/lib/routine';
import { THEMES } from '@/lib/theme';
import { readyTint, tintOf } from '@/lib/tint';

test('everything on Explore has a colour, never the same as the one beside it', () => {
  expect(ON_EXPLORE).toHaveLength(READY_ROUTINES.length + READY_WEEKS.length - READY_PAIRS.length);
  ON_EXPLORE.forEach((r, i) => {
    expect(Object.keys(THEMES)).toContain(readyTint(r.id));
    if (i) expect(readyTint(r.id)).not.toBe(readyTint(ON_EXPLORE[i - 1].id));
  });
  expect(readyTint('gone')).toBeNull();
});

test('the blue run is blue and the red run is red', () => {
  expect([readyTint('legs-ski-blue'), readyTint('legs-ski-red')]).toEqual(['blue', 'ember']);
});

test('a copy keeps its colour from Explore, also for each workout of a week', () => {
  expect(tintOf({ id: 'x', readyId: 'dumbbell-full' })).toBe(readyTint('dumbbell-full'));
  for (const w of [...READY_WEEKS, ...READY_PAIRS]) for (const c of copiesOf(w)) expect(tintOf({ id: 'x', readyId: c.readyId })).toBe(readyTint(w.id));
});

test('your own routines always get the same colour, and between them use all six', () => {
  const ids = Array.from({ length: 60 }, (_, i) => `routine-${i}`);
  expect(new Set(ids.map((id) => tintOf({ id }))).size).toBe(6);
  expect(ids.map((id) => tintOf({ id }))).toEqual(ids.map((id) => tintOf({ id })));
  // A routine that is no longer on Explore.
  expect(Object.keys(THEMES)).toContain(tintOf({ id: 'x', readyId: 'gone' }));
});
