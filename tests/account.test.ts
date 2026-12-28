import { accountForTests } from './account-server';
import { answerBackup, codeSignIn, deleteAccount, hasBackup, placeFor, sendCode, signInRequired, signOut } from '@/lib/account';
import { appleCode } from '@/lib/apple';
import { useStore } from '@/lib/store';
import { sync } from '@/lib/sync';

jest.mock('@/lib/supabase', () => ({ supabase: jest.requireActual('./account-server').accountForTests.client }));
jest.mock('@/lib/apple', () => ({ appleCode: jest.fn(async () => 'one-time'), signInWithApple: async () => true }));
jest.mock('@/lib/health', () => ({ healthAvailable: () => false, connectHealth: async () => false }));
jest.mock('@/lib/health-sync', () => ({ healthAnswered: () => undefined, pullMeasures: async () => undefined }));

const profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 5 } as const;
const workout = { id: 'w1', title: 'Push', place: 'gym' as const, startedAt: 1, finishedAt: 2, exercises: [], updatedAt: 9 };
beforeEach(() => {
  accountForTests.clear();
  useStore.getState().reset();
});
const signIn = () => codeSignIn('a@example.com', '123456');

test('the welcome shows until it is finished, and again after signing out', () => {
  const fresh = { greeted: false, welcomed: false, signedIn: false, profile: null };
  expect(placeFor(fresh, true)).toBe('welcome');
  expect(placeFor(fresh, false)).toBe('welcome');
  // Signed in, and still being asked whether to bring a backup back.
  expect(placeFor({ ...fresh, signedIn: true }, true)).toBe('welcome');
  expect(placeFor({ ...fresh, signedIn: true, greeted: true }, true)).toBe('onboarding');
  // Privacy and Apple Health come after the questions.
  expect(placeFor({ ...fresh, signedIn: true, greeted: true, profile }, true)).toBe('welcome');
  expect(placeFor({ greeted: true, welcomed: true, signedIn: true, profile }, true)).toBe('(tabs)');
  // Set up before the order changed.
  expect(placeFor({ greeted: false, welcomed: true, signedIn: true, profile }, true)).toBe('(tabs)');
  expect(placeFor({ greeted: true, welcomed: true, signedIn: false, profile }, true)).toBe('welcome');
  expect(placeFor({ greeted: true, welcomed: true, signedIn: false, profile }, false)).toBe('(tabs)');
});

test('losing the session, as with no signal, does not ask people to sign in again', async () => {
  await signIn();
  useStore.setState({ welcomed: true, profile });
  accountForTests.user = null;
  await sync();
  expect(placeFor(useStore.getState(), true)).toBe('(tabs)');
});

test('nothing is uploaded until the user agrees, or after they say no', async () => {
  await signIn();
  useStore.setState({ workouts: [workout], profile });
  await sync();
  await answerBackup(false);
  await sync();
  expect(accountForTests.uploads).toEqual([]);
  await answerBackup(true);
  expect(accountForTests.uploads.map((u) => u.table)).toEqual(['profiles', 'workouts']);
});

test('a backup is only found when this account has one', async () => {
  expect(await hasBackup()).toBe(false);
  await signIn();
  expect(await hasBackup()).toBe(false);
  accountForTests.profile = profile;
  expect(await hasBackup()).toBe(true);
  expect(useStore.getState().profile).toBeNull();
});

test('agreeing on a new phone brings the saved profile back', async () => {
  accountForTests.profile = profile;
  await signIn();
  expect(useStore.getState().profile).toBeNull();
  await answerBackup(true);
  expect(useStore.getState().profile).toMatchObject({ goal: 'muscle' });
});

test('a second account cannot take over data that was never backed up', async () => {
  await signIn();
  await answerBackup(false);
  useStore.setState({ workouts: [workout] });
  await signOut();
  accountForTests.next = 'someone-else';
  await expect(signIn()).rejects.toThrow('another account');
  expect(useStore.getState()).toMatchObject({ signedIn: false, accountId: 'me' });
  expect(accountForTests.user).toBeNull();
});

test('email problems are reported in plain words', async () => {
  accountForTests.error = { name: 'AuthRetryableFetchError' };
  await expect(sendCode('a@example.com')).rejects.toThrow('Check your connection');
  accountForTests.error = { name: 'AuthApiError', status: 429 };
  await expect(sendCode('a@example.com')).rejects.toThrow('Too many tries');
  accountForTests.error = { name: 'AuthApiError', status: 403, message: 'Token has expired or is invalid' };
  await expect(signIn()).rejects.toThrow('That code didn’t work');
});

test('deleting the account clears this device, but only once the server has done it', async () => {
  await signIn();
  useStore.setState({ workouts: [workout], profile });
  accountForTests.error = { message: 'no' };
  await expect(deleteAccount()).rejects.toThrow('Couldn’t delete the account');
  expect(useStore.getState()).toMatchObject({ signedIn: true, workouts: [workout] });
  accountForTests.error = null;
  await deleteAccount();
  expect(useStore.getState()).toMatchObject({ signedIn: false, accountId: null, workouts: [], profile: null });
});

test('the app opens without an account, as Apple asks', () => {
  expect(signInRequired).toBe(false);
  expect(placeFor({ greeted: true, welcomed: true, signedIn: false, profile })).toBe('(tabs)');
});

test('an Apple account is unlinked too, and the person is told when it could not be', async () => {
  await signIn();
  expect(await deleteAccount()).toBe(true);
  expect(accountForTests.deleted).toEqual({ appleCode: null });

  accountForTests.providers = ['apple'];
  await signIn();
  expect(await deleteAccount()).toBe(false);
  expect(accountForTests.deleted).toEqual({ appleCode: 'one-time' });
  accountForTests.unlinked = true;
  await signIn();
  expect(await deleteAccount()).toBe(true);
});

test('closing Apple’s sheet stops the deletion', async () => {
  accountForTests.providers = ['apple'];
  await signIn();
  jest.mocked(appleCode).mockRejectedValueOnce(new Error('closed'));
  await expect(deleteAccount()).rejects.toThrow('closed');
  expect(accountForTests.deleted).toBeNull();
  expect(useStore.getState().signedIn).toBe(true);
});
