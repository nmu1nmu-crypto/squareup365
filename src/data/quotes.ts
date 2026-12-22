/** Written for the app, so there is nobody to misquote. */
const LINES = [
  'The first set is the hardest one. Start it.',
  'Good reps beat heavy reps.',
  'You don’t need a perfect week. You need the next workout.',
  'Leave a rep or two in the tank and come back tomorrow.',
  'Small plates add up.',
  'Rest is part of the plan.',
  'Slow on the way down.',
  'Write the number down, then beat it.',
  'Twenty minutes still counts.',
  'Turn up first. Motivation usually follows.',
  'Strong is built on ordinary days.',
  'Breathe out on the hard part.',
  'Last week’s best is this week’s warm-up. Give it time.',
  'Missed a day? Pick up where you left off.',
  'Control the weight. Don’t let it control you.',
  'Consistency looks boring from the inside.',
  'Set up well and the rep looks after itself.',
  'Your only competition is your own logbook.',
  'Eat, sleep, lift, repeat. In that order.',
  'A light day done well is a good day.',
  'Ask for one more clean rep, not five messy ones.',
  'Progress hides between workouts.',
  'Put the phone down between sets. After you’ve logged it.',
  'Every heavy lift was once somebody’s first try.',
  'Steady beats sudden.',
  'Train the muscles you can’t see in the mirror too.',
  'Finish the session you planned, not the one you wish you had.',
  'If the form goes, the set is over.',
  'You’ve done harder things than this set.',
  'Square your shoulders and begin.',
  'Do today’s work. The year will take care of itself.',
];

/** One line a day, the same all day. */
export function quoteFor(now = Date.now()): string {
  const d = new Date(now);
  return LINES[Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000) % LINES.length];
}
