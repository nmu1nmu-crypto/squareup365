import { AppState } from 'react-native';
import app from '../app.json';
import { soundOf, VOICES, voiceOf } from '@/lib/rest-lines';
import { speakRests } from '@/lib/rest-speaker';
import { hush, say } from '@/lib/rest-voice';
import { useStore } from '@/lib/store';
import type { Profile } from '@/lib/types';

const { existsSync } = jest.requireActual<{ existsSync(path: string): boolean }>('fs');
jest.mock('@/lib/rest-voice', () => ({ say: jest.fn(), hush: jest.fn(), readyVoice: jest.fn() }));

const profile: Profile = { body: 'female', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'ember', unit: 'kg', restSeconds: 60, updatedAt: 1 };
const store = () => useStore.getState();
const said = () => jest.mocked(say).mock.calls.map(([, line]) => line);
const after = (seconds: number) => jest.advanceTimersByTime(seconds * 1000);
let stop: () => void;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-27T10:00:00').getTime() });
  AppState.currentState = 'active';
  store().reset();
  store().completeOnboarding(profile);
  store().start({ title: 'Legs', restSeconds: 60, items: [{ exerciseId: 'back-squat', sets: 2, reps: 8 }] });
  stop = speakRests();
  jest.mocked(say).mockClear();
  jest.mocked(hush).mockClear();
});
afterEach(() => {
  stop();
  jest.useRealTimers();
});

describe('the voice during rest', () => {
  it('is Amelia until another one is picked, which takes over straight away', () => {
    store().startRest();
    after(51);
    store().updateProfile({ restVoice: 'jamie' });
    after(8);
    expect(jest.mocked(say).mock.calls).toEqual([['amelia', 'ten'], ['jamie', 'next']]);
  });
  it('falls back to the default for a voice this version doesn’t have', () => {
    expect(voiceOf({ restVoice: 'gone' })?.id).toBe('amelia');
    expect(voiceOf({ restVoice: 'jamie', muteRest: true })).toBeNull();
  });
  it('ships every recording, in the app and as a notification sound', () => {
    const { sounds } = app.expo.plugins.flatMap((p) => (Array.isArray(p) && p[0] === 'expo-notifications' ? [p[1] as { sounds: string[] }] : []))[0];
    const files = VOICES.flatMap((v) => (['ten', 'next'] as const).map((l) => soundOf(v.id, l)));
    expect(sounds).toEqual(files.map((f) => `./assets/voice/${f}`));
    expect(files.filter((f) => !existsSync(`assets/voice/${f}`))).toEqual([]);
  });
  it('speaks with 10 seconds left and again with 1 second left', () => {
    store().startRest();
    after(49);
    expect(said()).toEqual([]);
    after(1);
    expect(said()).toEqual(['ten']);
    after(8);
    expect(said()).toEqual(['ten']);
    after(1);
    expect(said()).toEqual(['ten', 'next']);
    after(60);
    expect(said()).toEqual(['ten', 'next']);
  });
  it('counts down again when time is added', () => {
    store().startRest();
    after(55);
    store().setRest(store().restEndsAt! + 30_000);
    after(24);
    expect(said()).toEqual(['ten']);
    after(1);
    expect(said()).toEqual(['ten', 'ten']);
    after(9);
    expect(said()).toEqual(['ten', 'ten', 'next']);
  });
  it('follows a rest made shorter', () => {
    store().startRest();
    after(20);
    store().adjustRest(-10);
    after(19);
    expect(said()).toEqual([]);
    after(1);
    expect(said()).toEqual(['ten']);
    // From 10 seconds left to 20, so it is said again.
    store().adjustRest(10);
    after(10);
    expect(said()).toEqual(['ten', 'ten']);
    after(9);
    expect(said()).toEqual(['ten', 'ten', 'next']);
  });
  it('stays quiet while paused, and counts on after', () => {
    store().startRest();
    after(30);
    store().pause();
    after(300);
    expect(said()).toEqual([]);
    store().resume();
    after(20);
    expect(said()).toEqual(['ten']);
    after(9);
    expect(said()).toEqual(['ten', 'next']);
  });
  it('stops when the rest is skipped', () => {
    store().startRest();
    after(50);
    jest.mocked(hush).mockClear();
    store().startSet('a');
    expect(hush).toHaveBeenCalled();
    after(60);
    expect(said()).toEqual(['ten']);
  });
  it('is not cut off when the next set starts by itself as the rest runs out', () => {
    store().startRest();
    const endsAt = store().restEndsAt!;
    after(60);
    jest.mocked(hush).mockClear();
    store().startSet('a', endsAt);
    expect(hush).not.toHaveBeenCalled();
    expect(store()).toMatchObject({ running: { setId: 'a', startedAt: endsAt }, restEndsAt: null });
  });
  it('leaves out the first line when the rest is shorter than that', () => {
    store().setRest(Date.now() + 8000);
    after(8);
    expect(said()).toEqual(['next']);
  });
  it('says nothing once every set is done', () => {
    store().editSet(null, 0, 0, { done: true });
    store().editSet(null, 0, 1, { done: true });
    store().startRest();
    after(60);
    expect(said()).toEqual([]);
  });
  it('can be turned off, even in the middle of a rest', () => {
    store().startRest();
    after(50);
    store().updateProfile({ muteRest: true });
    after(10);
    store().startRest();
    after(60);
    expect(said()).toEqual(['ten']);
  });
  it('leaves it to the notifications while the phone is locked', () => {
    store().startRest();
    AppState.currentState = 'background';
    after(60);
    expect(said()).toEqual([]);
  });
});
