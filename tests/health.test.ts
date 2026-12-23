import { coachContext } from '@/lib/coach';
import { readDistance, readMeasures, readRecovery, readWorkoutStats, saveEffort, saveMeasure, saveToHealth, unsaveMeasure } from '@/lib/health.ios';
import { nights, readiness } from '@/lib/readiness';
import { useStore } from '@/lib/store';
import type { Workout } from '@/lib/types';

const mockEffort = jest.fn(async (_id: string, _score: number | null) => true);
jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: () => ({ save: (id: string, score: number | null) => mockEffort(id, score) }) }));
jest.mock('@kingstinct/react-native-healthkit', () => ({
  AuthorizationRequestStatus: { shouldRequest: 1 },
  AuthorizationStatus: { sharingAuthorized: 2 },
  CategoryValueSleepAnalysis: { inBed: 0, asleepUnspecified: 1, awake: 2, asleepCore: 3, asleepDeep: 4, asleepREM: 5 },
  ComparisonPredicateOperator: { equalTo: 4 },
  WorkoutActivityType: { running: 37, walking: 52, hiking: 24, flexibility: 62, traditionalStrengthTraining: 50 },
  authorizationStatusFor: jest.fn((_: string) => 2),
  currentAppSource: () => ({ bundleIdentifier: 'com.squareup365.app' }),
  deleteObjects: jest.fn(async () => 1),
  queryCategorySamples: jest.fn(),
  queryQuantitySamples: jest.fn(),
  queryStatisticsForQuantity: jest.fn(),
  queryWorkoutSamples: jest.fn(),
  saveQuantitySample: jest.fn(async () => undefined),
  saveWorkoutSample: jest.fn(async () => undefined),
}));
const kit = jest.requireMock('@kingstinct/react-native-healthkit') as Record<'authorizationStatusFor' | 'deleteObjects' | 'queryCategorySamples' | 'queryQuantitySamples' | 'queryStatisticsForQuantity' | 'queryWorkoutSamples' | 'saveQuantitySample' | 'saveWorkoutSample', jest.Mock>;

const HOUR = 3_600_000;
const at = (when: string) => new Date(when).getTime();
const now = at('2026-12-22T09:00');
/** A night ending at 7 am on that December day. */
const night = (day: number, hours: number) => ({ to: at(`2026-12-${day}T07:00`), from: at(`2026-12-${day}T07:00`) - hours * HOUR });
const usual = [15, 16, 17, 18, 19, 20, 21].map((d) => night(d, 7.5));
const beats = (bpm: number, today: number) => [...Array.from({ length: 8 }, (_, i) => ({ at: at(`2026-12-${13 + i}T08:00`), bpm })), { at: at('2026-12-22T08:00'), bpm: today }];

beforeEach(() => jest.clearAllMocks());

describe('easier days', () => {
  it('counts sleep recorded by two devices once, and gives it to the day you woke up', () => {
    const all = nights([{ from: at('2026-12-21T23:00'), to: at('2026-12-22T03:00') }, { from: at('2026-12-21T22:30'), to: at('2026-12-22T02:00') }, { from: at('2026-12-21T20:00'), to: at('2026-12-21T21:00') }]);
    expect([...all]).toEqual([[new Date(now).toDateString(), 5.5 * HOUR]]);
  });
  it('compares last night with your usual', () => {
    expect(readiness({ asleep: [...usual, night(22, 7)], resting: [] }, now)).toEqual({ easy: false, facts: ['7 h of sleep last night, and your usual is 7 h 30 min.'] });
    expect(readiness({ asleep: [...usual, night(22, 5.5)], resting: [] }, now)!.easy).toBe(true);
    // Someone who always sleeps under six hours isn't told to rest every day.
    expect(readiness({ asleep: [...usual.map((n) => ({ ...n, from: n.to - 5.75 * HOUR })), night(22, 5.5)], resting: [] }, now)!.easy).toBe(false);
  });
  it('uses six hours until it knows your usual', () => {
    expect(readiness({ asleep: [night(22, 5.5)], resting: [] }, now)!.easy).toBe(true);
    expect(readiness({ asleep: [night(22, 6.5)], resting: [] }, now)!.easy).toBe(false);
  });
  it('notices a raised resting heart rate', () => {
    expect(readiness({ asleep: [], resting: beats(55, 63) }, now)).toEqual({ easy: true, facts: ['Resting heart rate 63, and your usual is 55.'] });
    expect(readiness({ asleep: [], resting: beats(55, 60) }, now)!.easy).toBe(false);
  });
  it('says nothing without recent data', () => {
    expect(readiness({ asleep: usual, resting: beats(55, 55).slice(0, 5) }, now)).toBeNull();
  });
});

describe('Apple Health', () => {
  const sample = (uuid: string, quantity: number, bundleIdentifier = 'com.apple.Health') => ({ uuid, quantity, startDate: new Date(now), sourceRevision: { source: { bundleIdentifier } } });
  it('saves what was entered, with body fat as a share, and only where allowed', async () => {
    kit.authorizationStatusFor.mockImplementation((type) => (type.includes('Waist') ? 1 : 2));
    await saveMeasure({ id: 'm1', at: now, updatedAt: now, kg: 80, waistCm: 85, bodyFat: 18 });
    const day = new Date(now);
    expect(kit.saveQuantitySample.mock.calls).toEqual([
      ['HKQuantityTypeIdentifierBodyMass', 'kg', 80, day, day, { HKExternalUUID: 'm1' }],
      ['HKQuantityTypeIdentifierBodyFatPercentage', '%', 0.18, day, day, { HKExternalUUID: 'm1' }],
    ]);
    kit.authorizationStatusFor.mockImplementation(() => 2);
  });
  it('removes only the deleted entry', async () => {
    await unsaveMeasure('m1');
    expect(kit.deleteObjects).toHaveBeenCalledTimes(3);
    for (const [, filter] of kit.deleteObjects.mock.calls as [string, object][]) expect(filter).toEqual({ metadata: { withMetadataKey: 'HKExternalUUID', operatorType: 4, value: 'm1' } });
  });
  it('reads measures without its own copies, even when one kind fails', async () => {
    kit.queryQuantitySamples.mockImplementation(async (type: string) => {
      if (type.includes('Waist')) throw new Error('Authorization not determined');
      return type.includes('Fat') ? [sample('f', 0.2)] : [sample('w', 81), sample('mine', 80, 'com.squareup365.app')];
    });
    expect(await readMeasures()).toEqual([{ id: 'w', at: now, kg: 81 }, { id: 'f', at: now, bodyFat: 20 }]);
  });
  it('shows no calories when nothing measured a heart rate', async () => {
    kit.queryStatisticsForQuantity.mockImplementation(async (type: string) => (type.includes('Energy') ? { sumQuantity: { quantity: 12 } } : {}));
    expect(await readWorkoutStats(now - HOUR, now)).toBeNull();
    kit.queryStatisticsForQuantity.mockImplementation(async (type: string) => (type.includes('Energy') ? { sumQuantity: { quantity: 210 } } : { averageQuantity: { quantity: 118 }, maximumQuantity: { quantity: 151 } }));
    expect(await readWorkoutStats(now - HOUR, now)).toEqual({ average: 118, highest: 151, kcal: 210 });
  });
  it('leaves time in bed and awake out of sleep', async () => {
    kit.queryQuantitySamples.mockResolvedValue([]);
    kit.queryCategorySamples.mockResolvedValue([0, 1, 2, 3, 4, 5].map((value) => ({ value, startDate: new Date(now + value), endDate: new Date(now + value + 1) })));
    expect((await readRecovery(now)).asleep.map((s) => s.from - now)).toEqual([1, 3, 4, 5]);
  });
  it('adds up runs and walks recorded during the workout, each once', async () => {
    const MIN = 60_000;
    const walk = (type: number, from: number, to: number, metres: number, bundleIdentifier = 'com.apple.health.watch') => ({
      workoutActivityType: type, startDate: new Date(now + from * MIN), endDate: new Date(now + to * MIN), sourceRevision: { source: { bundleIdentifier } }, getStatistic: async () => ({ sumQuantity: { quantity: metres } }),
    });
    const during = async (...list: object[]) => {
      kit.queryWorkoutSamples.mockResolvedValue(list);
      return readDistance(now, now + 60 * MIN);
    };
    expect(await during(walk(37, 5, 25, 3200), walk(37, 6, 25, 3190, 'com.strava'), walk(52, 40, 50, 800))).toBe(4000);
    expect(await during(walk(50, 0, 60, 900), walk(37, 0, 60, 900, 'com.squareup365.app'))).toBeNull();
    // Most of this run was before the workout.
    expect(await during(walk(37, -50, 5, 9000))).toBeNull();
  });
  it('passes on an effort score, and clears it', async () => {
    expect(await saveEffort('w1', 7)).toBe(true);
    await saveEffort('w1', null);
    expect(mockEffort.mock.calls).toEqual([['w1', 7], ['w1', null]]);
  });
  it('never saves a calorie figure with a workout', async () => {
    await saveToHealth({ id: 'w', title: '', place: 'gym', startedAt: now - HOUR, finishedAt: now, exercises: [], updatedAt: now } as Workout);
    expect(kit.saveWorkoutSample.mock.calls[0].slice(1, 5)).toEqual([[], new Date(now - HOUR), new Date(now), undefined]);
  });
  it('saves a stretching session as flexibility, and anything mixed as strength', async () => {
    const did = (...ids: string[]) => ({ id: 'w', title: '', place: 'gym', startedAt: now - HOUR, finishedAt: now, updatedAt: now, exercises: ids.map((exerciseId) => ({ exerciseId, targetReps: 30, sets: [] })) }) as Workout;
    kit.saveWorkoutSample.mockClear();
    await saveToHealth(did('calf-stretch', 'childs-pose'));
    await saveToHealth(did('calf-stretch', 'push-up'));
    expect(kit.saveWorkoutSample.mock.calls.map((c) => c[0])).toEqual([62, 50]);
  });
});

it('sends the AI chat nothing read from Apple Health', () => {
  const s = useStore.getState();
  s.completeOnboarding({ body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg' });
  const before = JSON.stringify(coachContext());
  s.setHealth(true);
  s.importMeasures([{ id: 'h', at: now, kg: 81.37 }, { id: 'g', at: now, waistCm: 85 }, { id: 'f', at: now, bodyFat: 20 }]);
  expect(JSON.stringify(coachContext())).toBe(before);
});
