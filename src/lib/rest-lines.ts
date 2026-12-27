import type { Profile, Workout } from './types';

export type RestLine = 'ten' | 'next';

/** The voices that can count down the rest. The first is the default. The recordings are in assets/voice. */
export const VOICES = [
  { id: 'amelia', name: 'Amelia', about: 'British woman, enthusiastic' },
  { id: 'samara', name: 'Samara', about: 'British woman, relaxed' },
  { id: 'hope', name: 'Hope', about: 'American woman, upbeat' },
  { id: 'jessica', name: 'Jessica', about: 'American woman, warm' },
  { id: 'jamie', name: 'Jamie', about: 'British man, upbeat' },
  { id: 'archer', name: 'Archer', about: 'British man, calm' },
  { id: 'cap', name: 'Coach Cap', about: 'American man, confident' },
  { id: 'akeem', name: 'Coach Akeem', about: 'American man, fitness coach' },
] as const;
export type RestVoice = (typeof VOICES)[number]['id'];

/** The voice to use, or null when it's turned off. A voice this version doesn't have becomes the default. */
export const voiceOf = (profile: Pick<Profile, 'restVoice' | 'muteRest'> | null) =>
  profile?.muteRest ? null : (VOICES.find((v) => v.id === profile?.restVoice) ?? VOICES[0]);

/** What is said while resting, and how long before the end. */
const LINES: { line: RestLine; before: number; title: string; body: string }[] = [
  { line: 'ten', before: 10_000, title: '10 seconds left', body: 'Get ready for your next set.' },
  { line: 'next', before: 1000, title: 'Rest over', body: 'Time for your next set.' },
];

/** The recording's file name, which notifications use as their sound. */
export const soundOf = (voice: RestVoice, line: RestLine) => `rest_${voice}_${line}.wav`;

/** The lines still to say, and when. A rest that starts too short for one leaves it out. */
export const linesFor = (endsAt: number, now: number) => LINES.map((l) => ({ ...l, at: endsAt - l.before })).filter((l) => l.at >= now);

/** Nothing comes next once every set is ticked, so there is nothing to say. */
export const setsLeft = (active: Workout | null) => !!active?.exercises.some((e) => e.sets.some((s) => !s.done));
