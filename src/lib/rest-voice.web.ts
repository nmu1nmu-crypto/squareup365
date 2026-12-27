import type { RestLine, RestVoice } from './rest-lines';
import { SOURCES } from './rest-sources';

let loaded: { voice: RestVoice; players: Record<RestLine, HTMLAudioElement> } | null = null;

const load = (voice: RestVoice, line: RestLine) => {
  const source = SOURCES[voice][line] as string | { uri: string };
  return Object.assign(new Audio(typeof source === 'string' ? source : source.uri), { preload: 'auto' });
};

export function readyVoice(voice: RestVoice) {
  if (loaded?.voice === voice) return loaded.players;
  hush();
  loaded = { voice, players: { ten: load(voice, 'ten'), next: load(voice, 'next') } };
  return loaded.players;
}

export function say(voice: RestVoice, line: RestLine) {
  hush();
  const player = readyVoice(voice)[line];
  player.currentTime = 0;
  // Browsers refuse sound until the page has been tapped.
  void player.play().catch(() => undefined);
}

export function hush() {
  for (const player of Object.values(loaded?.players ?? {})) player.pause();
}
