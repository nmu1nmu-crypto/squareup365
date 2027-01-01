import AsyncStorage from '@react-native-async-storage/async-storage';
import { accountForTests } from './account-server';
import { answerBackup, codeSignIn, deleteAccount, eraseDevice, hasBackup, placeFor, signOut } from '@/lib/account';
import { saveMeasure, saveToHealth, unsaveMeasure } from '@/lib/health';
import { logMeasure, logWorkout, removeMeasure } from '@/lib/health-sync';
import { startTour, stopTour } from '@/lib/practice';
import { stopReplay } from '@/lib/replay';
import { useStore } from '@/lib/store';
import { sync } from '@/lib/sync';
import type { Profile, Workout } from '@/lib/types';

const mockTrial = { user: null as string | null, next: 'me' };
jest.mock('expo-router', () => ({ router: { dismissTo: jest.fn() } }));
jest.mock('@/lib/supabase', () => ({
  supabase: jest.requireActual('./account-server').accountForTests.client,
  throwawayClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: mockTrial.user ? { user: { id: mockTrial.user } } : null } }),
      verifyOtp: async () => { mockTrial.user = mockTrial.next; return { error: null }; },
      signOut: async () => { mockTrial.user = null; return { error: null }; },
    },
  }),
}));
jest.mock('@/lib/apple', () => ({ appleCode: async () => null, signInWithApple: async () => true }));
jest.mock('@/lib/health', () => ({ healthAvailable: () => true, connectHealth: async () => true, readMeasures: async () => [], saveToHealth: jest.fn(async () => undefined), saveMeasure: jest.fn(async () => undefined), unsaveMeasure: jest.fn(async () => undefined) }));

const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'ice', unit: 'lb', updatedAt: 10 };
const workout = (id: string): Workout => ({ id, title: 'Push', place: 'gym', startedAt: 1, finishedAt: 2, exercises: [], updatedAt: 9 });
const s = () => useStore.getState();
const saved = async () => JSON.parse((await AsyncStorage.getItem('squareup365'))!).state;
const all = () => JSON.stringify(s());
const signIn = () => codeSignIn('a@example.com', '123456');
/** Closing the app and opening it again. */
const restart = () => useStore.persist.rehydrate();

let before: string;
beforeEach(async () => {
  stopReplay();
  s().reset();
  accountForTests.clear();
  Object.assign(mockTrial, { user: null, next: 'me' });
  jest.clearAllMocks();
  accountForTests.user = 'me';
  s().completeOnboarding(profile);
  s().addMeasure({ at: 5, kg: 80 });
  s().saveAim({ id: 'a1' } as never);
  s().start({ title: 'Going', items: [{ exerciseId: 'push-up', sets: 3, reps: 10 }] } as never);
  useStore.setState({ signedIn: true, accountId: 'me', ownerId: 'me', backup: true, greeted: true, welcomed: true, health: true, viewTipSeen: true, trainTipSeen: true, coachConsent: true, lastSyncedAt: 7, workouts: [workout('w1')] });
  before = all();
  useStore.setState({ replayNext: true });
});

const asNew = () => {
  s().completeOnboarding({ ...profile, goal: 'strength', unit: 'kg' });
  useStore.setState({ greeted: true, welcomed: true, backup: true, health: true });
};

test('the next start shows everything a new person sees, and only once', async () => {
  expect(placeFor(s())).toBe('(tabs)');
  await restart();
  expect(s()).toMatchObject({ hydrated: true, replaying: true, profile: null, workouts: [], viewTipSeen: false, trainTipSeen: false, signedIn: false, aims: [] });
  expect(placeFor(s())).toBe('welcome');
  await restart();
  expect(all()).toBe(before);
});

test('closing the app at any point leaves the real data saved', async () => {
  await restart();
  asNew();
  s().startRoutine(s().routines[0].id);
  startTour();
  stopTour();
  const disk = await saved();
  expect(disk).toMatchObject({ replaying: false, replayNext: false, signedIn: true, workouts: [{ id: 'w1' }] });
  await restart();
  expect(all()).toBe(before);
});

test('ending it puts everything back, also in the middle of the practice tour', async () => {
  await restart();
  asNew();
  startTour();
  s().startRoutine(s().routines[0].id);
  stopReplay();
  expect(all()).toBe(before);
  stopTour();
  expect(all()).toBe(before);
});

test('the practice tour inside it goes back to the new person, not to the real data', async () => {
  await restart();
  asNew();
  startTour();
  stopTour();
  expect(s()).toMatchObject({ replaying: true, workouts: [], profile: { goal: 'strength' } });
});

test('nothing reaches the server or Apple Health', async () => {
  await restart();
  await signIn();
  asNew();
  useStore.setState({ workouts: [workout('new')] });
  await sync();
  logWorkout(workout('new'));
  logMeasure({ at: 9, kg: 70 });
  removeMeasure(s().measures[0]);
  await Promise.resolve();
  expect(accountForTests.uploads).toEqual([]);
  for (const f of [saveToHealth, saveMeasure, unsaveMeasure]) expect(f).not.toHaveBeenCalled();
});

test('signing in, logging out and erasing leave the real sign-in and data alone', async () => {
  await restart();
  await signIn();
  expect(s()).toMatchObject({ signedIn: true, accountId: 'me' });
  await signOut();
  expect(accountForTests.user).toBe('me');
  asNew();
  await expect(deleteAccount()).rejects.toThrow('preview');
  expect(accountForTests.deleted).toBeNull();
  await eraseDevice();
  expect(s()).toMatchObject({ replaying: true, profile: null });
  expect(accountForTests.user).toBe('me');
  stopReplay();
  expect(all()).toBe(before);
});

test('the same account can bring its training back, as a copy', async () => {
  await restart();
  expect(await hasBackup()).toBe(false);
  await signIn();
  expect(await hasBackup()).toBe(true);
  await answerBackup(true);
  expect(s()).toMatchObject({ profile: { unit: 'lb' }, workouts: [{ id: 'w1' }], aims: [], viewTipSeen: false });
  s().deleteWorkout('w1');
  stopReplay();
  expect(all()).toBe(before);
});

test('another account is new, and never mixes with the real data', async () => {
  mockTrial.next = 'someone';
  await restart();
  await signIn();
  expect(await hasBackup()).toBe(false);
  await answerBackup(true);
  expect(s().profile).toBeNull();
  stopReplay();
  expect(s().accountId).toBe('me');
});
