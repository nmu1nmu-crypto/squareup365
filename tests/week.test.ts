import AsyncStorage from '@react-native-async-storage/async-storage';
import { READY_ROUTINES } from '@/data/routines';
import { runShortcut, useQuickStart } from '@/lib/app-shortcut';
import { linesFor } from '@/components/week-list';
import { dayRange } from '@/lib/format';
import { changeItem, copyAt, copyOf, pairItem } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { runsOf } from '@/lib/superset';
import { focusOf } from '@/lib/trainer';
import { buildPlan, listed, nextRoutine } from '@/lib/training';
import type { PlanItem, Profile, Routine, Workout } from '@/lib/types';
import { alreadyIn, dateKey, daysOf, focusIn, mergeWeekly, nextPlanned, planFor, progressOf, settle, thisWeek, weekRoutines } from '@/lib/week';

const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', updatedAt: 10 };
const at = (date: string) => new Date(`${date}T10:00:00`).getTime();
// A Wednesday.
const NOW = at('2026-12-23');
const [MON, WED, THU, FRI, NEXT_WED] = ['2026-12-21', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-30'].map(at);
const store = () => useStore.getState();
const weekly = () => ({ profile: store().profile!, routines: store().routines });
const on = (day: number) => planFor(day, weekly());
const ids = (items: PlanItem[]) => items.map((i) => i.exerciseId);
const did = (day: number, routineId?: string): Workout => ({ id: `w${day}`, title: 'X', place: 'gym', startedAt: day - 1, finishedAt: day, updatedAt: day, routineId, exercises: [] });

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  store().reset();
  store().completeOnboarding(profile);
});
afterEach(() => jest.useRealTimers());

test('the suggested week is made of real routines on the days you train', () => {
  expect(store().routines.map((r) => r.title)).toEqual(['Full body A', 'Full body B', 'Full body C']);
  expect(store().profile!.week!.days.map((d) => !!d)).toEqual([true, false, true, false, true, false, false]);
  expect(on(WED).routine).toMatchObject({ title: 'Full body B', from: 'setup' });
  expect(on(THU).routine).toBeNull();
  expect(nextPlanned(WED, weekly())!.routine!.title).toBe('Full body C');
  expect(nextPlanned(FRI, weekly())!.weekday).toBe(0);
});

test('changing place, goal or experience never touches the week', () => {
  const before = store().profile!.week;
  const routines = store().routines;
  store().updateProfile({ place: 'home' });
  store().updateProfile({ goal: 'strength', experience: 'new' });
  expect(store().profile!.week).toBe(before);
  expect(store().routines).toBe(routines);
});

test('a change can be for one day or for every week', () => {
  const [a, b] = store().routines;
  store().changeDay(WED, a.id, false);
  expect(on(WED).routine!.id).toBe(a.id);
  expect(on(NEXT_WED).routine!.id).toBe(b.id);
  store().changeDay(WED, null, true);
  expect(on(WED).routine).toBeNull();
  expect(on(NEXT_WED).routine).toBeNull();
  expect(store().profile!).toMatchObject({ weekdays: [0, 4], daysPerWeek: 2 });
  // Choosing the usual routine again leaves nothing behind.
  store().changeDay(FRI, a.id, false);
  store().changeDay(FRI, store().profile!.week!.days[4], false);
  expect(store().profile!.week!.once).toEqual({});
});

test('exercises can be added for today only, or to the routine', () => {
  const b = on(WED).routine!;
  const extra = { exerciseId: 'hammer-curl', sets: 2, reps: 12 };
  store().editDay(WED, false, (items) => [...items, extra]);
  expect(on(WED).items).toHaveLength(b.items.length + 1);
  expect(on(NEXT_WED).items).toEqual(b.items);
  // A change for every time also shows today, next to today's own change.
  store().editDay(WED, true, (items) => changeItem(items, b.items[0].exerciseId, 0, null));
  expect(ids(on(WED).items)).toEqual([...ids(b.items).slice(1), 'hammer-curl']);
  expect(on(NEXT_WED).items).toEqual(b.items.slice(1));
});

test('the same exercise listed twice is changed one at a time', () => {
  const items = ['a', 'b', 'a'].map((exerciseId) => ({ exerciseId, sets: 3, reps: 10 }));
  expect(copyAt(items, 2)).toBe(1);
  expect(changeItem(items, 'a', 1, { sets: 5 }).map((i) => i.sets)).toEqual([3, 3, 5]);
  expect(ids(changeItem(items, 'a', 1, null))).toEqual(['a', 'b']);
});

test('doing another day’s workout swaps the two, and a missed one is just moved', () => {
  const [a, b, c] = store().routines;
  store().editDay(FRI, false, (items) => items.slice(0, 2));
  store().moveDay(FRI, WED);
  expect(on(WED)).toMatchObject({ routine: { id: c.id }, items: c.items.slice(0, 2) });
  expect(on(FRI)).toMatchObject({ routine: { id: b.id }, items: b.items });
  store().moveDay(MON, THU);
  expect(on(THU).routine!.id).toBe(a.id);
  expect(on(MON).routine).toBeNull();
  expect(on(at('2026-12-28')).routine!.id).toBe(a.id);
});

test('the week counts planned days that were trained', () => {
  const [a] = store().routines;
  const week = thisWeek(weekly(), [did(MON), did(THU)], NOW);
  expect(progressOf(week)).toEqual({ done: 2, planned: 4 });
  expect(week.map((d) => !!d.workout)).toEqual([true, false, false, true, false, false, false]);
  // The planned workout is shown when there were two that day.
  expect(thisWeek(weekly(), [did(MON + 5, 'other'), did(MON, a.id)], NOW)[0].workout!.routineId).toBe(a.id);
});

test('days can be set from a routine, and deleting it frees them', () => {
  const id = store().createRoutine(copyOf(READY_ROUTINES[0]));
  store().setRoutineDays(id, [0, 5]);
  expect(daysOf(store().profile!, id)).toEqual([0, 5]);
  store().setRoutineDays(id, [5]);
  expect(store().profile!.week!.days[0]).toBeNull();
  store().changeDay(THU, id, false);
  store().deleteRoutine(id);
  expect(store().profile!.week!.days[5]).toBeNull();
  expect(on(THU).once).toBe(false);
});

test('a new suggested week replaces the last one but keeps what you made or changed', () => {
  const [a] = store().routines;
  const mine = store().createRoutine({ title: 'Mine', items: a.items });
  jest.setSystemTime(NOW + 1000);
  store().updateRoutine(a.id, { title: 'My Monday' });
  store().planWeek(buildPlan({ ...profile, daysPerWeek: 2 }).sessions, [1, 3], 'gympal');
  const kept = store().routines.filter((r) => !r.deletedAt);
  expect(kept.map((r) => r.title).sort()).toEqual(['Full body A', 'Full body B', 'Mine', 'My Monday']);
  expect(kept.some((r) => r.id === mine)).toBe(true);
  expect(weekRoutines(store().profile!, store().routines).every((r) => r.from === 'gympal')).toBe(true);
  expect(store().profile!).toMatchObject({ weekdays: [1, 3], daysPerWeek: 2 });
});

test('suggested routines follow your usual rest until you change them', () => {
  const [a, b] = store().routines;
  jest.setSystemTime(NOW + 1000);
  store().updateRoutine(a.id, { title: 'Mine' });
  store().updateProfile({ restSeconds: 60 });
  expect(store().routines.find((r) => r.id === a.id)!.restSeconds).toBe(90);
  expect(store().routines.find((r) => r.id === b.id)!).toMatchObject({ restSeconds: 60, madeAt: NOW + 1000 });
});

test('old one-day changes are cleared', () => {
  store().changeDay(WED, null, false);
  jest.setSystemTime(NEXT_WED);
  store().changeDay(NEXT_WED, null, false);
  expect(Object.keys(store().profile!.week!.once!)).toEqual([dateKey(NEXT_WED)]);
});

describe('people coming from an earlier version', () => {
  const plan = buildPlan({ goal: 'muscle', place: 'gym', daysPerWeek: 3 }, 1);
  const open = async (state: object) => {
    await AsyncStorage.setItem('squareup365', JSON.stringify({ state, version: 2 }));
    await useStore.persist.rehydrate();
  };
  const own: Routine = { id: 'mine', title: 'Mine', items: plan.sessions[0].items, restSeconds: 90, updatedAt: 1 };
  // The app has saved a week already in the tests above, so start from a profile without one.
  beforeEach(() => store().reset());

  test('their plan becomes routines on the same days, and their own routines stay', async () => {
    const sessions = [{ ...plan.sessions[0], title: 'From the AI' }, ...plan.sessions.slice(1)];
    await open({ profile: { ...profile, weekdays: [1, 3, 5] }, plan: { ...plan, source: 'coach', sessions }, routines: [own], workouts: [did(MON)] });
    expect(store().hydrated).toBe(true);
    expect(weekRoutines(store().profile!, store().routines).map((r) => [r.title, r.from])).toEqual([['From the AI', 'gympal'], ['Full body B', 'gympal'], ['Full body C', 'gympal']]);
    expect(store().profile!.weekdays).toEqual([1, 3, 5]);
    expect(store().routines.find((r) => r.id === 'mine')).toEqual(own);
    expect(store().workouts).toHaveLength(1);
    // Opening it again changes nothing.
    const before = JSON.stringify(store().routines);
    await useStore.persist.rehydrate();
    expect(JSON.stringify(store().routines)).toBe(before);
    expect(await AsyncStorage.getItem('squareup365')).not.toContain('"sessions"');
  });

  test('people who make their own workouts start with an empty week', async () => {
    await open({ profile: { ...profile, own: true }, plan, routines: [own], workouts: [] });
    expect(store().routines).toEqual([own]);
    expect(nextPlanned(NOW, weekly())).toBeNull();
  });
});

describe('two devices', () => {
  const old = { profile, routines: [] };
  const mine = settle(old, null, 100);
  const theirs = settle(old, null, 200);

  test('settle on one week when both made theirs from the same plan', () => {
    const merged = mergeWeekly(mine, theirs.profile, [...mine.routines, ...theirs.routines], false, 300);
    expect(merged.profile).toEqual(theirs.profile);
    expect(merged.routines.filter((r) => !r.deletedAt).map((r) => r.id)).toEqual(theirs.routines.map((r) => r.id));
  });
  test('a newer edit from a version without weeks keeps this week', () => {
    const merged = mergeWeekly(mine, { ...profile, theme: 'ice', updatedAt: 500 }, mine.routines, false);
    expect(merged.profile).toMatchObject({ theme: 'ice', updatedAt: 501, week: mine.profile.week });
    expect(merged.routines).toBe(mine.routines);
  });
  test('a new device takes the backed up week over the one just made', () => {
    const merged = mergeWeekly({ ...mine, profile: { ...mine.profile, updatedAt: 9999 } }, theirs.profile, [...mine.routines, ...theirs.routines], true);
    expect(merged.profile!.week).toEqual(theirs.profile.week);
  });
  test('an old backup without a week gets one', () => {
    const merged = mergeWeekly(null, profile, [], true);
    expect(weekRoutines(merged.profile!, merged.routines)).toHaveLength(3);
  });
  test('our own newer edit wins', () => {
    const edited = { ...mine, profile: { ...mine.profile, updatedAt: 9999 } };
    expect(mergeWeekly(edited, theirs.profile, mine.routines, false).profile).toBe(edited.profile);
  });
});

test('an archived routine leaves the week and comes back on its free days', () => {
  const [a, b] = store().routines;
  store().setRoutineDays(a.id, [0, 5]);
  store().archiveRoutine(a.id);
  expect(store().profile!.week!.days[0]).toBeNull();
  expect(store().routines.find((r) => r.id === a.id)).toMatchObject({ title: a.title, archived: { days: [0, 5] } });
  expect(nextRoutine([store().routines.find((r) => r.id === a.id)!], [])).toBeNull();
  // Monday goes to another routine while it is away.
  store().changeDay(NEXT_WED - 2 * 864e5, b.id, true);
  store().restoreRoutine(a.id);
  expect(daysOf(store().profile!, a.id)).toEqual([5]);
  expect(daysOf(store().profile!, b.id)).toEqual([0, 2]);
  expect(store().routines.filter(listed)).toHaveLength(3);
});

test('a new suggested week leaves archived routines alone', () => {
  const [a] = store().routines;
  store().archiveRoutine(a.id);
  store().planWeek(buildPlan(profile, NOW).sessions, [1, 3, 5], 'setup');
  expect(store().routines.find((r) => r.id === a.id)).toMatchObject({ archived: { days: [0] } });
  expect(store().routines.find((r) => r.id === a.id)!.deletedAt).toBeUndefined();
});

test('starting a later routine now does it today instead of then', () => {
  const [, b, c] = store().routines;
  store().editDay(FRI, false, (items) => items.slice(0, 2));
  store().startRoutine(c.id);
  expect(store().active).toMatchObject({ title: c.title, routineId: c.id });
  expect(store().active!.exercises).toHaveLength(2);
  expect(on(WED).routine!.id).toBe(c.id);
  expect(on(FRI).routine!.id).toBe(b.id);
});

test('starting a missed routine leaves what is planned today', () => {
  const [a, b] = store().routines;
  store().startRoutine(a.id);
  expect(store().active!.routineId).toBe(a.id);
  expect(on(WED).routine!.id).toBe(b.id);
  expect(on(MON).routine!.id).toBe(a.id);
});

test('a workout on a day that was not planned still counts', () => {
  const s = weekly();
  expect(progressOf(thisWeek(s, [did(MON)], NOW))).toEqual({ done: 1, planned: 3 });
  // Its routine was archived afterwards.
  store().archiveRoutine(store().routines[0].id);
  expect(progressOf(thisWeek(weekly(), [did(MON)], NOW))).toEqual({ done: 1, planned: 3 });
  // Tuesday was a rest day.
  expect(progressOf(thisWeek(s, [did(MON), did(at('2026-12-22'))], NOW))).toEqual({ done: 2, planned: 4 });
});

test('undoing a change to one day leaves no trace of it', () => {
  const [first] = on(WED).items;
  store().editDay(WED, false, (items) => items.slice(1));
  expect(on(WED).once).toBe(true);
  store().editDay(WED, false, (items) => [first, ...items]);
  expect(on(WED).once).toBe(false);
});

test('the app icon starts today, or offers a choice on a rest day', () => {
  const opened = () => useQuickStart.getState().open;
  useQuickStart.setState({ open: false });
  runShortcut('today');
  expect(store().active!.title).toBe('Full body B');
  // With a workout going it changes nothing.
  runShortcut('quick');
  expect(opened()).toBe(false);
  store().discard();
  store().changeDay(WED, null, false);
  runShortcut('today');
  expect(store().active).toBeNull();
  expect(opened()).toBe(true);
});

test('the week list names its dates, also across two months', () => {
  expect(dayRange(at('2026-12-21'), at('2026-12-27'))).toBe('21 to 27 December');
  expect(dayRange(at('2026-12-28'), at('2027-01-03'))).toBe('28 Dec to 3 Jan');
});

test('the week list shows fewer exercise names when there is less room', () => {
  expect(linesFor(690, 5)).toBeGreaterThan(1);
  expect(linesFor(557, 7)).toBe(1);
  expect(linesFor(557, 7, 2)).toBe(1);
  expect(linesFor(1100, 0)).toBe(4);
});

test('exercises you already have are known, and never added twice', () => {
  const { id, items } = store().routines[1];
  const has = (to: Parameters<typeof alreadyIn>[0]) => alreadyIn(to, weekly(), store().active);
  const [first] = ids(items);
  expect(has({ routine: id })).toEqual(ids(items));
  store().addToRoutine(id, first);
  expect(ids(store().routines[1].items)).toEqual(ids(items));

  // Taken out for one day, it can be added back to that day, but the routine itself still has it.
  store().editDay(WED, false, (list) => list.slice(1));
  expect(has({ day: String(WED) })).not.toContain(first);
  expect(has({ day: String(WED), every: '1' })).toContain(first);

  expect(has({})).toEqual([]);
  store().start({ title: 'X', items: [] });
  store().addExercise(first);
  store().addExercise(first);
  expect(has({})).toEqual([first]);
});

test('adding to a routine starts from the muscles it trains', () => {
  const list = (...all: [string, number][]): PlanItem[] => all.map(([exerciseId, sets]) => ({ exerciseId, sets, reps: 10 }));
  // The name counts before there is anything in it, and while it only has half of it.
  expect(focusOf('Back and chest', [])).toEqual(['chest', 'back']);
  expect(focusOf('Back and chest', list(['bench-press', 3]))).toEqual(['chest', 'back']);
  expect(focusOf('Monday', [])).toEqual([]);
  // Without a telling name it's what most of the sets are for, not the few curls at the end.
  expect(focusOf('Monday', list(['bench-press', 4], ['bent-over-row', 4], ['lat-pulldown', 3], ['dumbbell-curl', 2]))).toEqual(['chest', 'back']);
  // A name that only mentions part of it doesn't win.
  expect(focusOf('Lifts and core', list(['bench-press', 4], ['bent-over-row', 4], ['plank', 2]))).toEqual(['chest', 'back', 'core']);
  // The whole body is the same as no filter.
  expect(focusOf('Full body', [])).toEqual([]);
  expect(focusOf('Upper', [])).toHaveLength(5);

  const { id } = store().routines[1];
  store().updateRoutine(id, { title: 'Back and chest', items: list(['bench-press', 3]) });
  expect(focusIn({ routine: id }, weekly(), null)).toEqual(['chest', 'back']);
  expect(focusIn({ day: String(WED) }, weekly(), null)).toEqual(['chest', 'back']);
  expect(focusIn({ day: String(THU) }, weekly(), null)).toEqual([]);
  expect(focusIn({}, weekly(), null)).toEqual([]);
  store().start({ title: 'Back and chest', items: [] });
  expect(focusIn({}, weekly(), store().active)).toEqual(['chest', 'back']);
});

describe('supersets on a day', () => {
  const pairs = (items: PlanItem[]) => runsOf(items).map((run) => run.map((i) => items[i].exerciseId).join('+'));
  const pair = (every: boolean, id: string, partner: string | null) => store().editDay(WED, every, (items) => pairItem(items, id, 0, partner));
  const own = () => store().routines.find((r) => r.id === on(WED).routine!.id)!.items;

  it('joins and separates for one day, and goes back to the usual', () => {
    const [a, b] = ids(own());
    pair(false, a, b);
    expect(pairs(on(WED).items)[0]).toBe(`${a}+${b}`);
    expect(pairs(own())[0]).toBe(a);
    pair(false, b, null);
    expect(on(WED).items).toEqual(own());
    expect(store().profile!.week!.once ?? {}).toEqual({});
  });
  it('changes the routine itself, and the day where the two are still side by side', () => {
    const [a, b, c] = ids(own());
    store().editDay(WED, false, (items) => changeItem(items, b, 0, null));
    pair(true, a, b);
    expect(pairs(own())[0]).toBe(`${a}+${b}`);
    expect(pairs(on(WED).items).slice(0, 2)).toEqual([a, c]);
  });
  it('joins the last exercise with the one above', () => {
    const [y, z] = ids(own()).slice(-2);
    pair(false, z, y);
    expect(pairs(on(WED).items).at(-1)).toBe(`${y}+${z}`);
  });
});
