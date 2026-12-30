import { BODY_PART_LABEL, BODY_PARTS, EXERCISES, getExercise, type BodyPart, type Exercise } from '@/data/exercises';
import { suits, unloaded, DEFAULT_REST } from './setup';
import { automatic, BIG, estimateMinutes, finished, historyFor, INTERVAL, intervalsFor, restFor, setsByPart, suitsGoal, targetReps } from './training';
import type { Goal, PlanItem, Profile, Workout } from './types';

/** The name people see for the built-in trainer. */
export const TRAINER_NAME = 'GymPal';

export type Energy = 'low' | 'normal' | 'high';
/** `goal` is for today only. Without one, it is the goal in the profile. */
export type TrainerRequest = { parts: BodyPart[]; minutes: number; energy: Energy; goal?: Goal };
export type TrainerSession = { title: string; items: PlanItem[]; restSeconds: number; minutes: number; why: Record<string, string>; note: string };

const DAY = 86_400_000;
/** Exercises to rotate between for each body part. */
const ROTATION = 3;
const UPPER: BodyPart[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps'];
const LOWER: BodyPart[] = ['quads', 'glutes', 'calves'];
export const PRESETS: { label: string; parts: BodyPart[] }[] = [
  { label: 'Full body', parts: ['quads', 'chest', 'back', 'glutes', 'shoulders', 'core'] },
  { label: 'Upper', parts: UPPER },
  { label: 'Lower', parts: [...LOWER, 'core'] },
];

/** Sets per body part over the last two weeks. Helpers count for half, as in the monthly summary. */
export function recentSets(workouts: Workout[], now = Date.now(), days = 14): Record<BodyPart, number> {
  const recent = finished(workouts).filter((w) => w.finishedAt! >= now - days * DAY);
  return setsByPart(recent.flatMap((w) => w.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.filter((s) => s.done).length, reps: e.targetReps }))));
}

/** The three body parts trained least, skipping any you worked in the last two days so they can recover. */
export function overdue(workouts: Workout[], now = Date.now()): BodyPart[] {
  const sets = recentSets(workouts, now);
  const tired = recentSets(workouts, now, 2);
  // Calves come along with legs. On their own they would nearly always look the most neglected.
  const parts = BODY_PARTS.filter((p) => p !== 'calves');
  const rested = parts.filter((p) => tired[p] < 3);
  return [...(rested.length >= 3 ? rested : parts)].sort((a, b) => sets[a] - sets[b]).slice(0, 3);
}

/** How hard a list of exercises works each body part, from 0 to 1. Drives the body map. */
export function partLevels(items: PlanItem[]): Partial<Record<BodyPart, number>> {
  const weight = { main: 1, strong: 0.6, light: 0.3 };
  const load = new Map<BodyPart, number>();
  for (const i of items) {
    const share = new Map<BodyPart, number>();
    for (const m of getExercise(i.exerciseId)?.muscles ?? []) share.set(m.part, Math.max(share.get(m.part) ?? 0, weight[m.effort]));
    for (const [part, w] of share) load.set(part, (load.get(part) ?? 0) + w * i.sets);
  }
  const top = Math.max(1, ...load.values());
  return Object.fromEntries([...load].map(([part, v]) => [part, v / top]));
}

/**
 * Builds one session for today. Plain rules, so it is instant, free and works offline:
 *  - the body parts you've trained least come first
 *  - within a body part, it rotates through the three exercises you've done most recently, so each comes round often enough to progress
 *  - lifts for the big muscle groups are done first, while you're fresh
 *  - only exercises your equipment allows, and only as many sets as the time allows
 *  - reps and rest follow the goal, and HIIT is intervals instead of lifting
 * Weights come later, from the same progression rules as every other workout.
 */
export function buildSession(req: TrainerRequest, profile: Profile, workouts: Workout[], own: Exercise[] = [], now = Date.now()): TrainerSession | null {
  const goal = req.goal ?? profile.goal;
  if (goal === 'hiit') return req.parts.length ? intervalSession(req, profile, workouts) : null;
  const recent = recentSets(workouts, now);
  const parts = [...new Set(req.parts)].sort((a, b) => recent[a] - recent[b]);
  const newcomer = profile.experience === 'new';
  const pools = parts.map((part) => {
    const last = (e: Exercise) => historyFor(e.id, workouts)[0]?.at ?? 0;
    const chosen = suitsGoal(automatic([...EXERCISES, ...own], profile), goal);
    // Something you already do stays in, such as full push-ups when you’re new.
    const pool = [...EXERCISES, ...own].filter((e) => e.bodyPart === part && !e.manual && suits(e, profile) && (chosen.includes(e) || last(e)));
    const usual = pool.filter((e) => last(e) > now - 42 * DAY).sort((a, b) => last(b) - last(a)).slice(0, ROTATION);
    // Until there are enough usual ones, something new comes first.
    const rank = (e: Exercise) => (usual.length === ROTATION && !usual.includes(e) ? 1 : 0);
    pool.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (newcomer ? Number(a.level !== 'Beginner') - Number(b.level !== 'Beginner') || Number(BIG.includes(part) && !!a.small) - Number(BIG.includes(part) && !!b.small) : 0) ||
        last(a) - last(b),
    );
    // A big muscle group starts with a big lift, when there is one. Small moves can follow.
    const lead = BIG.includes(part) ? pool.findIndex((e) => !e.small) : 0;
    if (lead > 0) pool.unshift(...pool.splice(lead, 1));
    return pool;
  });
  if (!pools.some((p) => p.length)) return null;

  const restSeconds = Math.max(45, (restFor(goal, req.minutes) ?? profile.restSeconds ?? DEFAULT_REST) + (req.energy === 'low' ? 15 : 0));
  const aim = { goal, experience: profile.experience };
  const minSets = req.energy === 'low' ? 2 : req.minutes <= 20 ? 2 : 3;
  const maxSets = req.energy === 'low' ? 2 : req.energy === 'high' && !newcomer ? 5 : 4;
  const budget = req.minutes * 60;
  const cost = (sets: number) => sets * (40 + restSeconds) + 60;
  const items: PlanItem[] = [];
  const why: Record<string, string> = {};
  let used = 0;
  // One exercise per body part, then a second round if there is still time.
  for (let round = 0; round < 3; round++) {
    pools.forEach((pool, i) => {
      const ex = pool[round];
      if (!ex || (items.length && used + cost(minSets) > budget)) return;
      items.push({ exerciseId: ex.id, sets: minSets, reps: unloaded(ex, profile) ? Math.max(10, targetReps(ex, aim)) : targetReps(ex, aim) });
      used += cost(minSets);
    });
  }
  // Whatever comes first gains the most strength, so big lifts lead and small ones follow.
  const small = (i: PlanItem) => {
    const ex = getExercise(i.exerciseId)!;
    return Number(!!ex.small || !(BIG.includes(ex.bodyPart) || ex.bodyPart === 'shoulders'));
  };
  items.sort((a, b) => small(a) - small(b));
  items.forEach((item, i) => {
    const ex = getExercise(item.exerciseId)!;
    why[ex.id] = reason(ex, ex.bodyPart, i === 0 && parts.length > 1 && ex.bodyPart === parts[0], recent[ex.bodyPart], workouts, now);
  });
  // Spend what is left on extra sets, hardest-hit body parts last.
  for (let added = true; added; ) {
    added = false;
    for (const item of items) {
      if (item.sets < maxSets && used + 40 + restSeconds <= budget) {
        item.sets++;
        used += 40 + restSeconds;
        added = true;
      }
    }
  }
  return { title: titleFor(parts), items, restSeconds, minutes: estimateMinutes(items, restSeconds), why, note: NOTES[req.energy] };
}

/** Longest interval session, in minutes. Going hard for longer than this mostly means going less hard. */
const LONGEST = 30;

/** Rounds of hard cardio with easy minutes between. Ones that work the chosen muscles come first, then what you did longest ago. */
function intervalSession(req: TrainerRequest, profile: Profile, workouts: Workout[]): TrainerSession {
  const rounds = req.energy === 'low' ? 3 : 4;
  const minutes = Math.min(LONGEST, req.minutes);
  const last = (e: Exercise) => historyFor(e.id, workouts)[0]?.at ?? 0;
  const items: PlanItem[] = [];
  const pool = intervalsFor(profile).sort((a, b) => Number(req.parts.includes(b.bodyPart)) - Number(req.parts.includes(a.bodyPart)) || last(a) - last(b));
  while (pool.length && items.length < 4) {
    // Moves on to another body part when it can, so one muscle doesn't tire first.
    const used = items.map((i) => getExercise(i.exerciseId)!.bodyPart);
    const [ex] = pool.splice(Math.max(0, pool.findIndex((e) => !used.includes(e.bodyPart))), 1);
    const more = [...items, { exerciseId: ex.id, sets: rounds, reps: INTERVAL.work }];
    if (items.length && more.length * (rounds * (40 + INTERVAL.rest) + 60) > minutes * 60) break;
    items.push(more[more.length - 1]);
  }
  const why = Object.fromEntries(items.map((i) => [i.exerciseId, `Raises your heart rate and works your ${BODY_PART_LABEL[getExercise(i.exerciseId)!.bodyPart].toLowerCase()}.`]));
  const effort = { low: 'Fewer rounds today. Keep them brisk, not flat out.', normal: 'Go hard for each round, then move slowly until the next one.', high: 'Go as hard as you can keep up for every round, then move slowly until the next one.' }[req.energy];
  return { title: 'HIIT intervals', items, restSeconds: INTERVAL.rest, minutes: estimateMinutes(items, INTERVAL.rest), why, note: req.minutes > LONGEST ? `${effort} About ${LONGEST} minutes is plenty for this.` : effort };
}

const NOTES: Record<Energy, string> = {
  low: 'Fewer sets and a little more rest. Stop each set with 3 good reps left.',
  normal: 'Stop each set with about 2 good reps left.',
  high: 'Extra sets where the time allows. Keep 1 good rep in reserve.',
};

function reason(ex: Exercise, part: BodyPart, first: boolean, sets: number, workouts: Workout[], now: number): string {
  const label = BODY_PART_LABEL[part];
  const at = historyFor(ex.id, workouts)[0]?.at;
  const days = at ? Math.floor((now - at) / DAY) : null;
  if (first && workouts.length) return sets ? `First up: ${label} got the least work of these in the last two weeks.` : `First up: no ${label.toLowerCase()} work in the last two weeks.`;
  if (days === null) return `Works your ${label.toLowerCase()}, and it’s new to you.`;
  return days >= 7 ? `You last did this ${days} days ago.` : `Works your ${label.toLowerCase()} with what you have here.`;
}

function titleFor(parts: BodyPart[]): string {
  const has = (list: BodyPart[]) => list.some((p) => parts.includes(p));
  if (parts.length <= 2) return parts.map((p) => BODY_PART_LABEL[p]).join(' and ').replace('Glutes & hamstrings and ', 'Glutes and ').replace(' and Glutes & hamstrings', ' and glutes');
  if (has(UPPER) && has(LOWER)) return ['chest', 'back'].every((p) => parts.includes(p as BodyPart)) ? 'Full body' : 'Mixed session';
  return has(UPPER) ? 'Upper body' : 'Lower body';
}

// ---------------------------------------------------------------- "just say it"

const WORDS: [RegExp, BodyPart[]][] = [
  [/\b(full|whole|total)[ -]?body\b/, PRESETS[0].parts],
  [/\bupper([ -]?body)?\b/, UPPER],
  [/\blower([ -]?body)?\b/, [...LOWER, 'core']],
  [/\bpush\b(?![ -]?ups?\b)/, ['chest', 'shoulders', 'triceps']],
  [/\bpull\b(?![ -]?downs?\b)/, ['back', 'biceps']],
  [/\blegs?\b/, LOWER],
  [/\barms?\b/, ['biceps', 'triceps']],
  [/\b(chest|pecs?)\b/, ['chest']],
  [/\b(back|lats?)\b/, ['back']],
  [/\b(shoulders?|delts?)\b/, ['shoulders']],
  [/\bbiceps?\b/, ['biceps']],
  [/\btriceps?\b/, ['triceps']],
  [/\b(quads?|thighs?)\b/, ['quads']],
  [/\b(glutes?|bum|butt|hamstrings?|hammies)\b/, ['glutes']],
  [/\b(calf|calves)\b/, ['calves']],
  [/\b(core|abs?|abdominals?|stomach)\b/, ['core']],
];
const GOAL_WORDS: [RegExp, Goal][] = [
  [/\b(hiit|intervals?|cardio)\b/, 'hiit'],
  [/\b(endurance|stamina)\b/, 'endurance'],
  [/\b(strength|stronger|heavy|heavier)\b/, 'strength'],
  [/\b(muscles?|hypertrophy|bigger)\b/, 'muscle'],
];
const NUMBERS: Record<string, number> = { ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, 'forty-five': 45, sixty: 60 };

/** Picks the answers out of a typed or dictated sentence. Anything it can't find is left out. */
export function readRequest(sentence: string): Partial<TrainerRequest> & { place?: Profile['place'] } {
  // "Come back", "back home" and the like aren't about the back muscles.
  const s = ` ${sentence.toLowerCase().replace(/\b(just|got|get|am|i'm|i’m|be|come|came) back\b|(?<!and |, |& )\bback (home|from)\b/g, ' $2 ')} `;
  const out: ReturnType<typeof readRequest> = {};
  // "no legs" or "not chest" takes that away again.
  const said = (re: RegExp) => re.test(s);
  const refused = (re: RegExp) => new RegExp(`\\b(no|not|skip|without|except|avoid)\\s+(my\\s+|any\\s+)?(${re.source.replace(/\\b/g, '')})\\b`).test(s);
  const wanted = WORDS.filter(([re]) => said(re) && !refused(re)).flatMap(([, p]) => p);
  const skipped = WORDS.filter(([re]) => refused(re)).flatMap(([, p]) => p);
  const from = wanted.length ? wanted : skipped.length ? PRESETS[0].parts : [];
  const parts = BODY_PARTS.filter((p) => from.includes(p) && !skipped.includes(p));
  if (parts.length) out.parts = parts;

  const goal = GOAL_WORDS.find(([re]) => said(re) && !refused(re));
  if (goal) out.goal = goal[1];

  const digits = /(\d{1,3})\s*-?\s*(m|mins?|minutes?)\b/.exec(s);
  const word = Object.keys(NUMBERS).filter((w) => new RegExp(`\\b${w}\\s+min`).test(s)).sort((a, b) => b.length - a.length)[0];
  if (digits) out.minutes = Number(digits[1]);
  else if (word) out.minutes = NUMBERS[word];
  else if (/half (an )?hour/.test(s)) out.minutes = 30;
  else if (/\b(an|1|one) hour\b/.test(s)) out.minutes = 60;
  else if (/\b(quick|short)\b/.test(s)) out.minutes = 15;
  if (out.minutes) out.minutes = Math.min(90, Math.max(10, out.minutes));

  if (/\b(tired|knackered|exhausted|sore|low energy|slept badly|easy|light)\b/.test(s) && !/\bnot (tired|sore)\b/.test(s)) out.energy = 'low';
  else if (/\b(fresh|great|energi[sz]ed|full of energy|strong|hard)\b/.test(s)) out.energy = 'high';
  if (/\bgym\b/.test(s)) out.place = 'gym';
  else if (/\b(hotel|travel(l?ing)?|away)\b/.test(s)) out.place = 'travel';
  else if (/\b(home|house|garage)\b/.test(s)) out.place = 'home';
  return out;
}

/**
 * The body parts a routine is about, to start from when adding to it. Its name decides if the exercises agree, so
 * "Back and chest" means both even while it only has a bench press. Otherwise it's the parts with at least half as many
 * sets as the biggest one, which leaves out a few curls at the end of a back day. Empty when it covers the whole body.
 */
export function focusOf(title: string, items: PlanItem[]): BodyPart[] {
  const sets = new Map<BodyPart, number>();
  for (const i of items) {
    const ex = getExercise(i.exerciseId);
    if (ex && !ex.stretch && ex.timed !== 'cardio') sets.set(ex.bodyPart, (sets.get(ex.bodyPart) ?? 0) + i.sets);
  }
  // Only stretches or cardio, so no muscle to go by.
  if (items.length && !sets.size) return [];
  const sum = (parts: readonly BodyPart[]) => parts.reduce((n, p) => n + (sets.get(p) ?? 0), 0);
  const named = readRequest(title).parts ?? [];
  const top = Math.max(0, ...sets.values());
  const parts = named.length && sum(named) * 2 >= sum(BODY_PARTS) ? named : BODY_PARTS.filter((p) => sets.has(p) && sets.get(p)! * 2 >= top);
  return parts.length > UPPER.length ? [] : parts;
}
