import { logWorkout, rateWorkout } from '@/lib/health-sync';
import { useStore } from '@/lib/store';
import type { Workout } from '@/lib/types';

const mockDone: string[] = [];
jest.mock('@/lib/health', () => ({
  saveToHealth: async () => { await new Promise((r) => setTimeout(r, 20)); mockDone.push('workout'); },
  saveEffort: async (_: string, score: number | null) => { mockDone.push(`effort ${score}`); if (score === 3) throw new Error('no'); return true; },
}));

const w: Workout = { id: 'w', title: '', place: 'gym', startedAt: 1, finishedAt: 2, exercises: [], updatedAt: 2 };
beforeEach(() => {
  mockDone.length = 0;
  useStore.setState({ workouts: [w], health: true });
});

it('saves the workout first, then each rating in order, and survives a failure', async () => {
  logWorkout(w);
  const answers = await Promise.all([rateWorkout('w', 3), rateWorkout('w', 8)]);
  expect(mockDone).toEqual(['workout', 'effort 3', 'effort 8']);
  expect(answers).toEqual([false, true]);
  expect(useStore.getState().workouts[0].effort).toBe(8);
  expect(useStore.getState().workouts[0].updatedAt).toBeGreaterThan(2);
});

it('keeps the rating in the app when Apple Health is off', async () => {
  useStore.setState({ health: false });
  expect(await rateWorkout('w', 5)).toBe(false);
  expect(mockDone).toEqual([]);
  expect(useStore.getState().workouts[0].effort).toBe(5);
});
