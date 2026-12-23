import {
  authorizationStatusFor,
  AuthorizationRequestStatus,
  AuthorizationStatus,
  CategoryValueSleepAnalysis,
  ComparisonPredicateOperator,
  currentAppSource,
  deleteObjects,
  getRequestStatusForAuthorization,
  isHealthDataAvailable,
  queryCategorySamples,
  queryQuantitySamples,
  queryStatisticsForQuantity,
  queryWorkoutSamples,
  requestAuthorization,
  saveQuantitySample,
  saveWorkoutSample,
  WorkoutActivityType,
} from '@kingstinct/react-native-healthkit';
import { requireOptionalNativeModule } from 'expo';
import { getExercise } from '@/data/exercises';
import type { HealthMeasure, WorkoutStats } from './health';
import type { Recovery } from './readiness';
import type { Measure, Workout } from './types';

const WORKOUT = 'HKWorkoutTypeIdentifier';
const WEIGHT = 'HKQuantityTypeIdentifierBodyMass';
const FAT = 'HKQuantityTypeIdentifierBodyFatPercentage';
const WAIST = 'HKQuantityTypeIdentifierWaistCircumference';
const HEIGHT = 'HKQuantityTypeIdentifierHeight';
const HEART = 'HKQuantityTypeIdentifierHeartRate';
const RESTING = 'HKQuantityTypeIdentifierRestingHeartRate';
const ENERGY = 'HKQuantityTypeIdentifierActiveEnergyBurned';
const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';
const EFFORT = 'HKQuantityTypeIdentifierWorkoutEffortScore';
const DISTANCE = 'HKQuantityTypeIdentifierDistanceWalkingRunning';

/** Our own small module, in modules/workout-effort. Effort scores need iOS 18. */
const effort = requireOptionalNativeModule<{ save(workoutId: string, score: number | null): Promise<boolean> }>('WorkoutEffort');

/**
 * Every item here feeds something people can see. Apple expects apps to ask for nothing else.
 * After adding one, raise HEALTH_ITEMS in health-sync.ts. Older versions of iOS leave out anything they don't have.
 */
const ACCESS = {
  toShare: [WORKOUT, EFFORT, WEIGHT, FAT, WAIST],
  toRead: [WEIGHT, FAT, WAIST, HEIGHT, HEART, RESTING, ENERGY, SLEEP, WORKOUT, EFFORT, DISTANCE],
} as const;

const DAY = 86_400_000;
const ON_FOOT: number[] = [WorkoutActivityType.running, WorkoutActivityType.walking, WorkoutActivityType.hiking];
const ASLEEP: number[] = [CategoryValueSleepAnalysis.asleepUnspecified, CategoryValueSleepAnalysis.asleepCore, CategoryValueSleepAnalysis.asleepDeep, CategoryValueSleepAnalysis.asleepREM];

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
  return requestAuthorization({ toShare: [...ACCESS.toShare], toRead: [...ACCESS.toRead] });
}

/** True when the app can use something Apple hasn't asked this person about yet, such as after an update. */
export async function healthHasMore(): Promise<boolean> {
  const status = await getRequestStatusForAuthorization({ toShare: [...ACCESS.toShare], toRead: [...ACCESS.toRead] });
  return status === AuthorizationRequestStatus.shouldRequest;
}

const canSave = (type: typeof WORKOUT | typeof WEIGHT | typeof FAT | typeof WAIST) => authorizationStatusFor(type) === AuthorizationStatus.sharingAuthorized;

/** Saves the time and type only. We don't measure calories, so we don't guess them. */
export async function saveToHealth(w: Workout): Promise<void> {
  if (!w.finishedAt || !canSave(WORKOUT)) return;
  const stretching = w.exercises.length > 0 && w.exercises.every((e) => getExercise(e.exerciseId)?.stretch);
  await saveWorkoutSample(stretching ? WorkoutActivityType.flexibility : WorkoutActivityType.traditionalStrengthTraining, [], new Date(w.startedAt), new Date(w.finishedAt), undefined, { HKExternalUUID: w.id });
}

/** Saves how hard a workout felt, from 1 to 10, or takes it out again. True means Apple Health has it. */
export async function saveEffort(workoutId: string, score: number | null): Promise<boolean> {
  return (await effort?.save(workoutId, score)) ?? false;
}

/** Saves what the person typed into Body measures. Anything they didn't allow is skipped. */
export async function saveMeasure(m: Measure): Promise<void> {
  const at = new Date(m.at);
  const tag = { HKExternalUUID: m.id };
  const jobs: Promise<unknown>[] = [];
  if (m.kg !== undefined && canSave(WEIGHT)) jobs.push(saveQuantitySample(WEIGHT, 'kg', m.kg, at, at, tag));
  if (m.waistCm !== undefined && canSave(WAIST)) jobs.push(saveQuantitySample(WAIST, 'cm', m.waistCm, at, at, tag));
  // Apple counts percentages from 0 to 1.
  if (m.bodyFat !== undefined && canSave(FAT)) jobs.push(saveQuantitySample(FAT, '%', m.bodyFat / 100, at, at, tag));
  await Promise.allSettled(jobs);
}

/** Takes a deleted entry back out of Apple Health. Apple only lets an app remove what it saved itself. */
export async function unsaveMeasure(id: string): Promise<void> {
  const filter = { metadata: { withMetadataKey: 'HKExternalUUID', operatorType: ComparisonPredicateOperator.equalTo, value: id } };
  await Promise.allSettled(([WEIGHT, WAIST, FAT] as const).filter(canSave).map((type) => deleteObjects(type, filter)));
}

/** Weight, waist and body fat from the last year, leaving out what this app saved. */
export async function readMeasures(): Promise<HealthMeasure[]> {
  const since = new Date();
  since.setFullYear(since.getFullYear() - 1);
  const mine = currentAppSource().bundleIdentifier;
  const read = async (type: typeof WEIGHT | typeof WAIST | typeof FAT, unit: string, entry: (quantity: number) => Partial<HealthMeasure>): Promise<HealthMeasure[]> => {
    const list = await queryQuantitySamples(type, { limit: 400, ascending: false, unit: unit as never, filter: { date: { startDate: since } } });
    return list.filter((s) => s.sourceRevision.source.bundleIdentifier !== mine).map((s) => ({ id: s.uuid, at: new Date(s.startDate).getTime(), ...entry(s.quantity) }));
  };
  // Each stands alone, because Apple answers with an error for anything it hasn't asked about yet.
  const lists = await Promise.allSettled([
    read(WEIGHT, 'kg', (kg) => ({ kg })),
    read(WAIST, 'cm', (waistCm) => ({ waistCm })),
    read(FAT, '%', (share) => ({ bodyFat: share * 100 })),
  ]);
  return lists.flatMap((l) => (l.status === 'fulfilled' ? l.value : []));
}

/** The latest height, in cm. */
export async function readHeight(): Promise<number | null> {
  const [latest] = await queryQuantitySamples(HEIGHT, { limit: 1, ascending: false, unit: 'cm' });
  return latest?.quantity ?? null;
}

/** Heart rate and active calories recorded during a workout, or null when nothing was measuring. */
export async function readWorkoutStats(startedAt: number, finishedAt: number): Promise<WorkoutStats | null> {
  const filter = { date: { startDate: new Date(startedAt), endDate: new Date(finishedAt) } };
  const heart = await queryStatisticsForQuantity(HEART, ['discreteAverage', 'discreteMax'], { unit: 'count/min', filter });
  const average = heart.averageQuantity?.quantity;
  const highest = heart.maximumQuantity?.quantity;
  // Without a heart rate there was no watch or strap, and a phone on the bench only counts steps.
  if (!average || !highest) return null;
  const energy = await queryStatisticsForQuantity(ENERGY, ['cumulativeSum'], { unit: 'kcal', filter }).catch(() => null);
  return { average, highest, kcal: energy?.sumQuantity?.quantity ?? null };
}

/**
 * Metres walked or run in runs and walks another app or a watch recorded during this workout, or null when there were none.
 * Steps taken around the gym don't count, because only recorded runs and walks are looked at.
 */
export async function readDistance(startedAt: number, finishedAt: number): Promise<number | null> {
  const mine = currentAppSource().bundleIdentifier;
  const all = await queryWorkoutSamples({ limit: 0, ascending: true, filter: { date: { startDate: new Date(startedAt), endDate: new Date(finishedAt) } } });
  let metres = 0;
  let covered = 0;
  for (const w of all) {
    const from = new Date(w.startDate).getTime();
    const to = new Date(w.endDate).getTime();
    if (w.sourceRevision.source.bundleIdentifier === mine || !ON_FOOT.includes(w.workoutActivityType)) continue;
    // A run that mostly happened before or after belongs to something else, and two apps can record the same run.
    if (Math.min(to, finishedAt) - Math.max(from, startedAt) < (to - from) / 2 || from < covered) continue;
    const m = (await w.getStatistic(DISTANCE, 'm'))?.sumQuantity?.quantity ?? 0;
    if (m <= 0) continue;
    metres += m;
    covered = to;
  }
  return metres || null;
}

/** Sleep and resting heart rate from the last few weeks. Only ever used on this device. */
export async function readRecovery(now = Date.now()): Promise<Recovery> {
  const [sleep, resting] = await Promise.allSettled([
    queryCategorySamples(SLEEP, { limit: 0, ascending: true, filter: { date: { startDate: new Date(now - 15 * DAY) } } }),
    queryQuantitySamples(RESTING, { limit: 0, ascending: true, unit: 'count/min', filter: { date: { startDate: new Date(now - 30 * DAY) } } }),
  ]);
  return {
    asleep: sleep.status === 'fulfilled' ? sleep.value.filter((s) => ASLEEP.includes(s.value)).map((s) => ({ from: new Date(s.startDate).getTime(), to: new Date(s.endDate).getTime() })) : [],
    resting: resting.status === 'fulfilled' ? resting.value.map((s) => ({ at: new Date(s.startDate).getTime(), bpm: s.quantity })) : [],
  };
}
