import { ON_EXPLORE } from './explore';
import { weekOfCopy } from './routine';
import type { ThemeName } from './theme';
import type { Routine } from './types';

/** Next to each other these are easy to tell apart. */
const ORDER: ThemeName[] = ['green', 'gold', 'blue', 'ember', 'ice', 'forest'];

/** Named after a colour, so they have to be that colour. */
const NAMED: Record<string, ThemeName> = { 'legs-ski-blue': 'blue', 'legs-ski-red': 'ember' };

/** The rest are dealt out in Explore's order, so that posters side by side never match until a filter leaves some out. */
const READY = new Map([...ON_EXPLORE.filter((r) => !NAMED[r.id]).map((r, i) => [r.id, ORDER[i % ORDER.length]] as const), ...Object.entries(NAMED)]);

/** The colour of something on Explore. */
export const readyTint = (id: string): ThemeName | null => READY.get(id) ?? null;

/** The colour of one of your routines. A copy keeps the one it had on Explore. */
export function tintOf(r: Pick<Routine, 'id' | 'readyId'>): ThemeName {
  const ready = r.readyId && readyTint(weekOfCopy(r.readyId)?.id ?? r.readyId);
  return ready || ORDER[[...r.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % ORDER.length];
}
