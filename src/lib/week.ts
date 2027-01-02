import type { BodyPart } from '@/data/exercises';
import { splice } from './list';
import { itemsOf, type ReadyCopy } from './routine';
import { DEFAULT_REST, SPREAD, weekdaysOf } from './setup';
import { focusOf } from './trainer';
import { buildPlan, finished, listed, newId, outdated, weekStart } from './training';
import type { DayChange, Plan, PlanItem, PlanSession, Profile, Routine, Week, Workout } from './types';

/** The person's week and the routines it points at. Every function here returns a new copy. */
export type Weekly = { profile: Profile; routines: Routine[] };

const pad = (n: number) => String(n).padStart(2, '0');
/** The local date, such as "2026-12-23". Sorts in date order. */
export const dateKey = (at: number): string => {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** 0 for Monday. */
export const weekdayOf = (at: number): number => (new Date(at).getDay() + 6) % 7;

export const EMPTY_WEEK = (madeAt = Date.now()): Week => ({ days: Array<null>(7).fill(null), madeAt });
const weekOf = (p: Profile): Week => p.week ?? EMPTY_WEEK(0);
const live = (routines: Routine[], id: string | null) => routines.find((r) => r.id === id && listed(r)) ?? null;

/** A session, by its place in the week's `days`. Used in the same spots as a date. */
export type SessionKey = `s${number}`;
/** What a change is about: a date, or a session with no date. */
export type When = number | SessionKey;
const isSession = (at: When): at is SessionKey => typeof at === 'string';
/** Reads a `When` back from a page's address. */
export const whenOf = (param: string): When => (param.startsWith('s') ? (param as SessionKey) : Number(param));
/** The place in the week's `days`. */
const slotOf = (at: When): number => (isSession(at) ? Number(at.slice(1)) : weekdayOf(at));
/** What was changed for that date, or for that session this round. */
const changeAt = (p: Profile, at: When): DayChange | undefined => (isSession(at) ? weekOf(p).turn?.[slotOf(at)] : weekOf(p).once?.[dateKey(at)]);

export type DayPlan = {
  /** Midnight at the start of the day. */
  at: number;
  weekday: number;
  /** Null on a rest day. */
  routine: Routine | null;
  /** What to do that day. Differs from the routine when something was changed for that day only. */
  items: PlanItem[];
  /** Changed for this day only. */
  once: boolean;
};

export function planFor(at: number, s: Weekly): DayPlan;
export function planFor(at: When, s: Weekly): Omit<DayPlan, 'at'> & { at: When };
export function planFor(at: When, { profile, routines }: Weekly): Omit<DayPlan, 'at'> & { at: When } {
  if (isSession(at)) {
    const usual = live(routines, weekOf(profile).days[slotOf(at)]);
    const change = usual ? changeAt(profile, at) : undefined;
    // A routine picked for this round that is gone since leaves the usual one.
    const other = change ? live(routines, change.routineId) : null;
    return { at, weekday: slotOf(at), routine: other ?? usual, items: other ? (change?.items ?? other.items) : (usual?.items ?? []), once: !!other };
  }
  const start = new Date(at).setHours(0, 0, 0, 0);
  const weekday = weekdayOf(at);
  const change = weekOf(profile).once?.[dateKey(at)];
  const routine = live(routines, change ? change.routineId : weekOf(profile).days[weekday]);
  return { at: start, weekday, routine, items: routine ? (change?.items ?? routine.items) : [], once: !!change };
}

/** The exercises already in the place you are adding to: a routine, a day in the week, or the current workout. */
export function alreadyIn(to: { routine?: string; day?: string; every?: string }, s: Weekly, active: Pick<Workout, 'exercises'> | null): string[] {
  const ids = (items: { exerciseId: string }[]) => items.map((i) => i.exerciseId);
  if (to.routine) return ids(s.routines.find((r) => r.id === to.routine)?.items ?? []);
  if (!to.day) return ids(active?.exercises ?? []);
  const { items, routine } = planFor(whenOf(to.day), s);
  // A change for every time lands in the routine as well as on the day.
  return ids(to.every === '1' && routine ? [...items, ...routine.items] : items);
}

/** The body parts trained in the place you are adding to, so the list can open on them. */
export function focusIn(to: { routine?: string; day?: string }, s: Weekly, active: Pick<Workout, 'title' | 'exercises'> | null): BodyPart[] {
  if (to.routine) {
    const r = s.routines.find((x) => x.id === to.routine);
    return r ? focusOf(r.title, r.items) : [];
  }
  if (!to.day) return active ? focusOf(active.title, itemsOf(active)) : [];
  const { items, routine } = planFor(whenOf(to.day), s);
  return focusOf(routine?.title ?? '', items);
}

export type WeekDay = DayPlan & { today: boolean; past: boolean; workout: Workout | null };

/** Monday to Sunday, with the workout done on each day. */
export function thisWeek(s: Weekly, workouts: Workout[], now = Date.now()): WeekDay[] {
  const monday = weekStart(now);
  const today = dateKey(now);
  const done = new Map<string, Workout[]>();
  for (const w of finished(workouts)) done.set(dateKey(w.finishedAt!), [...(done.get(dateKey(w.finishedAt!)) ?? []), w]);
  return Array.from({ length: 7 }, (_, i) => {
    const day = planFor(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i).getTime(), s);
    const key = dateKey(day.at);
    const trained = done.get(key) ?? [];
    // With two workouts in a day, the planned one is the one to show.
    return { ...day, today: key === today, past: key < today, workout: trained.find((w) => w.routineId === day.routine?.id) ?? trained[0] ?? null };
  });
}

/** A session in the round. `weekday` is its place in the week, `n` its number, from 1. */
export type SessionDay = Omit<WeekDay, 'at' | 'routine'> & { at: SessionKey; routine: Routine; n: number };
export type Round = {
  sessions: SessionDay[];
  done: number;
  /** The first one not done, whatever the order the others were done in. */
  next: SessionDay | null;
  /** Finished in this round most recently. */
  last: SessionDay | null;
  /** Every session is done, when the last one ended. Null while there are some left. */
  endedAt: number | null;
  /** All were done before today, so what is shown is already the next round. */
  over: boolean;
};

/** The training days of the week as sessions, in order and without dates. A finished workout ticks off the first session with its routine. */
export function roundOf(s: Weekly, workouts: Workout[], now = Date.now()): Round {
  const since = weekOf(s.profile).round ?? weekStart(now).getTime();
  const read = (from: Weekly, log: Workout[]) => {
    const list = weekOf(from.profile).days.flatMap((id, i): SessionDay[] => {
      const { routine, ...plan } = planFor(`s${i}`, from);
      return id && routine ? [{ ...plan, at: `s${i}`, routine, n: 0, today: false, past: false, workout: null }] : [];
    });
    list.forEach((d, i) => (d.n = i + 1));
    let last: SessionDay | null = null;
    for (const w of log) {
      const hit = list.find((d) => !d.workout && d.routine.id === w.routineId);
      if (!hit) continue;
      hit.workout = w;
      last = hit;
    }
    return { sessions: list, last, next: list.find((d) => !d.workout) ?? null };
  };
  const log = finished(workouts).filter((w) => w.finishedAt! > since).sort((a, b) => a.finishedAt! - b.finishedAt!);
  const round = read(s, log);
  const endedAt = round.last && !round.next ? round.last.workout!.finishedAt! : null;
  const over = endedAt !== null && dateKey(endedAt) < dateKey(now);
  const shown = over ? read({ ...s, profile: nextRound(s.profile, endedAt, now) }, []) : round;
  return { ...shown, done: shown.sessions.filter((d) => d.workout).length, endedAt, over };
}

/** Begins again at session 1. Workouts finished after `since` count. */
export const nextRound = (p: Profile, since: number, now = Date.now()): Profile => withWeek(p, { round: since, turn: {} }, now);

/** Moves a session to another place in the order. The training days stay the same, so it changes day too. */
export function moveSession(s: Weekly, from: number, to: number, now = Date.now()): Profile {
  const { days, turn = {} } = weekOf(s.profile);
  const slots = days.flatMap((id, i) => (live(s.routines, id) ? [i] : []));
  const order = splice(splice(slots, from, 1), to, 0, slots[from]);
  const [nextDays, nextTurn] = [[...days], { ...turn }];
  slots.forEach((slot, i) => {
    nextDays[slot] = days[order[i]];
    delete nextTurn[slot];
    if (turn[order[i]]) nextTurn[slot] = turn[order[i]];
  });
  return withWeek(s.profile, { days: nextDays, turn: nextTurn }, now);
}

/** The next planned day after `at`, up to a week ahead. */
export function nextPlanned(at: number, s: Weekly): DayPlan | null {
  const d = new Date(at);
  for (let i = 1; i <= 7; i++) {
    const day = planFor(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime(), s);
    if (day.routine) return day;
  }
  return null;
}

/** The weekdays a routine is on every week. */
export const daysOf = (profile: Profile, routineId: string): number[] => weekOf(profile).days.flatMap((id, i) => (id === routineId ? [i] : []));

/** The routines on this person's usual week, Monday first, each once. */
export const weekRoutines = (profile: Profile, routines: Routine[]): Routine[] => [...new Set(weekOf(profile).days)].flatMap((id) => live(routines, id) ?? []);

/** Saves a week, and keeps the number of training days in step with it. */
function withWeek(profile: Profile, change: Partial<Week>, now: number): Profile {
  const old = weekOf(profile);
  const week = { ...old, ...change };
  // A session that got another routine for good starts without this round's changes.
  if (change.days && !change.turn && old.turn) week.turn = Object.fromEntries(Object.entries(old.turn).filter(([i]) => week.days[+i] && week.days[+i] === old.days[+i]));
  const monday = dateKey(weekStart(now).getTime());
  const once = Object.fromEntries(Object.entries(week.once ?? {}).filter(([k]) => k >= monday));
  const weekdays = week.days.flatMap((id, i) => (id ? [i] : []));
  const count = Math.min(5, Math.max(2, weekdays.length)) as Profile['daysPerWeek'];
  return { ...profile, week: { ...week, once }, weekdays, ...(weekdays.length && { daysPerWeek: count }), updatedAt: now };
}

const setOnce = (p: Profile, at: When, change: DayChange | null, now: number): Profile => {
  if (isSession(at)) {
    const { [slotOf(at)]: _, ...others } = weekOf(p).turn ?? {};
    return withWeek(p, { turn: change ? { ...others, [slotOf(at)]: change } : others }, now);
  }
  const { [dateKey(at)]: _, ...rest } = weekOf(p).once ?? {};
  return withWeek(p, { once: change ? { ...rest, [dateKey(at)]: change } : rest }, now);
};

/** Puts a routine, or a rest day, on one date or on that weekday every week. For a session it is this round or every round. */
export function changeDay(p: Profile, at: When, routineId: string | null, every: boolean, now = Date.now()): Profile {
  if (every) return setOnce(withWeek(p, { days: weekOf(p).days.map((id, i) => (i === slotOf(at) ? routineId : id)) }, now), at, null, now);
  return setOnce(p, at, weekOf(p).days[slotOf(at)] === routineId ? null : { routineId }, now);
}

/**
 * Does one day's workout on another day this week, just this once. A later day takes the workout it replaces, so nothing
 * is lost. Otherwise the day it came from becomes a rest day.
 */
export function moveDay(s: Weekly, from: number, to: number, now = Date.now()): Profile {
  const day = planFor(from, s);
  if (!day.routine) return s.profile;
  const on = (at: number, d: DayPlan): DayChange => {
    const items = weekOf(s.profile).once?.[dateKey(at)]?.items;
    return { routineId: d.routine?.id ?? null, ...(items && d.routine && { items }) };
  };
  return setOnce(setOnce(s.profile, to, on(from, day), now), from, from > to ? on(to, planFor(to, s)) : { routineId: null }, now);
}

/** Changes the exercises for one date or session, or in the routine itself. */
export function editDay(s: Weekly, at: When, every: boolean, edit: (items: PlanItem[]) => PlanItem[], now = Date.now()): Weekly {
  const { routine, items } = planFor(at, s);
  if (!routine) return s;
  if (!every) {
    const next = edit(items);
    // Back to the usual, as after Undo, so later changes to the routine show up on this day again.
    const usual = weekOf(s.profile).days[slotOf(at)] === routine.id && JSON.stringify(next) === JSON.stringify(routine.items);
    return { ...s, profile: setOnce(s.profile, at, usual ? null : { routineId: routine.id, items: next }, now) };
  }
  const change = changeAt(s.profile, at);
  return {
    routines: s.routines.map((r) => (r.id === routine.id ? { ...r, items: edit(r.items), updatedAt: now } : r)),
    // A day that already has its own list keeps it, with this change made there too.
    profile: change?.items ? setOnce(s.profile, at, { ...change, items: edit(change.items) }, now) : s.profile,
  };
}

/** Puts a routine on exactly these weekdays. Other days it was on become rest days. */
export function setRoutineDays(p: Profile, routineId: string, days: number[], now = Date.now()): Profile {
  return withWeek(p, { days: weekOf(p).days.map((id, i) => (days.includes(i) ? routineId : id === routineId ? null : id)) }, now);
}

/** Keeps a routine in exactly these sessions, by their place in the week, and adds it as `extra` new ones after the last. */
export function setRoutineSessions(s: Weekly, routineId: string, slots: number[], extra: number, now = Date.now()): Profile {
  let profile = setRoutineDays(s.profile, routineId, slots, now);
  for (let n = 0; n < extra; n++) {
    const used = weekOf(profile).days.map((id) => !!live(s.routines, id));
    const last = used.lastIndexOf(true);
    // Leaves a day off after the last one where that fits. With no room there it takes any day off, and moves to the end.
    const slot = last < 5 ? last + (last < 0 ? 1 : 2) : last === 5 ? 6 : used.indexOf(false);
    if (slot < 0) break;
    profile = setRoutineDays(profile, routineId, [...daysOf(profile, routineId), slot], now);
    const order = used.flatMap((on, i) => (on || i === slot ? [i] : []));
    if (slot < last) profile = moveSession({ ...s, profile }, order.indexOf(slot), order.length - 1, now);
  }
  return profile;
}

/** Makes these the whole week, one routine on each of their days. Other routines stay in the list, but without a day. */
export function setWeek(p: Profile, days: { day: number; routineId: string }[], now = Date.now()): Profile {
  return withWeek(p, { days: Array.from({ length: 7 }, (_, i) => days.find((d) => d.day === i)?.routineId ?? null), once: {}, turn: {} }, now);
}

/** Takes a routine out of the week, for when it is deleted or archived. */
export function dropRoutine(p: Profile, routineId: string, now = Date.now()): Profile {
  const w = weekOf(p);
  const once = Object.entries(w.once ?? {});
  const turn = Object.entries(w.turn ?? {});
  const kept = ([, c]: [string, DayChange]) => c.routineId !== routineId;
  if (!w.days.includes(routineId) && once.every(kept) && turn.every(kept)) return p;
  return withWeek(p, { days: w.days.map((id) => (id === routineId ? null : id)), once: Object.fromEntries(once.filter(kept)), ...(w.turn && { turn: Object.fromEntries(turn.filter(([i, c]) => kept([i, c]) && w.days[+i] !== routineId)) }) }, now);
}

/** Puts a routine away. It keeps its days in mind for when it comes back. */
export function archive(s: Weekly, id: string, now = Date.now()): Weekly {
  const days = daysOf(s.profile, id);
  return { routines: s.routines.map((r) => (r.id === id ? { ...r, archived: { at: now, days }, updatedAt: now } : r)), profile: dropRoutine(s.profile, id, now) };
}

/** Brings a routine back, on its old days where nothing has taken them since. */
export function restore(s: Weekly, id: string, now = Date.now()): Weekly {
  const days = (s.routines.find((r) => r.id === id)?.archived?.days ?? []).filter((d) => !live(s.routines, weekOf(s.profile).days[d]));
  return { routines: s.routines.map((r) => (r.id === id ? { ...r, archived: null, updatedAt: now } : r)), profile: days.length ? setRoutineDays(s.profile, id, days, now) : s.profile };
}

/** Made by a suggested week and not changed since. */
export const untouched = (r: Routine): boolean => !r.archived && r.madeAt !== undefined && r.madeAt === r.updatedAt;

/**
 * Turns a suggested week into real routines and puts them on these weekdays. Routines from the last suggested week go,
 * unless the person has changed them.
 */
export function applyPlan(s: Weekly, sessions: PlanSession[], weekdays: number[], from: 'setup' | 'gympal', now = Date.now()): Weekly {
  const kept = s.routines.map((r) => (untouched(r) && !r.deletedAt ? { ...r, deletedAt: now, updatedAt: now } : r));
  const names = new Set(kept.filter((r) => !r.deletedAt).map((r) => r.title));
  const made = sessions.map((x): Routine => {
    let title = x.title;
    for (let n = 2; names.has(title); n++) title = `${x.title} ${n}`;
    names.add(title);
    return { id: newId(), title, items: x.items, restSeconds: x.restSeconds ?? s.profile.restSeconds ?? DEFAULT_REST, from, madeAt: now, updatedAt: now };
  });
  const days = Array.from({ length: 7 }, (_, i) => made[weekdays.indexOf(i)]?.id ?? null);
  return { routines: [...made, ...kept], profile: withWeek(s.profile, { days, once: {}, turn: {}, madeAt: now }, now) };
}

/**
 * A first week made from ready routines, one for each that differs, in place of any suggested before. They count as
 * suggested, so a later plan replaces the ones nobody has changed.
 */
export function startWeek(s: Weekly, list: { day: number; copy: ReadyCopy }[], now = Date.now()): Weekly {
  const kept = s.routines.map((r) => (untouched(r) && !r.deletedAt ? { ...r, deletedAt: now, updatedAt: now } : r));
  const made = new Map<string, Routine>();
  for (const { copy } of list) if (!made.has(copy.readyId)) made.set(copy.readyId, { id: newId(), ...copy, from: 'setup', madeAt: now, updatedAt: now });
  const days = Array.from({ length: 7 }, (_, i) => made.get(list.find((d) => d.day === i)?.copy.readyId ?? '')?.id ?? null);
  return { routines: [...made.values(), ...kept], profile: withWeek(s.profile, { days, once: {}, turn: {}, madeAt: now }, now) };
}

/** Before 24 December 2026 there was a "fitness" goal, with sets of 12. Endurance is the closest now. */
const withGoal = (p: Profile): Profile => ((p.goal as string) === 'fitness' ? { ...p, goal: 'endurance' } : p);

/**
 * Gives a profile from before weeks were made of routines one of its own, from the plan it had. People who make their
 * own workouts start with an empty week, because they never chose days.
 */
export function settle({ profile: saved, routines }: Weekly, plan: Plan | null, now = Date.now()): Weekly {
  const profile = withGoal(saved);
  if (profile.week) return { profile, routines };
  // One step newer, so it is backed up, but a real edit on another device still wins.
  const updatedAt = profile.updatedAt + 1;
  if (profile.own) return { routines, profile: { ...profile, week: EMPTY_WEEK(now), updatedAt } };
  const { sessions, source } = plan && !outdated(plan) ? plan : buildPlan(profile, now);
  const days = weekdaysOf(profile) ?? SPREAD[sessions.length as Profile['daysPerWeek']] ?? SPREAD[profile.daysPerWeek];
  const made = applyPlan({ profile, routines }, sessions, days, source === 'coach' ? 'gympal' : 'setup', now);
  return { ...made, profile: { ...made.profile, updatedAt } };
}

/**
 * The profile to keep when the backup has one too: the newer edit, or the backup on a new device. Two devices that each
 * made a week from the same old plan settle on the one that was backed up first.
 */
export function mergeWeekly(mine: Weekly | null, theirs: Profile | undefined, routines: Routine[], firstSync: boolean, now = Date.now()): { profile: Profile | null; routines: Routine[] } {
  if (!mine) return theirs ? settle({ profile: theirs, routines }, null, now) : { profile: null, routines };
  const { profile } = mine;
  const same = theirs?.updatedAt === profile.updatedAt && !!theirs.week && theirs.week.madeAt !== profile.week?.madeAt;
  if (!theirs || !(firstSync || same || theirs.updatedAt > profile.updatedAt)) return { profile, routines };
  // Saved by a version of the app that didn't have weeks yet, so ours is kept.
  if (!theirs.week && !firstSync) return { profile: { ...withGoal(theirs), week: profile.week, updatedAt: theirs.updatedAt + 1 }, routines };
  const madeAt = profile.week?.madeAt;
  const used = JSON.stringify(theirs.week ?? {});
  // Our own copies of the suggested routines would be doubles.
  const doubles = (r: Routine) => untouched(r) && r.madeAt === madeAt && theirs.week?.madeAt !== madeAt && !used.includes(r.id);
  return settle({ profile: theirs, routines: routines.map((r) => (doubles(r) && !r.deletedAt ? { ...r, deletedAt: now, updatedAt: now } : r)) }, null, now);
}

/**
 * For "1 of 3 done". Every day trained counts, also one that wasn't planned or whose routine has since been put away.
 * `planned` is 0 when the week has no routines in it.
 */
export function progressOf(week: WeekDay[]): { done: number; planned: number } {
  const planned = week.filter((d) => d.routine).length;
  const done = week.filter((d) => d.workout).length;
  const left = week.filter((d) => d.routine && !d.workout && !d.past).length;
  return { done, planned: planned && Math.max(planned, done + left) };
}
