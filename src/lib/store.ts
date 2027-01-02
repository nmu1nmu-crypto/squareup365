import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getExercise, setCustomExercises } from '@/data/exercises';
import type { ReadyWeek } from '@/data/ready-weeks';
import type { Aim } from './ask-types';
import type { HealthMeasure } from './health';
import { toExercise } from './library';
import { splice } from './list';
import type { Entitlement } from './premium';
import { DEFAULT_REST } from './setup';
import type { Shared } from './share';
import { storage } from './storage';
import type { ThemeName } from './theme';
import { listed, newId, opening, type Session, startSets, startWorkout, targetReps, weekStart } from './training';
import { copiesOf, sessionOf, turnsOf, type ReadyCopy } from './routine';
import type { CustomExercise, Measure, Plan, PlanItem, PlanSession, Profile, Routine, SetEntry, Workout } from './types';
import type { WatchLive } from './watch-plan';
import { withNewDoses } from './new-doses';
import { applyPlan, archive, changeDay, dropRoutine, editDay, moveDay, moveSession, nextRound, restore, roundOf, setRoutineDays, setRoutineSessions, settle, setWeek, startWeek, thisWeek, untouched, type When } from './week';

/** How the set timer is drawn, and which time it shows. `auto` follows what you're doing. */
export type TimerStyle = 'ring' | 'digits' | 'squares';
export type TimerShows = 'auto' | 'set' | 'rest' | 'total';

type State = {
  hydrated: boolean;
  draftTheme: ThemeName;
  profile: Profile | null;
  active: Workout | null;
  /** The set being timed. */
  running: { setId: string; startedAt: number } | null;
  restStartedAt: number | null;
  restEndsAt: number | null;
  /** When the live workout was paused, or null while it runs. Every clock stands at this time until it goes on. */
  pausedAt: number | null;
  /** How long the last timed set took, in ms. */
  lastSetMs: number | null;
  timerStyle: TimerStyle;
  timerShows: TimerShows;
  /** Shrunk to a bar at the bottom of the workout. */
  timerSmall: boolean;
  /** Today opens on the whole week, or on all sessions. */
  weekView: boolean;
  /** They know the button on Today that goes from days to sessions, from the tip about it or by using it. */
  viewTipSeen: boolean;
  /** They know a workout can be done without ticking sets, from the tip about it or by opening that menu. */
  trainTipSeen: boolean;
  workouts: Workout[];
  routines: Routine[];
  customExercises: CustomExercise[];
  measures: Measure[];
  /** Apple Health is connected on this device. */
  health: boolean;
  /** The HEALTH_ITEMS number when someone closed the card that offers Apple's permission sheet. Builds 26 to 29 saved true. */
  healthCardClosed: number | boolean;
  entitlement: Entitlement;
  /** The account the local data belongs to. Data is never uploaded to a different account. */
  ownerId: string | null;
  /** Local edits after this time still need uploading. */
  lastSyncedAt: number;
  /** Newest server row already pulled. */
  pullCursor: string | null;
  recordCursor: string | null;
  /** Signed in on this device. Stays true with no signal, so nobody is locked out in a basement gym. */
  signedIn: boolean;
  /** The last account signed in here. Until the data is erased, it belongs to this account. */
  accountId: string | null;
  /** Signed in and ready for the setup questions. */
  greeted: boolean;
  /** Went through everything: the welcome, the setup questions, privacy and Apple Health. */
  welcomed: boolean;
  /** The user agreed to keep a copy on our server. Null until they answer. */
  backup: boolean | null;
  /** The user agreed to send training data to the AI coach. */
  coachConsent: boolean;
  /** Agreed to have routines checked by AI, which is also told body fat or weight. Apart from the chat's own agreement. */
  askConsent: boolean;
  /** My goal. Never uploaded. */
  aims: Aim[];
  /** Workouts brought in from the Apple Watch, newest first, so the watch knows they arrived. */
  received: string[];
  /** The workout that was moved here from the watch, so the watch stops it. */
  taken: string | null;
  /** Set in Profile by the app's owner: the next time the app opens, it shows what a new person sees. */
  replayNext: boolean;
  /** The app is showing what a new person sees. Never saved as true. */
  replaying: boolean;
};

/** Only in data saved by earlier versions. */
type Saved = { plan?: Plan | null };

type Actions = {
  setDraftTheme(t: ThemeName): void;
  /** Ends setup. The week is the one they were shown, or without it one is made by our usual rules. */
  completeOnboarding(p: Omit<Profile, 'updatedAt'>, week?: { day: number; copy: ReadyCopy }[]): void;
  updateProfile(p: Partial<Omit<Profile, 'updatedAt'>>): void;
  /** Turns a suggested week into routines on these weekdays, 0 for Monday. */
  planWeek(sessions: PlanSession[], weekdays: number[], from: 'setup' | 'gympal'): void;
  /** Puts a routine, or null for rest, on a date, or on that weekday every week. The same goes for a session, this round or every round. */
  changeDay(at: When, routineId: string | null, every: boolean): void;
  /** Does one day's workout on another day this week. */
  moveDay(from: number, to: number): void;
  /** Changes the exercises for one date only, or in that day's routine. */
  editDay(at: When, every: boolean, edit: (items: PlanItem[]) => PlanItem[]): void;
  setRoutineDays(id: string, days: number[]): void;
  /** Keeps a routine in these sessions, and adds it as new ones at the end. */
  setRoutineSessions(id: string, slots: number[], extra: number): void;
  /** Moves a session to another place in the order. */
  moveSession(from: number, to: number): void;
  /** Begins again at session 1, whether or not this round is finished. */
  startRound(): void;
  /** Starts one of your routines now. If it is on another day this week, it is done today instead of then. */
  startRoutine(id: string): void;
  start(session: Session): void;
  addExercise(exerciseId: string): void;
  removeExercise(index: number): void;
  /** Puts back an exercise that was removed from the live workout. */
  insertExercise(index: number, entry: Workout['exercises'][number]): void;
  /** Moves an exercise to the end of the live workout. */
  postponeExercise(index: number): void;
  /** Does another exercise in its place in the live workout. */
  swapExercise(index: number, exerciseId: string): void;
  /** Marks every set of an exercise in the live workout done, or not done. */
  tickExercise(index: number, done: boolean): void;
  /** Saves the exercises you did sets of. `all` counts every set as done, and `time` saves how long it took and no exercises. */
  finish(keep?: 'done' | 'all' | 'time'): Workout | null;
  /** Adds a workout finished on the Apple Watch. False when it was already here. A rating that came later is still kept. */
  importWorkout(w: Workout): boolean;
  /** Carries on here with the workout the watch is doing, its clocks where they stood. */
  takeOver(live: WatchLive): void;
  discard(): void;
  /** Stops every clock of the live workout, until `resume` or the next set or rest. */
  pause(): void;
  /** Goes on with the set, the rest and the workout where they stood. */
  resume(): void;
  /** Starts timing a set, which ends any rest. */
  /** `at` is when it started, if that wasn't just now. */
  startSet(setId: string, at?: number): void;
  setTimer(change: Partial<Pick<State, 'timerStyle' | 'timerShows' | 'timerSmall'>>): void;
  startRest(): void;
  setRest(endsAt: number | null): void;
  /** Makes this rest longer, or shorter with a minus. Taking off more than is left ends it. */
  adjustRest(seconds: number): void;
  /** Edits the active workout, or a finished one when `workoutId` is given. */
  editSet(workoutId: string | null, exercise: number, set: number, change: Partial<SetEntry>): void;
  addSet(workoutId: string | null, exercise: number): void;
  /** Removes one set, or the last one. The only set stays. */
  removeSet(workoutId: string | null, exercise: number, set?: number): void;
  insertSet(workoutId: string | null, exercise: number, index: number, set: SetEntry): void;
  /** How hard a finished workout felt, from 1 to 10. Null clears it. */
  setEffort(id: string, score: number | null): void;
  deleteWorkout(id: string): void;
  /** Saves a new routine and returns its id. */
  createRoutine(from?: Partial<Pick<Routine, 'title' | 'items' | 'restSeconds' | 'from' | 'readyId'>>): string;
  /** Saves each workout of a ready-made week as a routine. With `days`, they become the person's week. */
  addWeek(w: ReadyWeek, days: number[] | null): void;
  /** Adds the routines of a goal's week, one entry for each training day. Ones already in the list are used again. */
  addGoalWeek(list: ReadyCopy[], days: number[] | null): void;
  updateRoutine(id: string, change: Partial<Pick<Routine, 'title' | 'items' | 'restSeconds'>>): void;
  deleteRoutine(id: string): void;
  /** Hides a routine from the lists and the week until it is restored. */
  archiveRoutine(id: string): void;
  restoreRoutine(id: string): void;
  addToRoutine(id: string, exerciseId: string, dose?: Pick<PlanItem, 'sets' | 'reps'>): void;
  /** Saves someone else's routine, along with any exercises they made for it. */
  importRoutine(shared: Shared): string;
  /** Creates or updates one of the user's own exercises and returns its id. */
  saveExercise(e: Omit<CustomExercise, 'id' | 'updatedAt'> & { id?: string }): string;
  deleteExercise(id: string): void;
  addMeasure(m: Pick<Measure, 'at' | 'kg' | 'waistCm' | 'bodyFat'>): Measure;
  deleteMeasure(id: string): void;
  /** Adds measurements read from Apple Health, skipping ones already here. */
  importMeasures(list: HealthMeasure[]): void;
  setHealth(on: boolean): void;
  /** Adds a goal, or replaces the one with the same id. */
  saveAim(a: Aim): void;
  deleteAim(id: string): void;
  /** How Today is laid out: by weekday or by session, and one at a time or the whole list. */
  setTodayView(bySession: boolean, all: boolean): void;
  reset(): void;
};

const initial: Omit<State, 'hydrated'> = {
  draftTheme: 'green',
  profile: null,
  active: null,
  running: null,
  restStartedAt: null,
  restEndsAt: null,
  pausedAt: null,
  lastSetMs: null,
  timerStyle: 'ring',
  timerShows: 'auto',
  timerSmall: true,
  weekView: false,
  viewTipSeen: false,
  trainTipSeen: false,
  workouts: [],
  routines: [],
  customExercises: [],
  measures: [],
  health: false,
  healthCardClosed: 0,
  entitlement: 'free',
  ownerId: null,
  lastSyncedAt: 0,
  pullCursor: null,
  recordCursor: null,
  signedIn: false,
  accountId: null,
  greeted: false,
  welcomed: false,
  backup: null,
  coachConsent: false,
  askConsent: false,
  aims: [],
  received: [],
  taken: null,
  replayNext: false,
  replaying: false,
};

/** Keeps exercise lookups in step with the user's own exercises. Subscribed before any screen, so screens always see the new list. */
let known: CustomExercise[] | null = null;
function publishExercises({ customExercises }: { customExercises: CustomExercise[] }) {
  if (customExercises === known) return;
  known = customExercises;
  setCustomExercises(customExercises.map(toExercise));
}

const IDLE = { running: null, restStartedAt: null, restEndsAt: null, pausedAt: null, lastSetMs: null };

type Clocks = Pick<State, 'active' | 'running' | 'restStartedAt' | 'restEndsAt' | 'pausedAt'>;
/** The clocks with any pause over: everything moves on by as long as it lasted. */
function resumed({ active, running, restStartedAt, restEndsAt, pausedAt }: Clocks): Clocks {
  if (pausedAt === null) return { active, running, restStartedAt, restEndsAt, pausedAt };
  const gone = Math.max(0, Date.now() - pausedAt);
  const later = (at: number | null) => at && at + gone;
  return {
    active: active && { ...active, pausedMs: (active.pausedMs ?? 0) + gone },
    running: running && { ...running, startedAt: running.startedAt + gone },
    restStartedAt: later(restStartedAt),
    restEndsAt: later(restEndsAt),
    pausedAt: null,
  };
}

/** When this rest will run out. Null without one, and while the workout is paused, because then nobody knows. */
export const restDue = (s: Pick<State, 'restEndsAt' | 'pausedAt'>): number | null => (s.pausedAt === null ? s.restEndsAt : null);

/** What the practice tour may change on screen. Everything the person has made is in here, so nothing done during the tour can stay. */
const PRACTISED = ['profile', 'active', 'running', 'restStartedAt', 'restEndsAt', 'pausedAt', 'lastSetMs', 'timerShows', 'timerSmall', 'weekView', 'workouts', 'routines', 'customExercises', 'measures', 'aims'] as const satisfies (keyof State)[];
type Practised = Pick<State, (typeof PRACTISED)[number]>;
/** The person's own data while the practice tour has the screens. This is what gets saved on the device then, so closing the app halfway loses nothing. */
let kept: Practised | null = null;

/** True while the screens show practice data. None of it may be backed up, sent to Apple Health or announced. */
export const practising = (): boolean => kept !== null;

/** Everything on this device while the app shows what a new person sees. Like `kept`, this is what gets saved then. */
let own: Omit<State, 'hydrated'> | null = null;

/** True while the screens show anything but the person's real data, so none of it may be backed up or sent to Apple Health or the watch. */
export const pretending = (): boolean => kept !== null || own !== null;

/** The real data while the app shows what a new person sees. */
export const ownData = (): Omit<State, 'hydrated'> | null => own;

/** Puts everything aside and starts again as a new person would. The practice tour can run inside this. */
function beginReplay(): void {
  const s = useStore.getState();
  own = { ...(Object.fromEntries(Object.keys(initial).map((k) => [k, s[k as keyof typeof initial]])) as Omit<State, 'hydrated'>), replayNext: false };
  useStore.setState({ ...initial, replaying: true });
}

/** Throws away everything done as a new person and puts the real data back. */
export function endReplay(): void {
  if (!own) return;
  const real = own;
  own = null;
  kept = null;
  useStore.setState(real);
}

/** Puts the person's data aside and shows `view` instead. */
export function beginPractice(view: Partial<Practised>): void {
  const s = useStore.getState();
  kept ??= Object.fromEntries(PRACTISED.map((k) => [k, s[k]])) as Practised;
  useStore.setState(view);
}

/** Throws away everything done since `beginPractice`. */
export function endPractice(): void {
  if (!kept) return;
  const mine = kept;
  kept = null;
  useStore.setState(mine);
}

/** Puts a finished workout in the history. */
function withWorkout(s: State, w: Workout): Partial<State> {
  // With every session done, this one belongs to the next round.
  const ended = s.profile?.week?.round === undefined ? null : roundOf({ profile: s.profile, routines: s.routines }, s.workouts).endedAt;
  const later = ended !== null && w.finishedAt! > ended;
  const workouts = [w, ...s.workouts].sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
  return { workouts, ...(later && { profile: nextRound(s.profile!, ended) }) };
}

/** Looking at the other time lasts until the next set or rest starts. Total stays until you change it. */
const follow = (s: TimerShows): TimerShows => (s === 'total' ? 'total' : 'auto');

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => {
      const edit = (workoutId: string | null, fn: (w: Workout) => Workout) => {
        const touch = (w: Workout) => ({ ...fn(w), updatedAt: Date.now() });
        if (workoutId === null) set((s) => ({ active: s.active && touch(s.active) }));
        else set((s) => ({ workouts: s.workouts.map((w) => (w.id === workoutId ? touch(w) : w)) }));
      };
      const editSets = (workoutId: string | null, exercise: number, fn: (sets: SetEntry[]) => SetEntry[]) =>
        edit(workoutId, (w) => ({ ...w, exercises: w.exercises.map((e, i) => (i === exercise ? { ...e, sets: fn(e.sets) } : e)) }));

      const patch = <X extends Routine | CustomExercise | Measure>(list: X[], id: string, change: Partial<X>): X[] => list.map((x) => (x.id === id ? { ...x, ...change, updatedAt: Date.now() } : x));

      return {
        ...initial,
        hydrated: false,
        setDraftTheme: (draftTheme) => set({ draftTheme }),
        setTodayView: (bySession, weekView) =>
          set((s) => {
            if (!s.profile || !!s.profile.bySession === bySession) return { weekView };
            const now = Date.now();
            // The first round takes in what was already done this week.
            const week = s.profile.week && bySession ? { ...s.profile.week, round: s.profile.week.round ?? weekStart(now).getTime() } : s.profile.week;
            return { weekView, profile: { ...s.profile, bySession, week, updatedAt: now } };
          }),
        moveSession: (from, to) => set((s) => (s.profile ? { profile: moveSession({ profile: s.profile, routines: s.routines }, from, to) } : s)),
        startRound: () => set((s) => (s.profile ? { profile: nextRound(s.profile, roundOf({ profile: s.profile, routines: s.routines }, s.workouts).endedAt ?? Date.now()) } : s)),
        completeOnboarding: (p, week) => {
          const profile = { ...p, updatedAt: Date.now() };
          set((s) => (week ? startWeek({ profile, routines: s.routines }, week) : settle({ profile, routines: s.routines }, null)));
        },
        updateProfile: (change) =>
          set((s) => {
            if (!s.profile) return s;
            const now = Date.now();
            const profile = { ...s.profile, ...change, updatedAt: now };
            const { restSeconds } = change;
            if (!restSeconds || !s.routines.some(untouched)) return { profile };
            // Suggested routines follow your usual rest until you change them.
            return { profile, routines: s.routines.map((r) => (untouched(r) && !r.deletedAt ? { ...r, restSeconds, madeAt: now, updatedAt: now } : r)) };
          }),
        planWeek: (sessions, weekdays, from) => set((s) => (s.profile ? applyPlan({ profile: s.profile, routines: s.routines }, sessions, weekdays, from) : s)),
        changeDay: (at, routineId, every) => set((s) => (s.profile ? { profile: changeDay(s.profile, at, routineId, every) } : s)),
        moveDay: (from, to) => set((s) => (s.profile ? { profile: moveDay({ profile: s.profile, routines: s.routines }, from, to) } : s)),
        editDay: (at, every, fn) => set((s) => (s.profile ? editDay({ profile: s.profile, routines: s.routines }, at, every, fn) : s)),
        setRoutineDays: (id, days) => set((s) => (s.profile ? { profile: setRoutineDays(s.profile, id, days) } : s)),
        setRoutineSessions: (id, slots, extra) => set((s) => (s.profile ? { profile: setRoutineSessions({ profile: s.profile, routines: s.routines }, id, slots, extra) } : s)),
        startRoutine: (id) => {
          const { active, profile, routines, workouts, start, moveDay } = get();
          const routine = routines.find((r) => r.id === id);
          if (active || !profile || !routine) return;
          if (profile.bySession) {
            const session = roundOf({ profile, routines }, workouts).sessions.find((d) => d.routine.id === id && !d.workout);
            return start(sessionOf(routine, session?.items));
          }
          const week = thisWeek({ profile, routines }, workouts);
          const today = week.find((d) => d.today)!;
          const open = week.filter((d) => d.routine?.id === id && !d.workout);
          // A missed day never pushes out what is planned today.
          const from = today.workout ? undefined : (open.find((d) => d.today) ?? open.find((d) => !d.past) ?? (today.routine ? undefined : open[0]));
          if (from && !from.today) moveDay(from.at, today.at);
          start(sessionOf(routine, from?.items));
        },
        start: (session) => {
          const { active, profile, workouts } = get();
          if (active || !profile) return;
          set({ active: startWorkout(session, profile, workouts), ...IDLE });
        },
        addExercise: (exerciseId) => {
          const ex = getExercise(exerciseId);
          const { profile, workouts } = get();
          if (!ex || !profile || get().active?.exercises.some((e) => e.exerciseId === exerciseId)) return;
          const entry = opening(ex, { sets: startSets(ex), reps: targetReps(ex, profile) }, workouts, { ...profile, place: get().active?.place ?? profile.place });
          edit(null, (w) => ({ ...w, exercises: [...w.exercises, entry] }));
        },
        removeExercise: (index) => edit(null, (w) => ({ ...w, exercises: w.exercises.filter((_, i) => i !== index) })),
        insertExercise: (index, entry) => edit(null, (w) => ({ ...w, exercises: splice(w.exercises, index, 0, entry) })),
        postponeExercise: (index) => edit(null, (w) => ({ ...w, exercises: [...splice(w.exercises, index, 1), w.exercises[index]] })),
        swapExercise: (index, exerciseId) => {
          const ex = getExercise(exerciseId);
          const { active, profile, workouts } = get();
          const old = active?.exercises[index];
          if (!ex || !profile || !old) return;
          // Sets already done stay logged, and the new exercise takes the ones that were left.
          const done = old.sets.filter((x) => x.done);
          const left = old.sets.length - done.length || startSets(ex);
          edit(null, (w) => ({ ...w, exercises: splice(w.exercises, index, 1, ...(done.length ? [{ ...old, sets: done }] : []), { ...opening(ex, { sets: left, reps: targetReps(ex, profile) }, workouts, { ...profile, place: active.place }), ...(old.group && { group: old.group }) }) }));
        },
        tickExercise: (index, done) => editSets(null, index, (sets) => sets.map((s) => ({ ...s, done }))),
        finish: (keep = 'done') => {
          const { active } = resumed(get());
          if (!active) return null;
          const now = Date.now();
          // Keep unticked sets inside exercises you started: a missed set is how progression knows to hold.
          const kept = keep === 'time' ? [] : active.exercises.filter((e) => keep === 'all' || e.sets.some((s) => s.done));
          if (!kept.length && keep !== 'time') return null;
          const exercises = kept.map((e) => ({ ...e, sets: e.sets.map(({ old: _, ...s }) => (keep === 'all' ? { ...s, done: true } : s)) }));
          const done: Workout = { ...active, exercises, finishedAt: now, updatedAt: now };
          set((s) => ({ ...withWorkout(s, done), active: null, ...IDLE }));
          return done;
        },
        importWorkout: (w) => {
          const old = get().workouts.find((x) => x.id === w.id);
          set((s) => ({
            // What was changed or deleted here since stays that way.
            ...(!old ? withWorkout(s, w) : w.effort && !old.effort && !old.deletedAt ? { workouts: s.workouts.map((x) => (x.id === w.id ? { ...x, effort: w.effort, updatedAt: Date.now() } : x)) } : {}),
            received: [w.id, ...s.received.filter((id) => id !== w.id)].slice(0, 30),
          }));
          return !old;
        },
        takeOver: (live) => {
          const { active, profile } = get();
          if (active || !profile || !live.workout) return;
          const now = Date.now();
          // Paused there, it stays paused here.
          const { pausedAt, restUntil: restEndsAt } = live;
          const next = live.at === null ? undefined : live.workout.exercises.find((e) => e.exerciseId === live.rows[live.at!].exerciseId)?.sets.find((s) => !s.done);
          set((s) => ({
            active: { ...live.workout!, pausedMs: live.pausedMs, updatedAt: now },
            ...IDLE,
            pausedAt,
            timerShows: follow(s.timerShows),
            ...(live.holdFrom !== null && next ? { running: { setId: next.id, startedAt: live.holdFrom } } : restEndsAt !== null && restEndsAt > (pausedAt ?? now) && { restEndsAt, restStartedAt: live.restFrom ?? now }),
            taken: live.id,
          }));
        },
        discard: () => set({ active: null, ...IDLE }),
        pause: () => set((s) => (s.active && s.pausedAt === null ? { pausedAt: Date.now() } : s)),
        resume: () => set((s) => (s.pausedAt === null ? s : resumed(s))),
        startSet: (setId, at = Date.now()) => set((s) => ({ active: resumed(s).active, ...IDLE, running: { setId, startedAt: at }, timerShows: follow(s.timerShows) })),
        setTimer: (change) => set(change),
        startRest: () =>
          set((before) => {
            const s = { ...before, ...resumed(before) };
            const now = Date.now();
            return {
              active: s.active,
              pausedAt: null,
              running: null,
              timerShows: follow(s.timerShows),
              lastSetMs: s.running && now - s.running.startedAt,
              restStartedAt: now,
              restEndsAt: now + (s.active?.restSeconds ?? s.profile?.restSeconds ?? DEFAULT_REST) * 1000,
            };
          }),
        setRest: (restEndsAt) => set(restEndsAt === null ? { restEndsAt, restStartedAt: null } : { restEndsAt }),
        adjustRest: (seconds) =>
          set((s) => {
            if (s.restEndsAt === null) return s;
            const now = s.pausedAt ?? Date.now();
            // After the rest has run out, added time counts from now.
            return { restEndsAt: Math.max(now, Math.max(now, s.restEndsAt) + seconds * 1000) };
          }),
        editSet: (id, exercise, index, change) => editSets(id, exercise, (sets) => {
            const was = sets[index]?.kg;
            // In a live workout a new weight carries on to the sets still to do, unless they were given their own.
            const follows = (s: SetEntry, i: number) => id === null && change.kg !== undefined && i > index && !s.done && s.kg === was;
            // A number you give is yours, so it stops being shown as last time's.
            const own = (s: SetEntry): SetEntry => (s.old ? { ...s, old: { kg: s.old.kg && change.kg === undefined, reps: s.old.reps && change.reps === undefined } } : s);
            return sets.map((s, i) => (i === index ? { ...own(s), ...change } : follows(s, i) ? { ...s, kg: change.kg!, old: s.old && { ...s.old, kg: false } } : s));
          }),
        addSet: (id, exercise) =>
          editSets(id, exercise, (sets) => {
            const last = sets[sets.length - 1];
            return [...sets, { id: newId(), kg: last?.kg ?? 0, reps: last?.reps ?? 10, rpe: null, done: id !== null }];
          }),
        removeSet: (id, exercise, index = -1) => editSets(id, exercise, (sets) => (sets.length > 1 ? splice(sets, index, 1) : sets)),
        insertSet: (id, exercise, index, entry) => editSets(id, exercise, (sets) => splice(sets, index, 0, entry)),
        setEffort: (id, effort) => edit(id, (w) => ({ ...w, effort })),
        deleteWorkout: (id) => edit(id, (w) => ({ ...w, deletedAt: Date.now() })),
        createRoutine: (from) => {
          const routine: Routine = { id: newId(), title: '', items: [], ...from, restSeconds: from?.restSeconds ?? get().profile?.restSeconds ?? DEFAULT_REST, updatedAt: Date.now() };
          set((s) => ({ routines: [routine, ...s.routines] }));
          return routine.id;
        },
        addWeek: (w, days) =>
          set((s) => {
            const now = Date.now();
            const made = copiesOf(w).map((c): Routine => ({ id: newId(), ...c, updatedAt: now }));
            const profile = days && s.profile ? setWeek(s.profile, turnsOf(w, days).map((d) => ({ day: d.day, routineId: made[d.workout].id })), now) : s.profile;
            return { routines: [...made, ...s.routines], profile };
          }),
        addGoalWeek: (list, days) =>
          set((s) => {
            const now = Date.now();
            const all = [...s.routines];
            const ids = list.map((c) => {
              const mine = all.find((r) => r.readyId === c.readyId && listed(r));
              if (mine) return mine.id;
              const made: Routine = { id: newId(), ...c, updatedAt: now };
              all.unshift(made);
              return made.id;
            });
            return { routines: all, profile: days && s.profile ? setWeek(s.profile, days.map((day, i) => ({ day, routineId: ids[i] })), now) : s.profile };
          }),
        updateRoutine: (id, change) => set((s) => ({ routines: patch<Routine>(s.routines, id, change) })),
        deleteRoutine: (id) => set((s) => ({ routines: patch(s.routines, id, { deletedAt: Date.now() }), profile: s.profile && dropRoutine(s.profile, id) })),
        archiveRoutine: (id) => set((s) => (s.profile ? archive({ profile: s.profile, routines: s.routines }, id) : s)),
        restoreRoutine: (id) => set((s) => (s.profile ? restore({ profile: s.profile, routines: s.routines }, id) : s)),
        addToRoutine: (id, exerciseId, dose) => {
          const ex = getExercise(exerciseId);
          const routine = get().routines.find((r) => r.id === id);
          if (!ex || !routine || routine.items.some((i) => i.exerciseId === exerciseId)) return;
          const item: PlanItem = { exerciseId, sets: startSets(ex), reps: targetReps(ex, get().profile ?? { goal: 'muscle' }), ...dose };
          get().updateRoutine(id, { items: [...routine.items, item] });
        },
        importRoutine: ({ title, items, restSeconds, custom }) => {
          // Copies get new ids, because two accounts can't share one record.
          const ids = new Map(custom.map((c) => [c.id, newId()]));
          const now = Date.now();
          set((s) => ({ customExercises: [...custom.map((c) => ({ ...c, id: ids.get(c.id)!, updatedAt: now })), ...s.customExercises] }));
          return get().createRoutine({ title, restSeconds, from: 'friend', items: items.map((i) => ({ ...i, exerciseId: ids.get(i.exerciseId) ?? i.exerciseId })) });
        },
        saveExercise: ({ id, ...e }) => {
          if (id) {
            set((s) => ({ customExercises: patch(s.customExercises, id, e) }));
            return id;
          }
          const made: CustomExercise = { ...e, id: newId(), updatedAt: Date.now() };
          set((s) => ({ customExercises: [made, ...s.customExercises] }));
          return made.id;
        },
        // Past workouts still need its name, so it is only hidden from lists and taken out of routines.
        deleteExercise: (id) =>
          set((s) => ({
            customExercises: patch(s.customExercises, id, { deletedAt: Date.now() }),
            routines: s.routines.map((r) => (r.items.some((i) => i.exerciseId === id) ? { ...r, items: r.items.filter((i) => i.exerciseId !== id), updatedAt: Date.now() } : r)),
          })),
        addMeasure: (m) => {
          const made: Measure = { ...m, id: newId(), updatedAt: Date.now() };
          set((s) => ({ measures: [...s.measures, made] }));
          return made;
        },
        deleteMeasure: (id) => set((s) => ({ measures: patch(s.measures, id, { deletedAt: Date.now() }) })),
        importMeasures: (list) =>
          set((s) => {
            const have = new Set(s.measures.map((m) => m.id));
            const fresh = list.filter((x) => !have.has(x.id)).map((x) => ({ ...x, fromHealth: true, updatedAt: Date.now() }));
            return fresh.length ? { measures: [...s.measures, ...fresh] } : s;
          }),
        setHealth: (health) => set({ health }),
        saveAim: (aim) => set((s) => ({ aims: s.aims.some((a) => a.id === aim.id) ? s.aims.map((a) => (a.id === aim.id ? aim : a)) : [aim, ...s.aims] })),
        deleteAim: (id) => set((s) => ({ aims: s.aims.filter((a) => a.id !== id) })),
        reset: () => {
          kept = null;
          // Erasing as a pretend new person clears only what that person did.
          set({ ...initial, replaying: own !== null });
        },
      };
    },
    {
      name: 'squareup365',
      version: 4,
      migrate: (old, version) => {
        const saved = version < 4 ? withNewDoses(old as State) : old;
        // Up to version 2 the big timer took over when a set started. Now the list stays, and the big timer is a tap away.
        const s = version < 3 ? { ...(saved as State), timerSmall: true } : (saved as State);
        if (version >= 2) return s;
        // Version 1 started everyone on Ember, so move them to the new default. Ice was always a deliberate choice.
        const move = (t: ThemeName): ThemeName => (t === 'ember' ? 'green' : t);
        return { ...s, draftTheme: move(s.draftTheme), profile: s.profile && { ...s.profile, theme: move(s.profile.theme) } };
      },
      storage: createJSONStorage(() => storage),
      partialize: ({ hydrated: _, plan: __, ...s }: State & Actions & Saved) => ({ ...s, ...kept, ...own }),
      onRehydrateStorage: () => () => {
        // What was just read from the device is the real data.
        own = null;
        // Before December 2026 the weekly plan was kept apart from the person's routines. Turn it into routines once.
        useStore.setState((s: State & Saved) => ({ plan: undefined, ...(s.profile && settle({ profile: s.profile, routines: s.routines }, s.plan ?? null)) }));
        // Saves straight away that this was the one time.
        if (useStore.getState().replayNext) beginReplay();
        useStore.setState({ hydrated: true });
      },
    },
  ),
);

useStore.subscribe(publishExercises);
publishExercises(useStore.getState());
