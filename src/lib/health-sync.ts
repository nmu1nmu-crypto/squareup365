import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { healthHasMore, readDistance, readHeight, readMeasures, readRecovery, readWorkoutStats, saveEffort, saveMeasure, saveToHealth, unsaveMeasure, type WorkoutStats } from './health';
import { readiness } from './readiness';
import { pretending, useStore } from './store';
import type { Measure, Workout } from './types';

/** Brings in new body measurements from Apple Health. Quiet on failure, because it runs again next time the app opens. */
export async function pullMeasures(): Promise<void> {
  if (pretending() || !useStore.getState().health) return;
  useStore.getState().importMeasures(await readMeasures());
}

/** Runs now and each time the app comes back to the front. */
function useOnOpen(job: () => void) {
  useEffect(() => {
    const app = AppState.addEventListener('change', (s) => s === 'active' && job());
    job();
    return () => app.remove();
  }, [job]);
}

const pull = () => void pullMeasures().catch(() => undefined);
export const useHealthSync = () => useOnOpen(pull);

/** Saves an entry here, and in Apple Health when it's connected. */
export function logMeasure(m: Pick<Measure, 'at' | 'kg' | 'waistCm' | 'bodyFat'>): void {
  const saved = useStore.getState().addMeasure(m);
  if (useStore.getState().health && !pretending()) void saveMeasure(saved).catch(() => undefined);
}

export function removeMeasure(m: Measure): void {
  useStore.getState().deleteMeasure(m.id);
  if (!m.fromHealth && useStore.getState().health && !pretending()) void unsaveMeasure(m.id).catch(() => undefined);
}

/** One at a time and in order, so a rating never arrives before its workout, or after a newer rating. */
let saving: Promise<unknown> = Promise.resolve();
function inTurn<X>(job: () => Promise<X>): Promise<X> {
  const mine = saving.then(job);
  saving = mine.catch(() => undefined);
  return mine;
}

export function logWorkout(w: Workout): void {
  if (useStore.getState().health && !pretending()) void inTurn(() => saveToHealth(w)).catch(() => undefined);
}

/** Keeps a rating with the workout, and in Apple Health when it's connected. True means Apple Health has it. */
export async function rateWorkout(id: string, score: number | null): Promise<boolean> {
  useStore.getState().setEffort(id, score);
  if (!useStore.getState().health || pretending()) return false;
  return inTurn(() => saveEffort(id, score)).catch(() => false);
}

/** Counts how often Apple's permission sheet has been answered. */
const useAsked = create(() => 0);
export const healthAnswered = () => useAsked.setState((n) => n + 1, true);

/** Reads from Apple Health for one screen. The answer lives only as long as the screen, so it is never saved or backed up. */
function useHealthRead<X>(read: () => Promise<X | null>): X | null {
  const asked = useAsked();
  const on = useStore((s) => s.health);
  const [value, setValue] = useState<X | null>(null);
  const latest = useRef(0);
  const go = useCallback(() => {
    // `asked` is here so that new answers on Apple's sheet are read straight away.
    if (!on || asked < 0) return;
    // A slow answer to an earlier question must not replace a newer one.
    const mine = ++latest.current;
    void read().then((v) => mine === latest.current && setValue(v), () => undefined);
  }, [on, read, asked]);
  useOnOpen(go);
  return on ? value : null;
}

const readToday = async () => readiness(await readRecovery());
export const useReadiness = () => useHealthRead(readToday);
const readRecent = () => readRecovery();
export const useRecovery = () => useHealthRead(readRecent);
export const useHeight = () => useHealthRead(readHeight);
export const useWorkoutStats = (from: number, to: number) => useHealthRead(useCallback(() => readWorkoutStats(from, to), [from, to]));

export const useDistance = (from: number, to: number) => useHealthRead(useCallback(() => readDistance(from, to), [from, to]));

const NOTHING: ReadonlyMap<string, WorkoutStats> = new Map();
/** Heart rate and calories for several workouts, by workout id. Ones nothing measured are left out. Keep `list` the same between renders. */
export function useWorkoutsStats(list: Workout[]): ReadonlyMap<string, WorkoutStats> {
  const read = useCallback(async () => {
    const all = await Promise.all(list.map(async (w) => [w.id, await readWorkoutStats(w.startedAt, w.finishedAt!).catch(() => null)] as const));
    return new Map(all.flatMap(([id, s]) => (s ? [[id, s] as const] : [])));
  }, [list]);
  return useHealthRead(read) ?? NOTHING;
}

/** Apple's permission sheet has no close button and can't be given one, so we say how to leave it before it opens. */
export const HEALTH_WAY_OUT = 'Everything on Apple’s screen is optional. To leave without sharing, tap Don’t Allow. You may need to scroll down to it.';

/** Goes up when the app asks for something new, so people who closed the card are offered it once more. */
export const HEALTH_ITEMS = 2;

/** Whether Apple has new things to ask about. */
export const useHealthHasMore = () => useHealthRead(healthHasMore);
