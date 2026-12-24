import type { IconName } from '@/components/icon';
import type { Load, Place } from '@/data/exercises';
import type { Experience, Goal, Unit } from './types';

/** The same four goals everywhere: setup, profile, plans, GymPal and Explore. `aim` finishes "I want to". */
export const GOALS: { value: Goal; label: string; aim: string; detail: string; icon: IconName }[] = [
  { value: 'strength', label: 'Strength', aim: 'Get stronger', detail: 'Heavy sets of 5 to 8. Rest 2 minutes or more.', icon: 'exercises' },
  { value: 'muscle', label: 'Muscle', aim: 'Build muscle', detail: 'Sets of 8 to 12. Rest 1 to 2 minutes.', icon: 'stats' },
  { value: 'endurance', label: 'Endurance', aim: 'Last longer', detail: 'Lighter sets of 15 or more, or very short rests.', icon: 'endless' },
  { value: 'hiit', label: 'HIIT', aim: 'Get fitter', detail: 'Intervals and cardio. Go hard, then recover.', icon: 'pulse' },
];
export const goalOf = (g: Goal) => GOALS.find((x) => x.value === g)!;
export const PLACES: { value: Place; label: string }[] = [
  { value: 'gym', label: 'Gym' },
  { value: 'home', label: 'Home' },
  { value: 'travel', label: 'Travel' },
];
export const MINUTES: { value: number; label: string }[] = [
  { value: 20, label: 'Quick' },
  { value: 30, label: 'Short' },
  { value: 45, label: 'Standard' },
  { value: 60, label: 'Long' },
];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const UNITS: { value: Unit; label: string }[] = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
];
export const EXPERIENCE: { value: Experience; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'some', label: 'Some' },
  { value: 'experienced', label: 'Lots' },
];
export const LEVELS: { value: Experience; label: string; detail: string }[] = [
  { value: 'new', label: 'Beginner', detail: 'New to lifting, or coming back after a long break.' },
  { value: 'some', label: 'Intermediate', detail: 'Training on and off for a few months or more.' },
  { value: 'experienced', label: 'Advanced', detail: 'Training steadily for years and confident with form.' },
];
export const LOADS: { value: Load; label: string }[] = [
  { value: 'pair', label: 'Two dumbbells' },
  { value: 'single', label: 'One weight' },
  { value: 'barbell', label: 'Barbell' },
  { value: 'machine', label: 'Machine' },
  { value: 'bodyweight', label: 'Bodyweight' },
];
export const REST_OPTIONS = [45, 60, 90, 120, 180].map((value) => ({ value, label: `${value}s` }));
