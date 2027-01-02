import { askAbout, keepGoal } from '@/lib/ask';
import { call } from '@/lib/coach';
import { useStore } from '@/lib/store';
import type { Profile } from '@/lib/types';

jest.mock('@/lib/coach', () => ({ ...jest.requireActual('@/lib/coach'), call: jest.fn() }));
const answer = { summary: 'Fine.', good: [], changes: [], habits: [], ask: '' };
const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', experience: 'some', updatedAt: 0 };
const ask = (start?: number) => askAbout({ kind: 'fat', words: '', start, target: 16, routineIds: [] });
beforeEach(() => {
  useStore.setState({ aims: [], profile });
  jest.mocked(call).mockReset().mockResolvedValue(answer);
});

it('gives a saved goal its first review, then counts the next one as a check-in', async () => {
  const id = keepGoal('fat');
  expect(await ask(19)).toBe(id);
  expect(useStore.getState().aims[0]).toMatchObject({ start: 19, checks: [], review: { summary: 'Fine.' } });
  expect(await ask(18)).toBe(id);
  expect(useStore.getState().aims).toHaveLength(1);
  expect(useStore.getState().aims[0]).toMatchObject({ start: 19, checks: [{ value: 18 }] });
});

it('leaves the goal alone when the AI can’t be reached', async () => {
  await ask(19);
  jest.mocked(call).mockRejectedValue(new Error('no signal'));
  await expect(ask(18)).rejects.toThrow('no signal');
  expect(useStore.getState().aims[0].checks).toEqual([]);
});

it('keeps one goal for losing weight when the way to measure it changes', async () => {
  keepGoal('weight');
  await ask(19);
  expect(useStore.getState().aims.map((a) => a.kind)).toEqual(['fat']);
  // Numbers they have already tracked stay.
  await askAbout({ kind: 'weight', words: '', start: 80, routineIds: [] });
  expect(useStore.getState().aims.map((a) => a.kind).sort()).toEqual(['fat', 'weight']);
});
