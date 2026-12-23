import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getExercise, setCustomExercises } from '@/data/exercises';
import type { HealthMeasure } from './health';
import { toExercise } from './library';
import type { Entitlement } from './premium';
import { DEFAULT_REST } from './setup';
import type { Shared } from './share';
import { storage } from './storage';
import type { ThemeName } from './theme';
import { buildPlan, makeSets, newId, nextSession, planKey, startSets, startWorkout, suggest, targetReps, type Session } from './training';
import type { CustomExercise, Measure, Plan, PlanItem, Profile, Routine, SetEntry, Workout } from './types';

/** How the set timer is drawn, and which time it shows. `auto` follows what you're doing. */
export type TimerStyle = 'ring' | 'digits' | 'squares';
export type TimerShows = 'auto' | 'set' | 'rest' | 'total';

type State = {
  hydrated: boolean;
  draftTheme: ThemeName;
  profile: Profile | null;
  plan: Plan | null;
  active: Workout | null;
  /** The set being timed. */
  running: { setId: string; startedAt: number } | null;
  restStartedAt: number | null;
  restEndsAt: number | null;
  /** How long the last timed set took, in ms. */
  lastSetMs: number | null;
  timerStyle: TimerStyle;
  timerShows: TimerShows;
  /** Shrunk to a bar at the bottom of the workout. */
  timerSmall: boolean;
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
};

type Actions = {
  setDraftTheme(t: ThemeName): void;
  completeOnboarding(p: Omit<Profile, 'updatedAt'>): void;
  updateProfile(p: Partial<Omit<Profile, 'updatedAt'>>): void;
  setPlan(p: Plan): void;
  start(session?: Session): void;
  addExercise(exerciseId: string): void;
  removeExercise(index: number): void;
  finish(): Workout | null;
  discard(): void;
  /** Starts timing a set, which ends any rest. */
  startSet(setId: string): void;
  setTimer(change: Partial<Pick<State, 'timerStyle' | 'timerShows' | 'timerSmall'>>): void;
  startRest(): void;
  setRest(endsAt: number | null): void;
  /** Edits the active workout, or a finished one when `workoutId` is given. */
  editSet(workoutId: string | null, exercise: number, set: number, change: Partial<SetEntry>): void;
  addSet(workoutId: string | null, exercise: number): void;
  removeSet(workoutId: string | null, exercise: number): void;
  /** How hard a finished workout felt, from 1 to 10. Null clears it. */
  setEffort(id: string, score: number | null): void;
  deleteWorkout(id: string): void;
  /** Saves a new routine and returns its id. */
  createRoutine(from?: Partial<Pick<Routine, 'title' | 'items' | 'restSeconds'>>): string;
  updateRoutine(id: string, change: Partial<Pick<Routine, 'title' | 'items' | 'restSeconds'>>): void;
  deleteRoutine(id: string): void;
  addToRoutine(id: string, exerciseId: string): void;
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
  reset(): void;
};

const initial: Omit<State, 'hydrated'> = {
  draftTheme: 'green',
  profile: null,
  plan: null,
  active: null,
  running: null,
  restStartedAt: null,
  restEndsAt: null,
  lastSetMs: null,
  timerStyle: 'ring',
  timerShows: 'auto',
  timerSmall: false,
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
};

/** Keeps exercise lookups in step with the user's own exercises. Subscribed before any screen, so screens always see the new list. */
let known: CustomExercise[] | null = null;
function publishExercises({ customExercises }: { customExercises: CustomExercise[] }) {
  if (customExercises === known) return;
  known = customExercises;
  setCustomExercises(customExercises.map(toExercise));
}

const IDLE = { running: null, restStartedAt: null, restEndsAt: null, lastSetMs: null };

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
        completeOnboarding: (p) => {
          const profile = { ...p, updatedAt: Date.now() };
          set({ profile, plan: buildPlan(profile) });
        },
        updateProfile: (change) =>
          set((s) => {
            if (!s.profile) return s;
            const profile = { ...s.profile, ...change, updatedAt: Date.now() };
            return { profile, plan: s.plan?.key === planKey(profile) ? s.plan : buildPlan(profile) };
          }),
        setPlan: (plan) => set({ plan }),
        start: (session) => {
          const { active, plan, profile, workouts } = get();
          if (active || !profile || !plan) return;
          set({ active: startWorkout(session ?? nextSession(plan, workouts).session, profile, workouts), ...IDLE });
        },
        addExercise: (exerciseId) => {
          const ex = getExercise(exerciseId);
          const { profile, workouts } = get();
          if (!ex || !profile) return;
          const s = suggest(ex, targetReps(ex, profile.goal), workouts, { ...profile, place: get().active?.place ?? profile.place });
          edit(null, (w) => ({ ...w, exercises: [...w.exercises, { exerciseId, targetReps: s.reps, sets: makeSets(startSets(ex), s.kg, s.reps) }] }));
        },
        removeExercise: (index) => edit(null, (w) => ({ ...w, exercises: w.exercises.filter((_, i) => i !== index) })),
        finish: () => {
          const { active } = get();
          if (!active) return null;
          const now = Date.now();
          // Keep unticked sets inside exercises you started: a missed set is how progression knows to hold.
          const exercises = active.exercises.filter((e) => e.sets.some((s) => s.done));
          if (!exercises.length) return null;
          const done: Workout = { ...active, exercises, finishedAt: now, updatedAt: now };
          set((s) => ({ workouts: [done, ...s.workouts], active: null, ...IDLE }));
          return done;
        },
        discard: () => set({ active: null, ...IDLE }),
        startSet: (setId) => set((s) => ({ ...IDLE, running: { setId, startedAt: Date.now() }, timerShows: follow(s.timerShows) })),
        setTimer: (change) => set(change),
        startRest: () =>
          set((s) => {
            const now = Date.now();
            return {
              running: null,
              timerShows: follow(s.timerShows),
              lastSetMs: s.running && now - s.running.startedAt,
              restStartedAt: now,
              restEndsAt: now + (s.active?.restSeconds ?? s.profile?.restSeconds ?? DEFAULT_REST) * 1000,
            };
          }),
        setRest: (restEndsAt) => set(restEndsAt === null ? { restEndsAt, restStartedAt: null } : { restEndsAt }),
        editSet: (id, exercise, index, change) => editSets(id, exercise, (sets) => sets.map((s, i) => (i === index ? { ...s, ...change } : s))),
        addSet: (id, exercise) =>
          editSets(id, exercise, (sets) => {
            const last = sets[sets.length - 1];
            return [...sets, { id: newId(), kg: last?.kg ?? 0, reps: last?.reps ?? 10, rpe: null, done: id !== null }];
          }),
        removeSet: (id, exercise) => editSets(id, exercise, (sets) => (sets.length > 1 ? sets.slice(0, -1) : sets)),
        setEffort: (id, effort) => edit(id, (w) => ({ ...w, effort })),
        deleteWorkout: (id) => edit(id, (w) => ({ ...w, deletedAt: Date.now() })),
        createRoutine: (from) => {
          const routine: Routine = { id: newId(), title: '', items: [], restSeconds: get().profile?.restSeconds ?? DEFAULT_REST, ...from, updatedAt: Date.now() };
          set((s) => ({ routines: [routine, ...s.routines] }));
          return routine.id;
        },
        updateRoutine: (id, change) => set((s) => ({ routines: patch<Routine>(s.routines, id, change) })),
        deleteRoutine: (id) => set((s) => ({ routines: patch(s.routines, id, { deletedAt: Date.now() }) })),
        addToRoutine: (id, exerciseId) => {
          const ex = getExercise(exerciseId);
          const routine = get().routines.find((r) => r.id === id);
          if (!ex || !routine) return;
          const item: PlanItem = { exerciseId, sets: startSets(ex), reps: targetReps(ex, get().profile?.goal ?? 'muscle') };
          get().updateRoutine(id, { items: [...routine.items, item] });
        },
        importRoutine: ({ title, items, restSeconds, custom }) => {
          // Copies get new ids, because two accounts can't share one record.
          const ids = new Map(custom.map((c) => [c.id, newId()]));
          const now = Date.now();
          set((s) => ({ customExercises: [...custom.map((c) => ({ ...c, id: ids.get(c.id)!, updatedAt: now })), ...s.customExercises] }));
          return get().createRoutine({ title, restSeconds, items: items.map((i) => ({ ...i, exerciseId: ids.get(i.exerciseId) ?? i.exerciseId })) });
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
        reset: () => set({ ...initial }),
      };
    },
    {
      name: 'squareup365',
      version: 2,
      // Version 1 started everyone on Ember, so move them to the new default. Ice was always a deliberate choice.
      migrate: (saved, version) => {
        const s = saved as State;
        if (version >= 2) return s;
        const move = (t: ThemeName): ThemeName => (t === 'ember' ? 'green' : t);
        return { ...s, draftTheme: move(s.draftTheme), profile: s.profile && { ...s.profile, theme: move(s.profile.theme) } };
      },
      storage: createJSONStorage(() => storage),
      partialize: ({ hydrated: _, ...s }) => s,
      onRehydrateStorage: () => () =>
        useStore.setState((s) => ({
          hydrated: true,
          // A stored plan can go stale when the exercise library changes, so rebuild it if any id is gone.
          plan: s.profile && !s.plan?.sessions.every((x) => x.items.every((i) => getExercise(i.exerciseId))) ? buildPlan(s.profile) : s.plan,
        })),
    },
  ),
);

useStore.subscribe(publishExercises);
publishExercises(useStore.getState());
