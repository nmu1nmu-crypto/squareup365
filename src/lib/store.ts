import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getExercise } from '@/data/exercises';
import type { Entitlement } from './premium';
import { storage } from './storage';
import type { ThemeName } from './theme';
import { buildPlan, makeSets, newId, nextSession, planKey, startWorkout, suggest, targetReps } from './training';
import type { Plan, PlanSession, Profile, SetEntry, Workout } from './types';

export const REST_SECONDS = 90;

type State = {
  hydrated: boolean;
  draftTheme: ThemeName;
  profile: Profile | null;
  plan: Plan | null;
  active: Workout | null;
  restEndsAt: number | null;
  workouts: Workout[];
  entitlement: Entitlement;
  /** The account the local data belongs to. Data is never uploaded to a different account. */
  ownerId: string | null;
  /** Local edits after this time still need uploading. */
  lastSyncedAt: number;
  /** Newest server row already pulled. */
  pullCursor: string | null;
  /** The user agreed to send training data to the AI coach. */
  coachConsent: boolean;
};

type Actions = {
  setDraftTheme(t: ThemeName): void;
  completeOnboarding(p: Omit<Profile, 'updatedAt'>): void;
  updateProfile(p: Partial<Omit<Profile, 'updatedAt'>>): void;
  setPlan(p: Plan): void;
  start(session?: PlanSession): void;
  addExercise(exerciseId: string): void;
  removeExercise(index: number): void;
  finish(): Workout | null;
  discard(): void;
  startRest(): void;
  setRest(endsAt: number | null): void;
  /** Edits the active workout, or a finished one when `workoutId` is given. */
  editSet(workoutId: string | null, exercise: number, set: number, change: Partial<SetEntry>): void;
  addSet(workoutId: string | null, exercise: number): void;
  removeSet(workoutId: string | null, exercise: number): void;
  deleteWorkout(id: string): void;
  reset(): void;
};

const initial: Omit<State, 'hydrated'> = {
  draftTheme: 'green',
  profile: null,
  plan: null,
  active: null,
  restEndsAt: null,
  workouts: [],
  entitlement: 'free',
  ownerId: null,
  lastSyncedAt: 0,
  pullCursor: null,
  coachConsent: false,
};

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
          set({ active: startWorkout(session ?? nextSession(plan, workouts).session, profile.place, workouts), restEndsAt: null });
        },
        addExercise: (exerciseId) => {
          const ex = getExercise(exerciseId);
          const { profile, workouts } = get();
          if (!ex || !profile) return;
          const s = suggest(ex, targetReps(ex, profile.goal), workouts, get().active?.place ?? profile.place);
          edit(null, (w) => ({ ...w, exercises: [...w.exercises, { exerciseId, targetReps: s.reps, sets: makeSets(3, s.kg, s.reps) }] }));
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
          set((s) => ({ workouts: [done, ...s.workouts], active: null, restEndsAt: null }));
          return done;
        },
        discard: () => set({ active: null, restEndsAt: null }),
        startRest: () => set({ restEndsAt: Date.now() + REST_SECONDS * 1000 }),
        setRest: (restEndsAt) => set({ restEndsAt }),
        editSet: (id, exercise, index, change) => editSets(id, exercise, (sets) => sets.map((s, i) => (i === index ? { ...s, ...change } : s))),
        addSet: (id, exercise) =>
          editSets(id, exercise, (sets) => {
            const last = sets[sets.length - 1];
            return [...sets, { id: newId(), kg: last?.kg ?? 0, reps: last?.reps ?? 10, rpe: null, done: id !== null }];
          }),
        removeSet: (id, exercise) => editSets(id, exercise, (sets) => (sets.length > 1 ? sets.slice(0, -1) : sets)),
        deleteWorkout: (id) => edit(id, (w) => ({ ...w, deletedAt: Date.now() })),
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
