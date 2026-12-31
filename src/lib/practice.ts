import { create } from 'zustand';
import { getExercise } from '@/data/exercises';
import type { Host } from './page-scroll';
import { nameOf, sessionOf } from './routine';
import { beginPractice, endPractice, practising, useStore } from './store';
import { HALF_WAY, TOUR_STEPS, type SpotId, type TourTalk } from './tour-steps';
import { finished, listed, nextRoutine, startWorkout } from './training';
import type { PlanItem, Profile, Routine, Week, Workout } from './types';
import { useUndo } from './undo';
import { dateKey, EMPTY_WEEK, nextPlanned, planFor, roundOf, thisWeek } from './week';

/**
 * The practice tour: a pretend workout on the live screens, then a look around. The screens read the store as always,
 * so the tour lends them a copy (see `beginPractice`) and gives the person's own data back when it ends.
 */
type Tour = {
  /** The offer, a step, the pause half way, the goodbye, or null when there's no tour. */
  at: 'offer' | number | 'half' | 'end' | null;
  own: boolean;
  examples: boolean;
};
export const useTour = create<Tour>(() => ({ at: null, own: true, examples: false }));

// ---------------------------------------------------------------- what is on the screens

/** For people with nothing planned. Everyone can do it, with nothing. */
const STAND_IN: Routine = {
  id: 'practice',
  title: 'Practice workout',
  items: [{ exerciseId: 'bodyweight-squat', sets: 3, reps: 10 }, { exerciseId: 'push-up', sets: 3, reps: 10 }, { exerciseId: 'glute-bridge', sets: 3, reps: 10 }],
  restSeconds: 90,
  updatedAt: 0,
};

const counted = (i: PlanItem) => i.sets > 1 && !!getExercise(i.exerciseId) && !getExercise(i.exerciseId)!.timed;
/** The same exercises, in a shape the steps can count on: no supersets, because they put off the rest, and one with sets of reps first. */
function plain(items: PlanItem[]): PlanItem[] {
  const list = items.map(({ group: _, ...i }) => i);
  const first = list.findIndex(counted);
  return first > 0 ? [list[first], ...list.filter((_, i) => i !== first)] : list;
}
const fitting = (items: PlanItem[]) => items.length > 1 && counted(plain(items)[0]);

type Own = { profile: Profile; routines: Routine[]; workouts: Workout[] };

/** What the screens show during the tour: the person's own next workout ready to start, whatever they've done today. */
export function practiceView({ profile, routines, workouts }: Own, now = Date.now()): Own & { own: boolean } {
  const today = dateKey(now);
  const log = workouts.filter((w) => !w.finishedAt || dateKey(w.finishedAt) !== today);
  const mine = { profile, routines };
  const view = (change: Partial<Profile>, list = routines) => ({
    workouts: log,
    routines: list.map((r) => ({ ...r, items: plain(r.items) })),
    profile: { ...profile, justTrain: false, muteRest: true, ...change },
  });
  const week: Week = profile.week ?? EMPTY_WEEK(now);

  if (profile.bySession) {
    const next = roundOf(mine, log, now).next;
    if (next && fitting(next.items)) {
      const turn = Object.fromEntries(Object.entries(week.turn ?? {}).map(([k, c]) => [k, c.items ? { ...c, items: plain(c.items) } : c]));
      return { ...view({ week: { ...week, turn } }), own: true };
    }
  }
  const upcoming = [planFor(now, mine), nextPlanned(now, mine)].find((d) => d?.routine && fitting(d.items));
  const left = nextRoutine(routines.filter((r) => fitting(r.items)), log);
  const pick = upcoming ? { routine: upcoming.routine!, items: upcoming.items } : left ? { routine: left, items: left.items } : null;
  const { routine, items } = pick ?? { routine: STAND_IN, items: STAND_IN.items };
  const once = { ...week.once, [today]: { routineId: routine.id, items: plain(items) } };
  return { ...view({ bySession: false, week: { ...week, once } }, pick ? routines : [STAND_IN, ...routines]), own: !!pick };
}

const DAY = 86_400_000;
/** Made-up workouts, so History has something to show. */
export function exampleWorkouts({ profile, routines }: Pick<Own, 'profile' | 'routines'>, now = Date.now()): Workout[] {
  const list = routines.filter((r) => listed(r) && fitting(r.items)).slice(0, 3);
  const from = list.length ? list : [STAND_IN];
  return [1, 3, 6, 8, 10, 13, 15].map((ago, n) => {
    const end = new Date(now - ago * DAY).setHours(18, 40, 0, 0);
    const w = startWorkout(sessionOf(from[n % from.length]), profile, [], end - (38 + (n % 3) * 5) * 60_000);
    return { ...w, finishedAt: end, exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, reps: Math.max(1, s.reps - (ago > 7 ? 1 : 0)), done: true })) })) };
  });
}

// ---------------------------------------------------------------- going through it

/** A workout that's under way must be finished first, because the tour needs that screen. */
export const canTour = (): boolean => !!useStore.getState().profile && !useStore.getState().active;

export function startTour(): void {
  const { profile, routines, workouts } = useStore.getState();
  if (!profile || !canTour()) return;
  const { own, ...view } = practiceView({ profile, routines, workouts });
  useUndo.setState({ offer: null });
  beginPractice({ ...view, weekView: false, timerSmall: true, timerShows: 'auto' });
  useTour.setState({ at: 0, own, examples: false });
}

/** Leaves from anywhere, with everything as it was. */
export function stopTour(): void {
  endPractice();
  useTour.setState({ at: null });
}

/** Practice is over, with a word about what's next. */
export function wrapUp(): void {
  endPractice();
  useTour.setState({ at: 'end' });
}

export function nextStep(): void {
  const { at } = useTour.getState();
  if (at === 'half') return useTour.setState({ at: HALF_WAY });
  if (typeof at !== 'number') return;
  const to = at + 1;
  if (to === TOUR_STEPS.length) return wrapUp();
  if (to === HALF_WAY) {
    useStore.getState().discard();
    return useTour.setState({ at: 'half' });
  }
  if (TOUR_STEPS[to].path === '/history' && practising()) {
    const { profile, routines, workouts } = useStore.getState();
    const examples = finished(workouts).length < 3;
    if (examples) useStore.setState({ workouts: exampleWorkouts({ profile: profile!, routines }) });
    useTour.setState({ examples });
  }
  useTour.setState({ at: to });
}

export const stepNow = () => {
  const { at } = useTour.getState();
  return typeof at === 'number' ? TOUR_STEPS[at] : null;
};

/** A page says something was tapped. It only matters when that is what the tour is waiting for. */
export function did(id: SpotId): void {
  if (stepNow()?.tap === id) nextStep();
}

/** A menu closed, however that was done. */
export function menuClosed(): void {
  if (stepNow()?.sheet) nextStep();
}

/** What a tap does to the workout shows in the store, so those steps are noticed here. */
useStore.subscribe((s, prev) => {
  if (!practising()) return;
  const tap = stepNow()?.tap;
  if (tap === 'start') {
    if (s.active && !prev.active) nextStep();
  } else if (tap === 'action') {
    if (stepNow()!.lit ? s.running && !prev.running : s.restEndsAt && !prev.restEndsAt) nextStep();
  } else if (tap === 'plus10') {
    // A rest that runs out first has shown what it does, too.
    if (prev.restEndsAt && (!s.restEndsAt || s.restEndsAt > prev.restEndsAt)) nextStep();
  }
});

/** What the steps say depends on the exercise that's up. */
export function talk(): TourTalk {
  const { active, profile } = useStore.getState();
  const { own, examples } = useTour.getState();
  const entry = active?.exercises[0];
  return { exercise: entry && getExercise(entry.exerciseId), set: entry?.sets[0], unit: profile?.unit ?? 'kg', own, examples };
}

/** What could be started this minute, for the last page. Null on a rest day. */
export function readyToStart(): { id: string; name: string } | null {
  const { profile, routines, workouts, active } = useStore.getState();
  if (!profile || active) return null;
  const today = thisWeek({ profile, routines }, workouts).find((d) => d.today)!;
  if (today.workout) return null;
  const up = profile.bySession ? roundOf({ profile, routines }, workouts).next : today;
  return up?.routine && up.items.length ? { id: up.routine.id, name: nameOf(up.routine) } : null;
}

/** Whether the plan is still at its very first session. */
export function freshPlan(): boolean {
  const { profile, routines, workouts } = useStore.getState();
  return !!profile?.bySession && !finished(workouts).length && roundOf({ profile, routines }, workouts).sessions.length > 0;
}

// ---------------------------------------------------------------- where things are

const spots = new Map<SpotId, Host>();
const refs = new Map<SpotId, (view: Host | null) => void>();
/** Marks something on a page for the tour to light up: `<View ref={spot('start')}>`. */
export function spot(id: SpotId): (view: Host | null) => void {
  if (!refs.has(id)) refs.set(id, (view) => void (view ? spots.set(id, view) : spots.delete(id)));
  return refs.get(id)!;
}
export const spotAt = (id: SpotId): Host | undefined => spots.get(id);
