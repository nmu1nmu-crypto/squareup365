import type { PlanItem, Profile, Routine, Workout } from './types';

/** Usual amounts that changed on 2 January 2027: [before, now]. */
const CHANGED: Record<string, [number, number]> = {
  plank: [30, 60],
  'side-plank': [10, 30],
  'bear-plank': [10, 20],
  'childs-pose': [30, 15],
  'bird-dog': [6, 8],
  'curl-up': [5, 8],
  'back-extension': [5, 8],
};
/** Superman used to be counted in reps with a 2-second hold. Now it is one long hold, so its numbers are seconds. */
const SUPERMAN = { id: 'superman', perRep: 2, hold: 30 };

type Saved = { profile: Profile | null; active: Workout | null; workouts: Workout[]; routines: Routine[]; lastSyncedAt: number };

/** `usual` also moves amounts that were still the old default. Without it only superman changes, because its old number has no meaning any more. */
function items(list: PlanItem[], usual: boolean): PlanItem[] {
  let changed = false;
  const out = list.map((i) => {
    const [before, now] = CHANGED[i.exerciseId] ?? [];
    const reps = i.exerciseId === SUPERMAN.id ? SUPERMAN.hold : usual && i.reps === before ? now! : i.reps;
    if (reps === i.reps) return i;
    changed = true;
    return { ...i, reps };
  });
  return changed ? out : list;
}

function workout<W extends Workout | null>(w: W): W {
  if (!w?.exercises.some((e) => e.exerciseId === SUPERMAN.id)) return w;
  const exercises = w.exercises.map((e) => (e.exerciseId === SUPERMAN.id ? { ...e, targetReps: e.targetReps * SUPERMAN.perRep, sets: e.sets.map((s) => ({ ...s, reps: s.reps * SUPERMAN.perRep })) } : e));
  return { ...w, exercises, updatedAt: w.updatedAt + 1 };
}

/**
 * Brings data saved before these amounts changed up to date, once. Ready-made routines keep the times written for their level.
 * Edit times move by 1 ms only, so a newer edit on another device still wins, and everything is uploaded again once.
 */
export function withNewDoses<S extends Saved>(s: S): S {
  const routines = (s.routines ?? []).map((r) => {
    const list = items(r.items, !r.readyId);
    if (list === r.items) return r;
    const updatedAt = r.updatedAt + 1;
    // Nobody changed it by hand, so a suggested routine stays one.
    return { ...r, items: list, updatedAt, ...(r.madeAt === r.updatedAt && { madeAt: updatedAt }) };
  });
  const ready = new Set(routines.filter((r) => r.readyId).map((r) => r.id));
  const days = (changes: NonNullable<NonNullable<Profile['week']>['once']>) =>
    Object.fromEntries(Object.entries(changes).map(([at, d]) => [at, d.items ? { ...d, items: items(d.items, !ready.has(d.routineId ?? '')) } : d]));
  const week = s.profile?.week;
  const moved = week && { ...week, ...(week.once && { once: days(week.once) }), ...(week.turn && { turn: days(week.turn) }) };
  const profile = s.profile && moved && JSON.stringify(moved) !== JSON.stringify(week) ? { ...s.profile, week: moved, updatedAt: s.profile.updatedAt + 1 } : s.profile;
  return { ...s, routines, profile, active: workout(s.active ?? null), workouts: (s.workouts ?? []).map(workout), lastSyncedAt: 0 };
}
