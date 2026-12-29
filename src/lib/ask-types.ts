export type AimKind = 'fat' | 'muscle' | 'strength' | 'fitness' | 'weight' | 'mobility' | 'balance' | 'own';
export type Feel = 'better' | 'same' | 'worse';

/** One suggested change to a routine. `exerciseId` is the one already there, and `toId` the one to bring in. */
export type Change = {
  routineId: string;
  kind: 'swap' | 'add' | 'remove' | 'dose' | 'rest';
  exerciseId?: string;
  toId?: string;
  sets?: number;
  reps?: number;
  restSeconds?: number;
  why: string;
  used?: boolean;
};
export type Review = { at: number; summary: string; good: string[]; changes: Change[]; habits: string[]; ask: string };
export type Check = { at: number; value?: number; feel?: Feel };

/** Someone's goal, what the AI said if they asked it, and how it has gone since. Kept on this device only. */
export type Aim = {
  id: string;
  kind: AimKind;
  /** Their own words: the goal itself for `own`, otherwise anything they added. */
  words: string;
  start?: number;
  target?: number;
  routineIds: string[];
  createdAt: number;
  checkAt: number;
  /** The reminder on this phone, if they wanted one. */
  reminderId?: string;
  checks: Check[];
  /** Missing until they have their routines checked. */
  review?: Review;
};
