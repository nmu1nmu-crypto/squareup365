import { BODY_PARTS, getExercise } from '@/data/exercises';
import { dose } from './format';
import { runAt } from './superset';
import type { CustomExercise, PlanItem, Routine } from './types';

/** What a shared link stands for. No name, account or workout history. */
type Payload = {
  v: 1;
  t: string;
  r: number;
  /** exercise id, sets, reps (seconds when timed), and the superset it belongs to, if any */
  i: [string, number, number, number?][];
  /** The sender's own exercises that the routine uses. */
  x: Pick<CustomExercise, 'id' | 'name' | 'bodyPart' | 'load' | 'perSide' | 'notes'>[];
};
/** `missing` counts exercises this version of the app doesn't have yet. */
export type Shared = { title: string; restSeconds: number; items: PlanItem[]; custom: Payload['x']; missing: number };

/** Where links point. The website shows the routine to people without the app, and iPhones with it open the app instead. */
const SITE = 'https://squareupgym.com/r/';
/** Made by the server, see the shared_routines migration. */
const CODE = '[a-hjkmnp-z2-9]{8}';
const LOADS = ['pair', 'single', 'barbell', 'machine', 'bodyweight'];

const encode = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function decode(code: string): string {
  const raw = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return decodeURIComponent([...raw].map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''));
}

type Routed = Pick<Routine, 'title' | 'items' | 'restSeconds'>;

/** What a link stands for. */
export function pack(routine: Routed, custom: CustomExercise[]): Payload {
  return {
    v: 1,
    t: routine.title.slice(0, 40),
    r: routine.restSeconds,
    i: routine.items.map((i) => (i.group ? [i.exerciseId, i.sets, i.reps, i.group] : [i.exerciseId, i.sets, i.reps])),
    x: custom.filter((c) => routine.items.some((i) => i.exerciseId === c.id)).map(({ id, name, bodyPart, load, perSide, notes }) => ({ id, name, bodyPart, load, perSide, notes })),
  };
}

/** The short link for a routine the server has. */
export const shortLink = (code: string) => `${SITE}${code}`;
/** A link with the whole routine inside, so it needs no server. Long, but it opens the same way. */
export const longLink = (routine: Payload) => `${SITE}?d=${encode(JSON.stringify(routine))}`;

/** Every exercise written out, with the link at the end. */
export function listText(routine: Routed, link: string): string {
  const lines = routine.items.map((i, n) => `${getExercise(i.exerciseId)?.name ?? 'Exercise'}: ${dose(getExercise(i.exerciseId), i.sets, i.reps)}${runAt(routine.items, n).length > 1 ? ' (superset)' : ''}`);
  return `${routine.title}\n${lines.join('\n')}\n\nAdd it to squareUpGym:\n${link}`;
}

/** The code of a short link, from an address or anywhere in a message. */
export const codeIn = (input: string): string | null => new RegExp(`(?:^|/)r/(${CODE})(?![\\w-])`).exec(input)?.[1] ?? null;

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const whole = (v: unknown, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || lo));
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Reads a routine out of a pasted message, a link or the bare code. Anything odd is dropped, and null means there was no routine in it. */
export function readShared(input: string): Shared | null {
  const code = /[?&]d=([\w-]+)/.exec(input)?.[1] ?? /^\s*([\w-]{20,})\s*$/.exec(input)?.[1];
  if (!code || code.length > 20_000) return null;
  try {
    return unpack(JSON.parse(decode(code)));
  } catch {
    return null;
  }
}

/** Checks a routine that came from someone else. */
export function unpack(data: unknown): Shared | null {
  const p = data as Partial<Payload> | null;
  if (!p || p.v !== 1 || !Array.isArray(p.i)) return null;
  const custom = (Array.isArray(p.x) ? p.x : [])
    .filter((x) => x && UUID.test(String(x.id)) && text(x.name, 60) && BODY_PARTS.includes(x.bodyPart) && LOADS.includes(x.load))
    .slice(0, 30)
    .map((x) => ({ id: x.id, name: text(x.name, 60), bodyPart: x.bodyPart, load: x.load, perSide: x.perSide === true, notes: text(x.notes, 500) }));
  const sent = p.i.filter((i) => Array.isArray(i)).slice(0, 30);
  const items = sent
    .filter((i) => getExercise(String(i[0])) || custom.some((c) => c.id === i[0]))
    .map(([exerciseId, sets, reps, group]) => ({ exerciseId, sets: whole(sets, 1, 10), reps: whole(reps, 1, getExercise(String(exerciseId))?.timed ? 7200 : 100), ...(group && { group: whole(group, 1, 99) }) }));
  if (!items.length) return null;
  return { title: text(p.t, 40) || 'Shared routine', restSeconds: typeof p.r === 'number' && p.r >= 10 && p.r <= 600 ? Math.round(p.r) : 90, items, custom, missing: sent.length - items.length };
}
