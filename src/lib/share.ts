import { BODY_PARTS, getExercise } from '@/data/exercises';
import { dose } from './format';
import { runAt } from './superset';
import type { CustomExercise, PlanItem, Routine } from './types';

/** What travels inside a shared link. No name, account or workout history. */
type Payload = {
  v: 1;
  t: string;
  r: number;
  /** exercise id, sets, reps (seconds when timed), and the superset it belongs to, if any */
  i: [string, number, number, number?][];
  /** The sender's own exercises that the routine uses. */
  x: Pick<CustomExercise, 'id' | 'name' | 'bodyPart' | 'load' | 'perSide' | 'notes'>[];
};
export type Shared = { title: string; restSeconds: number; items: PlanItem[]; custom: Payload['x'] };

const LINK = 'squareup365://shared?d=';
const LOADS = ['pair', 'single', 'barbell', 'machine', 'bodyweight'];

const encode = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function decode(code: string): string {
  const raw = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return decodeURIComponent([...raw].map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''));
}

/** A readable message that also carries the whole routine, so it works in any chat app without a server. */
export function shareText(routine: Pick<Routine, 'title' | 'items' | 'restSeconds'>, custom: CustomExercise[]): string {
  const used = custom.filter((c) => routine.items.some((i) => i.exerciseId === c.id));
  const payload: Payload = {
    v: 1,
    t: routine.title,
    r: routine.restSeconds,
    i: routine.items.map((i) => (i.group ? [i.exerciseId, i.sets, i.reps, i.group] : [i.exerciseId, i.sets, i.reps])),
    x: used.map(({ id, name, bodyPart, load, perSide, notes }) => ({ id, name, bodyPart, load, perSide, notes })),
  };
  const lines = routine.items.map((i, n) => `${getExercise(i.exerciseId)?.name ?? 'Exercise'}: ${dose(getExercise(i.exerciseId), i.sets, i.reps)}${runAt(routine.items, n).length > 1 ? ' (superset)' : ''}`);
  return `${routine.title}\n${lines.join('\n')}\n\nTo add it, copy this whole message and paste it in squareUpGym under Routines, Add a shared routine.\n${LINK}${encode(JSON.stringify(payload))}`;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const whole = (v: unknown, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || lo));
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Reads a routine out of a pasted message, a link or the bare code. Anything odd is dropped, and null means there was no routine in it. */
export function readShared(input: string): Shared | null {
  const code = /[?&]d=([\w-]+)/.exec(input)?.[1] ?? /^\s*([\w-]{20,})\s*$/.exec(input)?.[1];
  if (!code || code.length > 20_000) return null;
  let p: Partial<Payload>;
  try {
    p = JSON.parse(decode(code)) as Partial<Payload>;
  } catch {
    return null;
  }
  if (!p || p.v !== 1 || !Array.isArray(p.i)) return null;
  const custom = (Array.isArray(p.x) ? p.x : [])
    .filter((x) => x && UUID.test(String(x.id)) && text(x.name, 60) && BODY_PARTS.includes(x.bodyPart) && LOADS.includes(x.load))
    .slice(0, 30)
    .map((x) => ({ id: x.id, name: text(x.name, 60), bodyPart: x.bodyPart, load: x.load, perSide: x.perSide === true, notes: text(x.notes, 500) }));
  const items = p.i
    .filter((i) => Array.isArray(i) && (getExercise(String(i[0])) || custom.some((c) => c.id === i[0])))
    .slice(0, 30)
    .map(([exerciseId, sets, reps, group]) => ({ exerciseId, sets: whole(sets, 1, 10), reps: whole(reps, 1, getExercise(String(exerciseId))?.timed ? 7200 : 100), ...(group && { group: whole(group, 1, 99) }) }));
  if (!items.length) return null;
  return { title: text(p.t, 40) || 'Shared routine', restSeconds: typeof p.r === 'number' && p.r >= 10 && p.r <= 600 ? Math.round(p.r) : 90, items, custom };
}
