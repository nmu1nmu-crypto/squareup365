import type { Exercise } from '@/data/exercises';
import type { Unit } from './types';

const LB = 2.2046226218;

export const toUnit = (kg: number, unit: Unit) => (unit === 'kg' ? kg : kg * LB);
export const fromUnit = (value: number, unit: Unit) => (unit === 'kg' ? value : value / LB);

/** kg to the nearest 0.25, lb to the nearest 0.5. */
export function weightNumber(kg: number, unit: Unit): string {
  const step = unit === 'kg' ? 4 : 2;
  return String(Math.round(toUnit(kg, unit) * step) / step);
}

export const weight = (kg: number, unit: Unit) => `${weightNumber(kg, unit)} ${unit}`;

export function volume(kg: number, unit: Unit): string {
  const v = Math.round(toUnit(kg, unit));
  if (unit === 'kg' && v >= 10000) return `${(v / 1000).toFixed(1)} t`;
  return `${v.toLocaleString('en-GB')} ${unit}`;
}

/** Metres as km, or miles for people who use lb. */
export const distance = (metres: number, unit: Unit) => `${(metres / (unit === 'kg' ? 1000 : 1609.344)).toFixed(2)} ${unit === 'kg' ? 'km' : 'mi'}`;

/** For tight spaces: "480 kg", "3.4 t", "7.4k lb". */
export function volumeShort(kg: number, unit: Unit): string {
  const v = Math.round(toUnit(kg, unit));
  if (v < 1000) return `${v} ${unit}`;
  return `${(v / 1000).toFixed(v < 100_000 ? 1 : 0)}${unit === 'kg' ? ' t' : 'k lb'}`;
}

/** "45 s", "10 min", "1:30 min" */
export function duration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  return seconds % 60 ? `${clock(seconds * 1000)} min` : `${seconds / 60} min`;
}

/** What one set asks for: "10 reps", or "30 s" when it's timed, or "30 steps". */
export const amount = (ex: Exercise | undefined, reps: number) => (ex?.timed ? duration(reps) : plural(reps, ex?.steps ? 'step' : 'rep'));

/** The heading over a column of sets. */
export const countLabel = (ex: Exercise, short = inRounds(ex)) => (ex.timed === 'cardio' && !short ? 'Minutes' : ex.timed ? 'Seconds' : ex.steps ? 'Steps' : 'Reps') + (ex.perSide ? ' a side' : '');

/** "3 × 10", or "3 × 30 s" when it's timed. */
export const dose = (ex: Exercise | undefined, sets: number, reps: number) => `${sets} × ${ex?.timed ? duration(reps) : ex?.steps ? amount(ex, reps) : reps}`;

/** What you did in each set: "10 kg × 10, 10, 9", "11, 11, 10 reps" or "30 s, 25 s". The weight is only repeated when it changes. */
export function setsLabel(ex: Exercise, sets: { kg: number; reps: number }[], unit: Unit): string {
  const groups: { kg: number; reps: number[] }[] = [];
  for (const { kg, reps } of sets) {
    const last = groups[groups.length - 1];
    if (last?.kg === kg) last.reps.push(reps);
    else groups.push({ kg, reps: [reps] });
  }
  return groups
    .map(({ kg, reps }) => {
      const counts = ex.timed ? reps.map(duration).join(', ') : reps.join(', ');
      if (kg && ex.load !== 'bodyweight') return `${weight(kg, unit)} × ${counts}`;
      return ex.timed ? counts : `${counts} ${ex.steps ? 'step' : 'rep'}${reps.length === 1 && reps[0] === 1 ? '' : 's'}`;
    })
    .join(', ');
}

/** The unit inside a box you type a set into. */
export const countUnit = (ex: Exercise, short = inRounds(ex)) => (ex.timed === 'cardio' && !short ? 'min' : ex.timed ? 'sec' : ex.steps ? 'steps' : 'reps');

/** Hard cardio done in short rounds, such as battle ropes, rather than one long steady stretch. */
export const inRounds = (ex: Exercise) => ex.timed === 'cardio' && (ex.target ?? 0) > 0 && ex.target! <= 60;

/** The same, or a machine used for intervals, such as 8 rounds of 30 seconds on a bike. Shown in seconds. */
export const shortRounds = (ex: Exercise, sets: number, seconds: number) => inRounds(ex) || (ex.timed === 'cardio' && sets > 1 && seconds <= 120);

/** "22.5 kg each", "12 kg", "Band", "Bodyweight" */
export function loadLabel(ex: Exercise, kg: number, unit: Unit, sets = 1): string {
  if (ex.timed === 'cardio') return inRounds(ex) ? 'Short rounds' : sets > 2 ? 'Hard rounds' : 'Steady pace';
  if (ex.stretch) return 'Easy pace';
  if (ex.needs.flat().some((k) => k === 'bands' || k === 'loop-bands')) return 'Band';
  if (ex.load === 'bodyweight' || kg === 0) return 'Bodyweight';
  return weight(kg, unit) + (ex.load === 'pair' ? ' each' : '');
}

/** "46 min", "2 h", "2 h 27 min" */
export const hours = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`);

export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** "42 kg est. 1RM", "18 reps" or "45 s" */
export const bestLabel = (b: { kind: 'max' | 'reps' | 'time'; value: number }, unit: Unit) => (b.kind === 'time' ? duration(b.value) : b.kind === 'reps' ? `${b.value} reps` : `${weight(b.value, unit)} est. 1RM`);

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function longDate(t: number): string {
  const d = new Date(t);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
export function shortDate(t: number): string {
  const d = new Date(t);
  return `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}
/** "21 to 27 December", or "28 Dec to 3 Jan" across two months. */
export function dayRange(from: number, to: number): string {
  const [a, b] = [new Date(from), new Date(to)];
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} to ${b.getDate()} ${MONTHS[b.getMonth()]}`;
  return `${a.getDate()} ${MONTHS[a.getMonth()].slice(0, 3)} to ${b.getDate()} ${MONTHS[b.getMonth()].slice(0, 3)}`;
}
export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
