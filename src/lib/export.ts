import type { Aim } from './ask-types';
import { getExercise } from '@/data/exercises';
import { dateKey } from './week';
import { weightNumber } from './format';
import { minutesOf } from './progress';
import { finished } from './training';
import type { CustomExercise, Measure, Profile, Routine, Unit, Workout } from './types';

type Data = { profile: Profile | null; workouts: Workout[]; routines: Routine[]; customExercises: CustomExercise[]; measures: Measure[]; aims?: Aim[] };

/** Quotes text for a spreadsheet. A leading = + - or @ would run as a formula, and names can come from a friend's shared routine. */
const cell = (v: string | number): string => {
  if (typeof v === 'number') return String(v);
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const nameOf = (id: string) => getExercise(id)?.name ?? 'Exercise';

/** Every finished set, oldest first, one to a row. A workout saved without exercises gets one row with its time. */
export function workoutsCsv(workouts: Workout[], unit: Unit): string {
  const rows: (string | number)[][] = [['Date', 'Workout', 'Exercise', 'Set', `Weight (${unit})`, 'Weight is for', 'Reps', 'Seconds', 'Workout effort (1-10)']];
  for (const w of finished(workouts).reverse()) {
    if (!w.exercises.length) rows.push([dateKey(w.startedAt), w.title, `Time only, ${Math.round(minutesOf(w))} min`, '', '', '', '', '', w.effort ?? '']);
    for (const e of w.exercises) {
      const ex = getExercise(e.exerciseId);
      e.sets.filter((s) => s.done).forEach((s, i) =>
        rows.push([dateKey(w.startedAt), w.title, nameOf(e.exerciseId), i + 1, s.kg ? Number(weightNumber(s.kg, unit)) : '', s.kg ? (ex?.load === 'pair' ? 'each dumbbell' : 'total') : '', ex?.timed ? '' : s.reps, ex?.timed ? s.reps : '', w.effort ?? '']),
      );
    }
  }
  // The mark at the start tells Excel the text is UTF-8.
  return `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}

/** Everything the person made or logged. Readings from Apple Health are left out, because we promise those stay on the device. */
export function everythingJson(s: Data, now = Date.now()): string {
  const kept = <X extends { deletedAt?: number | null }>(list: X[]) => list.filter((x) => !x.deletedAt);
  const named = <X extends { exerciseId: string }>(list: X[]) => list.map((x) => ({ name: nameOf(x.exerciseId), ...x }));
  return JSON.stringify(
    {
      app: 'squareUpGym',
      format: 1,
      exportedAt: new Date(now).toISOString(),
      notes: 'Weights are in kg. Times are milliseconds since 1970. For timed exercises, reps are seconds.',
      profile: s.profile,
      workouts: finished(s.workouts).map((w) => ({ ...w, exercises: named(w.exercises) })),
      routines: kept(s.routines).map((r) => ({ ...r, items: named(r.items) })),
      ownExercises: kept(s.customExercises),
      measures: kept(s.measures).filter((m) => !m.fromHealth),
      goals: s.aims,
    },
    null,
    2,
  );
}
