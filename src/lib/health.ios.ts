import { authorizationStatusFor, AuthorizationStatus, isHealthDataAvailable, queryQuantitySamples, requestAuthorization, saveWorkoutSample, WorkoutActivityType } from '@kingstinct/react-native-healthkit';
import type { Workout } from './types';

const WORKOUT = 'HKWorkoutTypeIdentifier';
const WEIGHT = 'HKQuantityTypeIdentifierBodyMass';

/** False on iPads too old to have the Health app. */
export function healthAvailable(): boolean {
  try {
    return isHealthDataAvailable();
  } catch {
    return false;
  }
}

/** Shows Apple's permission sheet. True means Apple showed it or already had an answer. Apple never says whether reading was allowed. */
export function connectHealth(): Promise<boolean> {
  return requestAuthorization({ toShare: [WORKOUT], toRead: [WEIGHT] });
}

/** Saves the time and type only. We don't measure calories or heart rate, so we don't guess them. */
export async function saveToHealth(w: Workout): Promise<void> {
  if (!w.finishedAt || authorizationStatusFor(WORKOUT) !== AuthorizationStatus.sharingAuthorized) return;
  await saveWorkoutSample(WorkoutActivityType.traditionalStrengthTraining, [], new Date(w.startedAt), new Date(w.finishedAt), undefined, { HKExternalUUID: w.id });
}

/** Body weight entries from the last year, newest first. */
export async function readWeights(): Promise<{ id: string; at: number; kg: number }[]> {
  const since = new Date();
  since.setFullYear(since.getFullYear() - 1);
  const list = await queryQuantitySamples(WEIGHT, { limit: 400, ascending: false, unit: 'kg', filter: { date: { startDate: since } } });
  return list.map((s) => ({ id: s.uuid, at: new Date(s.startDate).getTime(), kg: s.quantity }));
}
