import type { Kit, Load, Place } from '@/data/exercises';
import type { ThemeName } from './theme';
import type { Experience, Goal, Profile, Unit } from './types';

export const GOALS: { value: Goal; label: string; detail: string }[] = [
  { value: 'strength', label: 'Get stronger', detail: 'Heavier sets of 6' },
  { value: 'muscle', label: 'Build muscle', detail: 'Moderate sets of 10' },
  { value: 'fitness', label: 'Get fitter', detail: 'Lighter sets of 12' },
];
export const PLACES: { value: Place; label: string }[] = [
  { value: 'gym', label: 'Gym' },
  { value: 'home', label: 'Home' },
  { value: 'travel', label: 'Travel' },
];
export const DAYS: { value: Profile['daysPerWeek']; label: string }[] = [
  { value: 2, label: '2 days' },
  { value: 3, label: '3 days' },
  { value: 4, label: '4 days' },
  { value: 5, label: '5 days' },
];
export const THEME_OPTIONS: { value: ThemeName; label: string }[] = [
  { value: 'green', label: 'Green' },
  { value: 'ember', label: 'Ember' },
  { value: 'ice', label: 'Ice' },
];
export const UNITS: { value: Unit; label: string }[] = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
];
export const EXPERIENCE: { value: Experience; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'some', label: 'Some' },
  { value: 'experienced', label: 'Lots' },
];
export const KIT: { value: Kit; label: string }[] = [
  { value: 'dumbbells', label: 'Dumbbells' },
  { value: 'incline-bench', label: 'Adjustable bench' },
  { value: 'bench', label: 'Flat bench' },
  { value: 'cable', label: 'Cable machine' },
  { value: 'chair', label: 'Sturdy chair' },
];
export const LOADS: { value: Load; label: string }[] = [
  { value: 'pair', label: 'Two dumbbells' },
  { value: 'single', label: 'One weight' },
  { value: 'machine', label: 'Machine' },
  { value: 'bodyweight', label: 'Bodyweight' },
];
export const REST_OPTIONS = [45, 60, 90, 120, 180].map((value) => ({ value, label: `${value}s` }));
