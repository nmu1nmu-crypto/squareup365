import type { BodyPart, Exercise, Load } from '@/data/exercises';
import type { CustomExercise } from './types';

const STEP: Record<Load, { startKg: number; stepKg: number; equipment: string }> = {
  pair: { startKg: 6, stepKg: 2, equipment: 'Dumbbells' },
  single: { startKg: 8, stepKg: 2, equipment: 'One weight' },
  barbell: { startKg: 20, stepKg: 2.5, equipment: 'Barbell' },
  machine: { startKg: 20, stepKg: 2.5, equipment: 'Machine' },
  bodyweight: { startKg: 0, stepKg: 0, equipment: 'No equipment' },
};
const MUSCLE: Record<BodyPart, string> = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', quads: 'Quads', glutes: 'Glutes', calves: 'Calves', core: 'Core' };

/** Turns the user's own exercise into one the rest of the app can treat like any other. */
export function toExercise(c: CustomExercise): Exercise {
  return {
    id: c.id,
    name: c.name,
    bodyPart: c.bodyPart,
    level: 'Beginner',
    needs: [],
    load: c.load,
    perSide: c.perSide,
    ...STEP[c.load],
    tempo: { lower: 2, pause: 0.25, lift: 1 },
    liftWord: 'Lift',
    muscles: [{ name: MUSCLE[c.bodyPart], part: c.bodyPart, effort: 'main' }],
    cues: c.notes.split('\n').map((l) => l.trim()).filter(Boolean),
    custom: true,
  };
}
