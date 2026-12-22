import type { Workout } from './types';

// Apple Health exists only on iOS. health.ios.ts has the real version.
export const healthAvailable = () => false;
export async function connectHealth(): Promise<boolean> {
  return false;
}
export async function saveToHealth(_: Workout): Promise<void> {}
export async function readWeights(): Promise<{ id: string; at: number; kg: number }[]> {
  return [];
}
