import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { healthHasMore, readHeight, readMeasures, readRecovery, readWorkoutStats, saveMeasure, unsaveMeasure } from './health';
import { readiness } from './readiness';
import { useStore } from './store';
import type { Measure } from './types';

/** Brings in new body measurements from Apple Health. Quiet on failure, because it runs again next time the app opens. */
export async function pullMeasures(): Promise<void> {
  if (!useStore.getState().health) return;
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
  if (useStore.getState().health) void saveMeasure(saved).catch(() => undefined);
}

export function removeMeasure(m: Measure): void {
  useStore.getState().deleteMeasure(m.id);
  if (!m.fromHealth && useStore.getState().health) void unsaveMeasure(m.id).catch(() => undefined);
}

/** Counts how often Apple's permission sheet has been answered. */
const useAsked = create(() => 0);
export const healthAnswered = () => useAsked.setState((n) => n + 1, true);

/** Reads from Apple Health for one screen. The answer lives only as long as the screen, so it is never saved or backed up. */
function useHealthRead<X>(read: () => Promise<X | null>): X | null {
  const asked = useAsked();
  const on = useStore((s) => s.health);
  const [value, setValue] = useState<X | null>(null);
  const go = useCallback(() => {
    // `asked` is here so that new answers on Apple's sheet are read straight away.
    if (on && asked >= 0) void read().then(setValue, () => undefined);
  }, [on, read, asked]);
  useOnOpen(go);
  return on ? value : null;
}

const readToday = async () => readiness(await readRecovery());
export const useReadiness = () => useHealthRead(readToday);
export const useHeight = () => useHealthRead(readHeight);
export const useWorkoutStats = (from: number, to: number) => useHealthRead(useCallback(() => readWorkoutStats(from, to), [from, to]));
/** Apple's permission sheet has no close button and can't be given one, so we say how to leave it before it opens. */
export const HEALTH_WAY_OUT = 'Everything on Apple’s screen is optional. To leave without sharing, tap Don’t Allow. You may need to scroll down to it.';

/** Whether Apple has new things to ask about. */
export const useHealthHasMore = () => useHealthRead(healthHasMore);
