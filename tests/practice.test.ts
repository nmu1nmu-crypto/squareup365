import AsyncStorage from '@react-native-async-storage/async-storage';
import { getExercise } from '@/data/exercises';
import { did, exampleWorkouts, menuClosed, nextStep, practiceView, readyToStart, startTour, stopTour, talk, useTour, wrapUp } from '@/lib/practice';
import { practising, useStore } from '@/lib/store';
import { HALF_WAY, TOUR_STEPS } from '@/lib/tour-steps';
import { coverAround, joinTouching, placeBubble } from '@/lib/tour-layout';
import type { Profile, Workout } from '@/lib/types';
import { roundOf, thisWeek } from '@/lib/week';

const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 10 };
const at = (date: string) => new Date(`${date}T10:00:00`).getTime();
// The suggested week trains on Monday, Wednesday and Friday.
const [WED, THU] = ['2026-12-23', '2026-12-24'].map(at);
const s = () => useStore.getState();
const step = () => useTour.getState().at;
const saved = async () => JSON.parse((await AsyncStorage.getItem('squareup365'))!).state;
const today = () => thisWeek({ profile: s().profile!, routines: s().routines }, s().workouts).find((d) => d.today)!;
const own = () => ({ profile: s().profile!, routines: s().routines, workouts: s().workouts });
const did1 = (day: number, routineId: string): Workout => ({ id: `w${day}`, title: 'X', place: 'gym', startedAt: day - 1, finishedAt: day, updatedAt: day, routineId, exercises: [] });
const mine = () => {
  const { profile, workouts, routines, active, running, restEndsAt, customExercises, timerSmall, weekView } = s();
  return JSON.stringify({ profile, workouts, routines, active, running, restEndsAt, customExercises, timerSmall, weekView });
};

/** Goes through the practice workout as someone tapping would. */
const practise = () => {
  s().startRoutine(today().routine!.id);
  did('video');
  did('video');
  const set = s().active!.exercises[0].sets[0];
  s().startSet(set.id);
  s().editSet(null, 0, 0, { done: true, kg: 99 });
  s().startRest();
  s().adjustRest(10);
  did('change');
  menuClosed();
};

beforeEach(() => {
  jest.useFakeTimers({ now: WED });
  s().reset();
  useTour.setState({ at: null });
  s().completeOnboarding(profile);
});
afterEach(() => {
  stopTour();
  jest.useRealTimers();
});

describe('what is practised', () => {
  it('goes through every step and gives everything back', () => {
    s().setTimer({ timerSmall: false });
    s().updateProfile({ justTrain: true });
    const before = mine();
    startTour();
    expect(s().profile!.justTrain).toBe(false);
    expect(s().timerSmall).toBe(true);
    practise();
    expect(step()).toBe(8);
    did('finish');
    expect(step()).toBe('half');
    expect(s().active).toBeNull();
    nextStep();
    expect(step()).toBe(HALF_WAY);
    nextStep(); // Routines
    did('new');
    s().createRoutine({ title: 'Made by mistake' });
    menuClosed();
    nextStep(); // History
    expect(step()).toBe(TOUR_STEPS.length - 1);
    expect(s().workouts.length).toBeGreaterThan(5);
    nextStep();
    expect(step()).toBe('end');
    expect(practising()).toBe(false);
    expect(mine()).toBe(before);
  });

  it('gives everything back wherever it is ended', () => {
    const before = mine();
    for (const leave of [stopTour, wrapUp]) {
      startTour();
      practise();
      leave();
      expect(mine()).toBe(before);
    }
  });

  it('never saves practice data on the device', async () => {
    startTour();
    practise();
    const state = await saved();
    expect(state.active).toBeNull();
    expect(state.workouts).toEqual([]);
    expect(state.profile).not.toHaveProperty('justTrain');
    // Closing the app now and opening it again.
    await useStore.persist.rehydrate();
    expect(s().active).toBeNull();
  });

  it('keeps what changed outside the practice', () => {
    startTour();
    useStore.setState({ signedIn: true, lastSyncedAt: 5 });
    stopTour();
    expect(s()).toMatchObject({ signedIn: true, lastSyncedAt: 5 });
  });

  it('is not offered while a workout is going', () => {
    s().startRoutine(s().routines[0].id);
    const before = mine();
    startTour();
    expect(step()).toBeNull();
    expect(mine()).toBe(before);
  });

  it('forgets the practice when everything is erased', () => {
    startTour();
    s().reset();
    stopTour();
    expect(s().profile).toBeNull();
  });
});

describe('the workout to practise on', () => {
  const ready = () => {
    const view = practiceView(own());
    const next = view.profile.bySession ? roundOf(view, view.workouts).next! : thisWeek(view, view.workouts).find((d) => d.today)!;
    expect(next.workout).toBeNull();
    expect(next.items.length).toBeGreaterThan(1);
    expect(next.items[0].sets).toBeGreaterThan(1);
    expect(getExercise(next.items[0].exerciseId)!.timed).toBeUndefined();
    expect(next.items.some((i) => i.group)).toBe(false);
    return { ...next, own: view.own };
  };

  it('is today’s, or the next one on a rest day', () => {
    const [a, b, c] = s().routines;
    expect(ready().routine!.id).toBe(b.id);
    jest.setSystemTime(THU);
    expect(ready().routine!.id).toBe(c.id);
    expect(a.id).not.toBe(b.id);
  });
  it('can still be started after training today', () => {
    useStore.setState({ workouts: [did1(WED - 1000, s().routines[1].id)] });
    expect(ready().own).toBe(true);
  });
  it('is the next session for people who train by session', () => {
    s().setTodayView(true, true);
    useStore.setState({ workouts: [did1(WED - 86_400_000, s().routines[0].id)] });
    expect(ready().routine!.id).toBe(s().routines[1].id);
  });
  it('leaves supersets and timed exercises until later', () => {
    s().updateRoutine(s().routines[1].id, { items: [{ exerciseId: 'plank', sets: 3, reps: 30 }, { exerciseId: 'goblet-squat', sets: 3, reps: 10, group: 1 }, { exerciseId: 'push-up', sets: 3, reps: 10, group: 1 }] });
    expect(ready().items.map((i) => i.exerciseId)).toEqual(['goblet-squat', 'plank', 'push-up']);
  });
  it('is a simple one when nothing is planned', () => {
    s().reset();
    s().completeOnboarding({ ...profile, own: true });
    expect(ready()).toMatchObject({ own: false, routine: { title: 'Practice workout' } });
    s().setTodayView(true, false);
    expect(ready().own).toBe(false);
  });
});

it('moves on when a rest runs out before anyone adds time', () => {
  startTour();
  s().startRoutine(today().routine!.id);
  did('video');
  did('video');
  s().startSet(s().active!.exercises[0].sets[0].id);
  s().startRest();
  expect(TOUR_STEPS[step() as number].tap).toBe('plus10');
  s().startSet(s().active!.exercises[0].sets[1].id);
  expect(TOUR_STEPS[step() as number].tap).toBe('change');
});

it('ignores taps it isn’t waiting for', () => {
  startTour();
  did('finish');
  menuClosed();
  expect(step()).toBe(0);
});

it('uses the numbers on screen', () => {
  startTour();
  s().startRoutine(today().routine!.id);
  const { kg, reps } = s().active!.exercises[0].sets[0];
  expect(TOUR_STEPS[3].text(talk())).toContain(`${kg ? `${kg} kg or ` : ''}${reps} reps`);
});

it('shows examples only to people with little history', () => {
  const list = exampleWorkouts(own());
  expect(list.every((w) => w.finishedAt! < Date.now() && w.finishedAt! > w.startedAt && w.exercises.length > 1)).toBe(true);
  useStore.setState({ workouts: [1, 2, 3].map((n) => did1(WED - n * 86_400_000, 'x')) });
  startTour();
  useTour.setState({ at: TOUR_STEPS.length - 2 });
  nextStep();
  expect(useTour.getState().examples).toBe(false);
  expect(s().workouts).toHaveLength(3);
});

it('offers to start only what can be started now', () => {
  expect(readyToStart()?.name).toBe('Full body B');
  jest.setSystemTime(THU);
  expect(readyToStart()).toBeNull();
});

describe('the dark layer', () => {
  const holes = [{ x: 20, y: 100, w: 50, h: 40 }, { x: 60, y: 300, w: 200, h: 60 }];
  it('covers all but the holes', () => {
    const cover = coverAround(holes, 390, 800);
    const area = (l: { w: number; h: number }[]) => l.reduce((n, b) => n + b.w * b.h, 0);
    expect(area(cover) + area(holes)).toBe(390 * 800);
    expect(cover.some((b) => b.x < 45 && b.x + b.w > 45 && b.y < 120 && b.y + b.h > 120)).toBe(false);
    expect(coverAround([], 390, 800)).toEqual([{ x: 0, y: 0, w: 390, h: 800 }]);
  });
  it('joins boxes that touch', () => {
    expect(joinTouching([{ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }])).toEqual([{ x: 0, y: 0, w: 15, h: 15 }]);
  });
  it('puts the bubble beside what to tap, inside the window', () => {
    const room = { x: 12, y: 50, w: 366, h: 700 };
    expect(placeBubble({ w: 340, h: 180 }, holes, holes[0], room)).toMatchObject({ y: 376 });
    const low = { x: 200, y: 740, w: 100, h: 50 };
    const p = placeBubble({ w: 340, h: 180 }, [low], low, room);
    expect(p.side).toBe('above');
    expect(p.y + 180).toBeLessThan(740);
  });
});
