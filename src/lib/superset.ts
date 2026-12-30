/**
 * Supersets: neighbours in a list that share a `group` are done back to back, with one rest after the whole round.
 * A group left with one exercise, or whose exercises are no longer side by side, is no superset, so removing or
 * moving things never needs tidying up.
 */
type Grouped = { group?: number };

/** Where the exercises done together with this one are, itself included. Just this one when it isn't in a superset. */
export function runAt(list: readonly Grouped[], index: number): number[] {
  const group = list[index]?.group;
  if (!group) return [index];
  let from = index;
  let to = index;
  while (list[from - 1]?.group === group) from--;
  while (list[to + 1]?.group === group) to++;
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** The list in order, as supersets and single exercises. */
export function runsOf(list: readonly Grouped[]): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < list.length; i = out[out.length - 1].slice(-1)[0] + 1) out.push(runAt(list, i));
  return out;
}

const spare = (list: readonly Grouped[]) => Math.max(0, ...list.map((x) => x.group ?? 0)) + 1;
const without = <X extends Grouped>({ group: _, ...x }: X) => x as X;

/** Joins an exercise, and any it is already with, to the one below it. */
export function joinNext<X extends Grouped>(list: X[], index: number): X[] {
  const both = [...runAt(list, index), ...runAt(list, index + 1)];
  const group = spare(list);
  return list.map((x, i) => (both.includes(i) ? { ...x, group } : x));
}

/** Takes one exercise out of its superset. Those above and below it each stay together. */
export function leaveRun<X extends Grouped>(list: X[], index: number): X[] {
  const run = runAt(list, index);
  const group = spare(list);
  const next = list.map((x, i) => (i === index ? without(x) : i > index && run.includes(i) ? { ...x, group } : x));
  // Whoever is left alone is no longer marked either, so a list that is back to how it was also looks the same.
  return next.map((x, i) => (run.includes(i) && x.group && runAt(next, i).length < 2 ? without(x) : x));
}

/** What an exercise can be joined with: the one below it, or the one above when it's last. Null when it is already with that one. */
export function partnerOf(list: readonly Grouped[], index: number): number | null {
  const other = index < list.length - 1 ? index + 1 : index - 1;
  return index < 0 || other < 0 || runAt(list, index).includes(other) ? null : other;
}

/** Puts an exercise somewhere else. Dropped inside a superset it joins it, and dragged out of its own it leaves it. */
export function moveItem<X extends Grouped>(list: X[], from: number, to: number): X[] {
  const rest = list.filter((_, i) => i !== from);
  const [above, below] = [rest[to - 1]?.group, rest[to]?.group];
  const { group } = list[from];
  const next = above && above === below ? above : group && (group === above || group === below) ? group : undefined;
  const item = next ? { ...list[from], group: next } : without(list[from]);
  return [...rest.slice(0, to), item, ...rest.slice(to)];
}

type Doing = Grouped & { sets: { done: boolean }[] };
const done = (e: Doing) => e.sets.filter((s) => s.done).length;
const open = (e: Doing) => e.sets.some((s) => !s.done);

/** Whose set comes next in the superset this exercise is in: the first one that is furthest behind. Null when all are finished. */
export function nextInRun(list: readonly Doing[], index: number): number | null {
  const left = index < 0 ? [] : runAt(list, index).filter((i) => open(list[i]));
  return left.length ? left.reduce((a, b) => (done(list[b]) < done(list[a]) ? b : a)) : null;
}

/** True when a set just finished ends its round, so it's time to rest. */
export function endsRound(list: readonly Doing[], index: number): boolean {
  const next = nextInRun(list, index);
  return next === null || done(list[next]) >= done(list[index]);
}

/** Whether the exercise opens a superset. Its label sits above it there, so a list leaves out the divider. */
export function opensRun(list: readonly { group?: number }[], index: number): boolean {
  const run = runAt(list, index);
  return run.length > 1 && run[0] === index;
}
