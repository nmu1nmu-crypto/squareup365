import { ON_EXPLORE } from './explore';
import { weekOfCopy } from './routine';
import type { ThemeName } from './theme';
import type { Routine } from './types';

/** Next to each other these are easy to tell apart. */
const ORDER: ThemeName[] = ['green', 'gold', 'blue', 'ember', 'ice', 'forest'];

/** Named after a colour, so they have to be that colour. */
const NAMED: Record<string, ThemeName> = { 'legs-ski-blue': 'blue', 'legs-ski-red': 'ember' };

/** The rest are dealt out in Explore's order, so that posters side by side never match until a filter leaves some out. */
const READY = new Map<string, ThemeName>(Object.entries(NAMED));
let dealt = 0;
ON_EXPLORE.forEach((r, i) => {
  if (NAMED[r.id]) return;
  const beside = [ON_EXPLORE[i - 1], ON_EXPLORE[i + 1]].map((x) => x && READY.get(x.id));
  while (beside.includes(ORDER[dealt % ORDER.length])) dealt++;
  READY.set(r.id, ORDER[dealt++ % ORDER.length]);
});

/** The colour of something on Explore. */
export const readyTint = (id: string): ThemeName | null => READY.get(id) ?? null;

/** The colour of one of your routines. A copy keeps the one it had on Explore. */
export function tintOf(r: Pick<Routine, 'id' | 'readyId'>): ThemeName {
  const ready = r.readyId && readyTint(weekOfCopy(r.readyId)?.id ?? r.readyId);
  return ready || ORDER[[...r.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % ORDER.length];
}
