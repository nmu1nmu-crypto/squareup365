import { storage } from '@/lib/storage';
import { useStore } from '@/lib/store';

const profile = { body: 'female', goal: 'muscle', daysPerWeek: 3, place: 'gym', unit: 'kg', updatedAt: 1 };
const load = async (version: number, theme: string) => {
  await storage.setItem('squareup365', JSON.stringify({ version, state: { draftTheme: theme, profile: { ...profile, theme }, workouts: [] } }));
  await useStore.persist.rehydrate();
  return useStore.getState().profile?.theme;
};

test('green is the default, and saved data moves from the old default once', async () => {
  expect(useStore.getInitialState().draftTheme).toBe('green');
  expect(await load(1, 'ember')).toBe('green');
  expect(await load(1, 'ice')).toBe('ice');
  expect(await load(2, 'ember')).toBe('ember');
});
