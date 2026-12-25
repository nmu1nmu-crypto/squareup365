import { READY_WEEKS } from '@/data/ready-weeks';
import { CATEGORIES, LEVELS, READY_ROUTINES } from '@/data/routines';
import type { ThemeName } from './theme';
import type { Routine } from './types';

const ORDER: ThemeName[] = ['green', 'gold', 'blue', 'ember', 'ice', 'forest'];

/** In the order Explore shows them, so that neighbours never match. */
const READY: Record<string, ThemeName> = {};
CATEGORIES.flatMap((c) => LEVELS.flatMap((l) => [...READY_ROUTINES, ...READY_WEEKS].filter((r) => r.category === c.id && r.level === l))).forEach((r, i) => {
  READY[r.id] = ORDER[i % ORDER.length];
});

export const readyTint = (id: string): ThemeName => READY[id];
/** A copy keeps its colour from Explore. */
export const tintOf = (r: Pick<Routine, 'id' | 'readyId'>): ThemeName => (r.readyId && READY[r.readyId]) || ORDER[[...r.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % ORDER.length];
