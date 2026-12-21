import type { Place } from '@/data/exercises';
import type { ThemeName } from './theme';
import type { Goal, Profile, Unit } from './types';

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
