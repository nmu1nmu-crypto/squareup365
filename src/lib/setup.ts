import { EQUIPMENT_GROUPS, FULL_GYM, type Kit } from '@/data/equipment';
import { EXERCISES, type Exercise, type Place } from '@/data/exercises';
import { isLeftOut } from './movements';
import type { Experience, Goals, Profile } from './types';

/** The parts of a profile that decide which exercises and weights you get. */
export type Setup = Pick<Profile, 'place'> & Partial<Pick<Profile, 'experience' | 'equipment' | 'dumbbells' | 'leaveOut'>>;

const DEFAULT_KIT: Record<Place, Kit[]> = {
  gym: FULL_GYM,
  home: ['dumbbells', 'chair', 'mat'],
  travel: ['chair'],
};

/** Ready-made answers to "what can you train with?". */
export const PRESETS: { id: string; label: string; place: Place; kit: Kit[] }[] = [
  { id: 'gym', label: 'Full gym', place: 'gym', kit: DEFAULT_KIT.gym },
  { id: 'home', label: 'Home weights', place: 'home', kit: DEFAULT_KIT.home },
  { id: 'travel', label: 'Hotel or travel', place: 'travel', kit: DEFAULT_KIT.travel },
  { id: 'none', label: 'No equipment', place: 'home', kit: [] },
];

export const kitFor = (s: Setup, place = s.place): Kit[] => s.equipment?.[place] ?? DEFAULT_KIT[place];
export const sameKit = (a: Kit[], b: Kit[]): boolean => a.length === b.length && a.every((k) => b.includes(k));
export const experienceOf = (s: { experience?: Experience }): Experience => s.experience ?? 'some';

export function fits(ex: Exercise, s: Setup): boolean {
  const kit = kitFor(s);
  return ex.needs.every((group) => group.some((k) => kit.includes(k)));
}

/** Can be done here, and isn't a movement they asked to leave out. Everything the app or the AI picks goes through this. */
export const suits = (ex: Exercise, s: Setup): boolean => fits(ex, s) && !isLeftOut(ex.id, s.leaveOut);

/** True when all you need is a floor, a wall or a doorway. A mat is only for comfort, so it doesn't count as equipment. */
export const noEquipment = (ex: Exercise): boolean => ex.load === 'bodyweight' && !ex.needs.length && !ex.prop;

/** Weights that come in their own sizes. */
const NOT_DUMBBELLS: Kit[] = ['kettlebells', 'medicine-ball', 'sandbag', 'landmine', 'plates'];

/** True for lifts done with dumbbells, so the dumbbells you own decide the weight. A few can use a kettlebell instead. */
function withDumbbells(ex: Exercise): boolean {
  return (ex.load === 'pair' || ex.load === 'single') && (ex.needs.flat().includes('dumbbells') || !ex.needs.flat().some((k) => NOT_DUMBBELLS.includes(k)));
}

/** True when a kettlebell or the like stands in for the dumbbells you don't have. */
const swapped = (ex: Exercise, kit: Kit[]): boolean => !kit.includes('dumbbells') && ex.needs.flat().some((k) => NOT_DUMBBELLS.includes(k) && kit.includes(k));

/** True when this lift would be done without a weight here, such as split squats in a hotel room. */
export function unloaded(ex: Exercise, s: Setup): boolean {
  if (ex.load === 'bodyweight') return true;
  const kit = kitFor(s);
  return !ex.custom && withDumbbells(ex) && !kit.includes('dumbbells') && !swapped(ex, kit);
}

/** The dumbbells you can choose from, lightest first, or null when any weight will do. */
export function weightsFor(ex: Exercise, s: Setup): number[] | null {
  if (!withDumbbells(ex) || swapped(ex, kitFor(s))) return null;
  const list = s.dumbbells?.[s.place];
  return list?.length ? [...list].sort((a, b) => a - b) : null;
}

export function goalsOf(p: Pick<Profile, 'goals' | 'daysPerWeek'>): Goals {
  return p.goals ?? { week: p.daysPerWeek, month: Math.round((p.daysPerWeek * 52) / 12), year: p.daysPerWeek * 52 };
}

export const DEFAULT_REST = 90;

/** What to start with for each level. Every big muscle group is trained at least twice a week. */
export const SUGGESTED: Record<Experience, { days: Profile['daysPerWeek']; minutes: number; why: string }> = {
  new: { days: 2, minutes: 30, why: 'Twice a week leaves time to recover.' },
  some: { days: 4, minutes: 45, why: 'Enough to keep improving, with days off to recover.' },
  experienced: { days: 5, minutes: 60, why: 'Shorter, more focused sessions.' },
};
/** Spreads training days out, 0 for Monday. */
export const SPREAD: Record<Profile['daysPerWeek'], number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5] };

/** Your training days, or null when you never picked them or have since changed how many. */
export const weekdaysOf = (p: Pick<Profile, 'weekdays' | 'daysPerWeek'>): number[] | null => (p.weekdays?.length === p.daysPerWeek ? p.weekdays : null);

/** Equipment at least one exercise asks for. A mat counts, because the floor exercises are kinder with one. */
const USED = new Set<Kit>(['mat', ...EXERCISES.flatMap((e) => e.needs.flat())]);
export const hasExercises = (k: Kit): boolean => USED.has(k);

/** Gym machines aren't a sensible suggestion for a home, and little fits in a suitcase. */
const WORTH_ADDING: Record<Place, Kit[]> = {
  gym: EQUIPMENT_GROUPS.flatMap((g) => g.items.map((i) => i.id)),
  home: EQUIPMENT_GROUPS.filter((g) => !/machines/i.test(g.title)).flatMap((g) => g.items.map((i) => i.id)),
  travel: ['dumbbells', 'bands', 'loop-bands', 'suspension-straps', 'doorway-bar', 'mat', 'chair'],
};

/** The one missing piece that would open up the most exercises. */
export function bestAddition(s: Setup): { kit: Kit; adds: Exercise[] } | null {
  const kit = kitFor(s);
  const missing = EXERCISES.filter((e) => !fits(e, s));
  const options = WORTH_ADDING[s.place]
    .filter((k) => !kit.includes(k))
    .map((k) => ({ kit: k, adds: missing.filter((e) => fits(e, { ...s, equipment: { ...s.equipment, [s.place]: [...kit, k] } })) }));
  return options.reduce<{ kit: Kit; adds: Exercise[] } | null>((a, b) => (b.adds.length > (a?.adds.length ?? 0) ? b : a), null);
}
