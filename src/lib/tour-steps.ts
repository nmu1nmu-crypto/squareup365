import type { Exercise } from '@/data/exercises';
import { amount, plural, weight } from './format';
import type { SetEntry, Unit } from './types';

/** Things on the live pages the practice tour can light up. A page marks each with `spot()` from src/lib/practice.ts. */
export type SpotId =
  | 'start' | 'video' | 'steps' | 'weight' | 'reps' | 'action' | 'reading' | 'plus10' | 'change' | 'swap' | 'later' | 'finish'
  | 'routines' | 'history' | 'new' | 'ways' | 'search' | 'muscles'
  // Not in the tour: the tips point at these, one on Today and one on the workout.
  | 'view' | 'options';

/** What the wording depends on. */
export type TourTalk = {
  /** The exercise being practised, and its first set. */
  exercise?: Exercise;
  set?: SetEntry;
  unit: Unit;
  /** The practice uses this person's own next workout, not a stand-in. */
  own: boolean;
  /** History shows made-up workouts. */
  examples: boolean;
};

export type TourStep = {
  part: 'Practice workout' | 'Look around';
  /** What to tap to go on. Without one, the bubble has a button. */
  tap?: SpotId;
  /** Also lit. */
  lit?: SpotId[];
  /** Lit things that can be used, as well as `tap`. */
  usable?: SpotId[];
  /** The page it happens on. */
  path: '/' | '/routines' | '/exercises' | '/history';
  /** Tapping leads to this page, and getting there is what goes on. */
  leads?: '/routines' | '/history';
  /** It happens in a menu that is open, so the bubble is drawn over that menu. */
  sheet?: boolean;
  next?: string;
  title: (t: TourTalk) => string;
  text: (t: TourTalk) => string;
};

const lifts = (t: TourTalk) => !!t.exercise && t.exercise.load !== 'bodyweight';
const reps = (t: TourTalk) => (t.exercise && t.set ? amount(t.exercise, t.set.reps) : plural(10, 'rep'));
const PRACTICE = { part: 'Practice workout', path: '/' } as const;

export const TOUR_STEPS: TourStep[] = [
  { ...PRACTICE, tap: 'start', title: (t) => (t.own ? 'This is your next workout' : 'Here’s one to practise on'), text: () => 'Tap Start workout. This is only practice, so nothing is saved.' },
  { ...PRACTICE, tap: 'video', title: () => 'Not sure how to do it?', text: () => 'Tap the video to make it bigger and see the steps.' },
  { ...PRACTICE, tap: 'video', lit: ['steps'], title: () => 'Follow along', text: () => 'The steps stay under the video while it plays. Tap the video to make it small again.' },
  {
    ...PRACTICE,
    tap: 'action',
    lit: ['weight', 'reps'],
    usable: ['weight', 'reps'],
    title: (t) => (lifts(t) ? 'Check your weight, then go' : t.exercise?.timed ? 'Check your time, then go' : 'Check your reps, then go'),
    text: (t) => `Tap ${lifts(t) && t.set?.kg ? `${weight(t.set.kg, t.unit)} or ` : lifts(t) ? 'the weight or ' : ''}${reps(t)} to change ${lifts(t) ? 'them' : 'it'}. When you’re set up, tap Start set 1.`,
  },
  { ...PRACTICE, tap: 'action', title: (t) => `Now do your ${reps(t)}`, text: () => 'Your set is being timed. Tap Finish set 1 when you’re done.' },
  { ...PRACTICE, tap: 'plus10', lit: ['reading'], title: () => 'Your rest starts by itself', text: () => 'Set 2 begins when it ends. Want longer? Tap +10.' },
  { ...PRACTICE, tap: 'change', title: () => 'Rack taken?', text: () => 'Tap the three dots next to the exercise.' },
  { ...PRACTICE, sheet: true, lit: ['swap', 'later'], next: 'Next', title: () => 'Swap it, or do it later', text: () => 'Choose a different exercise, or move this one to the end of your list.' },
  { ...PRACTICE, tap: 'finish', title: () => 'Finished for the day?', text: () => 'Tap Finish, even with sets left to do. The ones you did are kept.' },
  { part: 'Look around', path: '/', tap: 'routines', leads: '/routines', title: () => 'All your routines are in here', text: () => 'Tap Routines.' },
  { part: 'Look around', path: '/routines', tap: 'new', title: () => 'Want something new?', text: () => 'Tap the plus.' },
  { part: 'Look around', path: '/routines', sheet: true, lit: ['ways'], next: 'Next', title: () => 'Four ways to get a routine', text: () => 'Pick a ready-made one from Explore, or have one built around your time and equipment.' },
  { part: 'Look around', path: '/exercises', tap: 'history', lit: ['search', 'muscles'], leads: '/history', title: () => 'Look up any exercise', text: () => 'Search, or pick a muscle. Every one has a video. Now tap History.' },
  { part: 'Look around', path: '/history', next: 'Finish the tour', title: () => 'See how you’re doing', text: (t) => `Every workout you finish goes here.${t.examples ? ' These are examples until you’ve done your own.' : ''}` },
];

/** Where the second part begins. */
export const HALF_WAY = TOUR_STEPS.findIndex((s) => s.part === 'Look around');

/** "Practice workout, 3 of 9" */
export function placeOf(at: number): { label: string; fraction: number } {
  const { part } = TOUR_STEPS[at];
  const all = TOUR_STEPS.filter((s) => s.part === part);
  const n = all.indexOf(TOUR_STEPS[at]) + 1;
  return { label: `${part}, ${n} of ${all.length}`, fraction: n / all.length };
}
