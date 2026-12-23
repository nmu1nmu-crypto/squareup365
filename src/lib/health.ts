import type { Recovery } from './readiness';
import type { Measure, Workout } from './types';

/** One reading from Apple Health. Each carries a single value. */
export type HealthMeasure = Pick<Measure, 'id' | 'at' | 'kg' | 'waistCm' | 'bodyFat'>;
export type WorkoutStats = { average: number; highest: number; kcal: number | null };

// Apple Health exists only on iOS. health.ios.ts has the real version.
export const healthAvailable = () => false;
export async function connectHealth(): Promise<boolean> {
  return false;
}
export async function healthHasMore(): Promise<boolean> {
  return false;
}
export async function saveToHealth(_: Workout): Promise<void> {}
export async function saveEffort(_id: string, _score: number | null): Promise<boolean> {
  return false;
}
export async function saveMeasure(_: Measure): Promise<void> {}
export async function unsaveMeasure(_: string): Promise<void> {}
export async function readMeasures(): Promise<HealthMeasure[]> {
  return [];
}
export async function readHeight(): Promise<number | null> {
  return null;
}
export async function readWorkoutStats(_from: number, _to: number): Promise<WorkoutStats | null> {
  return null;
}
export async function readDistance(_from: number, _to: number): Promise<number | null> {
  return null;
}
export async function readRecovery(_now?: number): Promise<Recovery> {
  return { asleep: [], resting: [] };
}
