import { FULL_GYM, type Kit } from '@/data/equipment';
import type { Exercise, Place } from '@/data/exercises';
import type { Experience, Goals, Profile } from './types';

/** The parts of a profile that decide which exercises and weights you get. */
export type Setup = Pick<Profile, 'place'> & Partial<Pick<Profile, 'experience' | 'equipment' | 'dumbbells'>>;

const DEFAULT_KIT: Record<Place, Kit[]> = {
  gym: FULL_GYM,
  home: ['dumbbells', 'chair', 'mat'],
  travel: ['chair'],
};

export const kitFor = (s: Setup, place = s.place): Kit[] => s.equipment?.[place] ?? DEFAULT_KIT[place];
export const experienceOf = (s: { experience?: Experience }): Experience => s.experience ?? 'some';

export function fits(ex: Exercise, s: Setup): boolean {
  const kit = kitFor(s);
  return ex.needs.every((group) => group.some((k) => kit.includes(k)));
}

/** True when this lift would be done without a weight here, such as split squats in a hotel room. */
export function unloaded(ex: Exercise, s: Setup): boolean {
  if (ex.load === 'bodyweight') return true;
  return !ex.custom && ex.load !== 'machine' && !kitFor(s).includes('dumbbells');
}

/** The dumbbells you can choose from, lightest first, or null when any weight will do. */
export function weightsFor(ex: Exercise, s: Setup): number[] | null {
  if (ex.load !== 'pair' && ex.load !== 'single') return null;
  const list = s.dumbbells?.[s.place];
  return list?.length ? [...list].sort((a, b) => a - b) : null;
}

export function goalsOf(p: Pick<Profile, 'goals' | 'daysPerWeek'>): Goals {
  return p.goals ?? { week: p.daysPerWeek, month: Math.round((p.daysPerWeek * 52) / 12), year: p.daysPerWeek * 52 };
}

export const DEFAULT_REST = 90;
