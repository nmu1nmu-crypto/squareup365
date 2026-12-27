import type { Workout } from './types';

export type RestLine = 'ten' | 'next';

/** What is said while resting, and how long before the end. The recordings are in assets/voice. */
export const REST_LINES: { line: RestLine; before: number; title: string; body: string; sound: string }[] = [
  { line: 'ten', before: 10_000, title: '10 seconds left', body: 'Get ready for your next set.', sound: 'rest_ten.wav' },
  { line: 'next', before: 1000, title: 'Rest over', body: 'Time for your next set.', sound: 'rest_next.wav' },
];

/** The lines still to say, and when. A rest that starts too short for one leaves it out. */
export const linesFor = (endsAt: number, now: number) => REST_LINES.map((l) => ({ ...l, at: endsAt - l.before })).filter((l) => l.at >= now);

/** Nothing comes next once every set is ticked, so there is nothing to say. */
export const setsLeft = (active: Workout | null) => !!active?.exercises.some((e) => e.sets.some((s) => !s.done));
