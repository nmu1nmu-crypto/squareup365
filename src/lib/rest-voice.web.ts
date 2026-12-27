import type { RestLine } from './rest-lines';

type Source = string | { uri: string };
const SOURCES: Record<RestLine, Source> = { ten: require('../../assets/voice/rest_ten.wav'), next: require('../../assets/voice/rest_next.wav') };
const players: Partial<Record<RestLine, HTMLAudioElement>> = {};

const playerFor = (line: RestLine) => {
  const source = SOURCES[line];
  return (players[line] ??= new Audio(typeof source === 'string' ? source : source.uri));
};

export function readyVoice() {
  playerFor('ten').preload = 'auto';
  playerFor('next').preload = 'auto';
}

export function say(line: RestLine) {
  hush();
  const player = playerFor(line);
  player.currentTime = 0;
  // Browsers refuse sound until the page has been tapped.
  void player.play().catch(() => undefined);
}

export function hush() {
  for (const player of Object.values(players)) player.pause();
}
