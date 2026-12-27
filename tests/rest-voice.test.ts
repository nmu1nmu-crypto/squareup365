import { AppState } from 'react-native';
import { speakRests } from '@/lib/rest-speaker';
import { hush, say } from '@/lib/rest-voice';
import { useStore } from '@/lib/store';
import type { Profile } from '@/lib/types';

jest.mock('@/lib/rest-voice', () => ({ say: jest.fn(), hush: jest.fn(), readyVoice: jest.fn() }));

const profile: Profile = { body: 'female', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'ember', unit: 'kg', restSeconds: 60, updatedAt: 1 };
const store = () => useStore.getState();
const said = () => jest.mocked(say).mock.calls.map(([line]) => line);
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
  it('stops when the rest is skipped', () => {
    store().startRest();
    after(50);
    jest.mocked(hush).mockClear();
    store().startSet('a');
    expect(hush).toHaveBeenCalled();
    after(60);
    expect(said()).toEqual(['ten']);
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
