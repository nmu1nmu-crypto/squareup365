export const BODY_PARTS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'glutes', 'core'] as const;
export type BodyPart = (typeof BODY_PARTS)[number];

export const BODY_PART_LABEL: Record<BodyPart, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  quads: 'Quads',
  glutes: 'Glutes & hamstrings',
  core: 'Core',
};

export type Place = 'gym' | 'home' | 'travel';

export type Kit = 'dumbbells' | 'incline-bench' | 'bench' | 'cable' | 'chair';

/** How the logged weight maps to total load: a pair counts twice, bodyweight has no external load. */
export type Load = 'pair' | 'single' | 'machine' | 'bodyweight';

/** How hard a muscle works in the movement. A coaching guide, not a measurement. */
export type Effort = 'main' | 'strong' | 'light';

export type Exercise = {
  id: string;
  name: string;
  bodyPart: BodyPart;
  level: 'Beginner' | 'Intermediate';
  equipment: string;
  /** What you must have. Any one item from each group will do. */
  needs: Kit[][];
  load: Load;
  /** Reps are counted per side, so volume doubles. */
  perSide?: boolean;
  /** Suggested first-session weight in kg, per dumbbell or on the stack. */
  startKg: number;
  /** Smallest sensible jump in kg. */
  stepKg: number;
  tempo: { lower: number; pause: number; lift: number };
  /** The lifting phase, in the words used on the tempo guide. */
  liftWord: string;
  muscles: { name: string; part: BodyPart; effort: Effort }[];
  cues: string[];
  /** Set to true to put this exercise behind Premium once PREMIUM.enabled is on. */
  premium?: boolean;
  /** Made by the user. It has no clip, tempo or muscle map. */
  custom?: boolean;
};

/**
 * The exercise library. To add one: append an entry here, drop its clips in a folder named after
 * the id, and run `npm run sync-media -- <folder>`. Until clips exist the app shows a placeholder.
 */
export const EXERCISES: Exercise[] = [
  {
    id: 'incline-press',
    name: 'Incline dumbbell press',
    bodyPart: 'chest',
    level: 'Intermediate',
    equipment: 'Dumbbells and incline bench',
    needs: [['dumbbells'], ['incline-bench']],
    load: 'pair',
    startKg: 8,
    stepKg: 2,
    tempo: { lower: 2, pause: 0.25, lift: 1.25 },
    liftWord: 'Press',
    muscles: [
      { name: 'Upper chest', part: 'chest', effort: 'main' },
      { name: 'Front delts', part: 'shoulders', effort: 'strong' },
      { name: 'Triceps', part: 'triceps', effort: 'light' },
    ],
    cues: [
      'Set the bench to 30°, feet flat, shoulder blades pulled back.',
      'Lower the dumbbells for 2 seconds to the sides of your upper chest.',
      'Keep elbows about 45° from your body, wrists stacked over elbows.',
      'Press up and slightly in without clanking the dumbbells.',
    ],
  },
  {
    id: 'push-up',
    name: 'Push-up',
    bodyPart: 'chest',
    level: 'Beginner',
    equipment: 'No equipment',
    needs: [],
    load: 'bodyweight',
    startKg: 0,
    stepKg: 0,
    tempo: { lower: 2, pause: 0.25, lift: 1 },
    liftWord: 'Push',
    muscles: [
      { name: 'Chest', part: 'chest', effort: 'main' },
      { name: 'Triceps', part: 'triceps', effort: 'strong' },
      { name: 'Front delts', part: 'shoulders', effort: 'strong' },
      { name: 'Core', part: 'core', effort: 'light' },
    ],
    cues: [
      'Hands just wider than your shoulders, body in one straight line.',
      'Lower until your chest is a fist’s height from the floor.',
      'Keep elbows about 45° from your body and your hips level.',
      'Too hard? Put your hands on a bench or worktop.',
    ],
  },
  {
    id: 'one-arm-row',
    name: 'One-arm dumbbell row',
    bodyPart: 'back',
    level: 'Beginner',
    equipment: 'Dumbbell and a bench or chair',
    needs: [['dumbbells'], ['bench', 'incline-bench', 'chair']],
    load: 'single',
    perSide: true,
    startKg: 8,
    stepKg: 2,
    tempo: { lower: 2, pause: 0.5, lift: 1 },
    liftWord: 'Row',
    muscles: [
      { name: 'Lats', part: 'back', effort: 'main' },
      { name: 'Mid back', part: 'back', effort: 'strong' },
      { name: 'Rear delts', part: 'shoulders', effort: 'strong' },
      { name: 'Biceps', part: 'biceps', effort: 'light' },
    ],
    cues: [
      'One hand and knee on the bench, back flat, eyes on the floor.',
      'Pull the dumbbell towards your hip, not your shoulder.',
      'Pause at the top without twisting your body.',
      'Lower until your arm is straight. Finish one side, then swap.',
    ],
  },
  {
    id: 'lat-pulldown',
    name: 'Lat pulldown',
    bodyPart: 'back',
    level: 'Beginner',
    equipment: 'Cable machine',
    needs: [['cable']],
    load: 'machine',
    startKg: 25,
    stepKg: 2.5,
    tempo: { lower: 2, pause: 0.5, lift: 1 },
    liftWord: 'Pull',
    muscles: [
      { name: 'Lats', part: 'back', effort: 'main' },
      { name: 'Biceps', part: 'biceps', effort: 'strong' },
      { name: 'Rear delts', part: 'shoulders', effort: 'light' },
      { name: 'Mid back', part: 'back', effort: 'light' },
    ],
    cues: [
      'Thighs snug under the pad, hands just wider than your shoulders.',
      'Lean back slightly and lift your chest.',
      'Pull the bar to your upper chest, driving elbows down.',
      'Let the bar rise slowly until your arms are straight.',
    ],
  },
  {
    id: 'shoulder-press',
    name: 'Seated dumbbell shoulder press',
    bodyPart: 'shoulders',
    level: 'Beginner',
    equipment: 'Dumbbells and a bench or chair',
    needs: [['dumbbells'], ['bench', 'incline-bench', 'chair']],
    load: 'pair',
    startKg: 6,
    stepKg: 2,
    tempo: { lower: 2, pause: 0.25, lift: 1 },
    liftWord: 'Press',
    muscles: [
      { name: 'Front delts', part: 'shoulders', effort: 'main' },
      { name: 'Side delts', part: 'shoulders', effort: 'main' },
      { name: 'Triceps', part: 'triceps', effort: 'strong' },
      { name: 'Upper traps', part: 'back', effort: 'light' },
    ],
    cues: [
      'Sit tall with your back supported and feet flat.',
      'Start with the dumbbells level with your ears.',
      'Press overhead without arching your lower back.',
      'Lower with control until your elbows are just below your shoulders.',
    ],
  },
  {
    id: 'lateral-raise',
    name: 'Lateral raise',
    bodyPart: 'shoulders',
    level: 'Beginner',
    equipment: 'Dumbbells',
    needs: [['dumbbells']],
    load: 'pair',
    startKg: 4,
    stepKg: 1,
    tempo: { lower: 2, pause: 0.5, lift: 1 },
    liftWord: 'Raise',
    muscles: [
      { name: 'Side delts', part: 'shoulders', effort: 'main' },
      { name: 'Front delts', part: 'shoulders', effort: 'light' },
      { name: 'Upper traps', part: 'back', effort: 'light' },
    ],
    cues: [
      'Stand tall with a slight bend in your elbows.',
      'Raise the dumbbells out to shoulder height, no higher.',
      'Lead with your elbows and keep your shoulders away from your ears.',
      'Lower slowly. If you need to swing, go lighter.',
    ],
  },
  {
    id: 'dumbbell-curl',
    name: 'Dumbbell curl',
    bodyPart: 'biceps',
    level: 'Beginner',
    equipment: 'Dumbbells',
    needs: [['dumbbells']],
    load: 'pair',
    startKg: 6,
    stepKg: 1,
    tempo: { lower: 2, pause: 0.25, lift: 1 },
    liftWord: 'Curl',
    muscles: [
      { name: 'Biceps', part: 'biceps', effort: 'main' },
      { name: 'Forearms', part: 'biceps', effort: 'strong' },
      { name: 'Brachialis', part: 'biceps', effort: 'light' },
    ],
    cues: [
      'Stand tall with palms facing forward.',
      'Keep your elbows pinned to your sides.',
      'Curl to shoulder height without leaning back.',
      'Lower for 2 seconds until your arms are straight.',
    ],
  },
  {
    id: 'hammer-curl',
    name: 'Hammer curl',
    bodyPart: 'biceps',
    level: 'Beginner',
    equipment: 'Dumbbells',
    needs: [['dumbbells']],
    load: 'pair',
    startKg: 6,
    stepKg: 1,
    tempo: { lower: 2, pause: 0.25, lift: 1 },
    liftWord: 'Curl',
    muscles: [
      { name: 'Brachialis', part: 'biceps', effort: 'main' },
      { name: 'Biceps', part: 'biceps', effort: 'strong' },
      { name: 'Forearms', part: 'biceps', effort: 'strong' },
    ],
    cues: [
      'Hold the dumbbells with palms facing each other.',
      'Keep your wrists straight and elbows still.',
      'Curl until your forearms are nearly upright.',
      'Lower slowly and keep your body still.',
    ],
  },
  {
    id: 'overhead-extension',
    name: 'Overhead dumbbell extension',
    bodyPart: 'triceps',
    level: 'Beginner',
    equipment: 'One dumbbell',
    needs: [['dumbbells']],
    load: 'single',
    startKg: 8,
    stepKg: 2,
    tempo: { lower: 2, pause: 0.25, lift: 1 },
    liftWord: 'Extend',
    muscles: [
      { name: 'Triceps', part: 'triceps', effort: 'main' },
      { name: 'Front delts', part: 'shoulders', effort: 'light' },
      { name: 'Core', part: 'core', effort: 'light' },
    ],
    cues: [
      'Hold one dumbbell overhead with both hands.',
      'Keep your elbows pointing forward and close to your head.',
      'Lower behind your head until you feel a stretch.',
      'Straighten your arms without arching your back.',
    ],
  },
  {
    id: 'bench-dip',
    name: 'Bench dip',
    bodyPart: 'triceps',
    level: 'Beginner',
    equipment: 'Bench or sturdy chair',
    needs: [['bench', 'incline-bench', 'chair']],
    load: 'bodyweight',
    startKg: 0,
    stepKg: 0,
    tempo: { lower: 2, pause: 0.25, lift: 1 },
    liftWord: 'Push',
    muscles: [
      { name: 'Triceps', part: 'triceps', effort: 'main' },
      { name: 'Front delts', part: 'shoulders', effort: 'strong' },
      { name: 'Chest', part: 'chest', effort: 'light' },
    ],
    cues: [
      'Hands on the edge of the bench, hips close to it.',
      'Lower until your elbows reach about 90°, no deeper.',
      'Keep your shoulders down and elbows pointing back.',
      'Bend your knees to make it easier. Stop if your shoulders hurt.',
    ],
  },
  {
    id: 'goblet-squat',
    name: 'Goblet squat',
    bodyPart: 'quads',
    level: 'Beginner',
    equipment: 'One dumbbell',
    needs: [['dumbbells']],
    load: 'single',
    startKg: 10,
    stepKg: 2,
    tempo: { lower: 2, pause: 0.5, lift: 1 },
    liftWord: 'Stand',
    muscles: [
      { name: 'Quads', part: 'quads', effort: 'main' },
      { name: 'Glutes', part: 'glutes', effort: 'strong' },
      { name: 'Core', part: 'core', effort: 'light' },
    ],
    cues: [
      'Hold the dumbbell upright against your chest.',
      'Feet shoulder width, toes turned out slightly.',
      'Sit down between your heels with your chest up.',
      'Drive through your whole foot to stand.',
    ],
  },
  {
    id: 'split-squat',
    name: 'Bulgarian split squat',
    bodyPart: 'quads',
    level: 'Intermediate',
    equipment: 'Bench or chair, dumbbells optional',
    needs: [['bench', 'incline-bench', 'chair']],
    load: 'pair',
    perSide: true,
    startKg: 0,
    stepKg: 2,
    tempo: { lower: 2, pause: 0.25, lift: 1 },
    liftWord: 'Stand',
    muscles: [
      { name: 'Quads', part: 'quads', effort: 'main' },
      { name: 'Glutes', part: 'glutes', effort: 'strong' },
      { name: 'Hamstrings', part: 'glutes', effort: 'light' },
    ],
    cues: [
      'Back foot on the bench, front foot well forward.',
      'Lower straight down until your front thigh is near level.',
      'Keep your front knee in line with your toes.',
      'Push through your front heel. Learn it without weight first.',
    ],
  },
  {
    id: 'romanian-deadlift',
    name: 'Dumbbell Romanian deadlift',
    bodyPart: 'glutes',
    level: 'Intermediate',
    equipment: 'Dumbbells',
    needs: [['dumbbells']],
    load: 'pair',
    startKg: 10,
    stepKg: 2,
    tempo: { lower: 2, pause: 0.25, lift: 1 },
    liftWord: 'Stand',
    muscles: [
      { name: 'Hamstrings', part: 'glutes', effort: 'main' },
      { name: 'Glutes', part: 'glutes', effort: 'main' },
      { name: 'Lower back', part: 'back', effort: 'strong' },
    ],
    cues: [
      'Stand tall with a soft bend in your knees.',
      'Push your hips back and keep your back flat.',
      'Slide the dumbbells down your thighs until your hamstrings pull.',
      'Squeeze your glutes to stand up straight.',
    ],
  },
  {
    id: 'glute-bridge',
    name: 'Glute bridge',
    bodyPart: 'glutes',
    level: 'Beginner',
    equipment: 'Mat',
    needs: [],
    load: 'bodyweight',
    startKg: 0,
    stepKg: 0,
    tempo: { lower: 2, pause: 1, lift: 1 },
    liftWord: 'Lift',
    muscles: [
      { name: 'Glutes', part: 'glutes', effort: 'main' },
      { name: 'Hamstrings', part: 'glutes', effort: 'strong' },
      { name: 'Core', part: 'core', effort: 'light' },
    ],
    cues: [
      'Lie on your back with knees bent and feet flat.',
      'Drive through your heels to lift your hips.',
      'Hold the top for 1 second and squeeze your glutes.',
      'Lower slowly without arching your lower back.',
    ],
  },
  {
    id: 'dead-bug',
    name: 'Dead bug',
    bodyPart: 'core',
    level: 'Beginner',
    equipment: 'Mat',
    needs: [],
    load: 'bodyweight',
    perSide: true,
    startKg: 0,
    stepKg: 0,
    tempo: { lower: 2, pause: 0.5, lift: 1.5 },
    liftWord: 'Return',
    muscles: [
      { name: 'Abs', part: 'core', effort: 'main' },
      { name: 'Obliques', part: 'core', effort: 'strong' },
      { name: 'Hip flexors', part: 'core', effort: 'light' },
    ],
    cues: [
      'Lie on your back, arms up, knees bent over your hips.',
      'Press your lower back into the floor and keep it there.',
      'Reach one arm back and the opposite leg out.',
      'Return slowly, then swap sides.',
    ],
  },
  {
    id: 'crunch',
    name: 'Crunch',
    bodyPart: 'core',
    level: 'Beginner',
    equipment: 'Mat',
    needs: [],
    load: 'bodyweight',
    startKg: 0,
    stepKg: 0,
    tempo: { lower: 2, pause: 0.5, lift: 1 },
    liftWord: 'Curl up',
    muscles: [
      { name: 'Abs', part: 'core', effort: 'main' },
      { name: 'Obliques', part: 'core', effort: 'strong' },
    ],
    cues: [
      'Lie on your back with knees bent and feet flat.',
      'Curl your shoulders off the floor, ribs towards hips.',
      'Keep a gap between your chin and chest.',
      'Lower slowly. Don’t pull on your neck.',
    ],
  },
];

const byId = new Map(EXERCISES.map((e) => [e.id, e]));
let custom = new Map<string, Exercise>();

/** The store calls this whenever the user's own exercises change, so lookups work everywhere. */
export function setCustomExercises(list: Exercise[]) {
  custom = new Map(list.map((e) => [e.id, e]));
}

export function getExercise(id: string): Exercise | undefined {
  return byId.get(id) ?? custom.get(id);
}
