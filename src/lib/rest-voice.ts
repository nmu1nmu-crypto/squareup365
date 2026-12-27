import { createVideoPlayer, type VideoPlayer } from 'expo-video';
import type { RestLine, RestVoice } from './rest-lines';
import { SOURCES } from './rest-sources';

// expo-video plays these too, so nothing asks for the microphone, as expo-audio would, and the clips and the voice share one audio session.
let loaded: { voice: RestVoice; players: Record<RestLine, VideoPlayer> } | null = null;

const load = (voice: RestVoice, line: RestLine) =>
  Object.assign(createVideoPlayer(SOURCES[voice][line] as number), { audioMixingMode: 'duckOthers' as const });

/** Loads both of a voice's lines, so they start on time. Only one voice is kept. */
export function readyVoice(voice: RestVoice) {
  if (loaded?.voice === voice) return loaded.players;
  hush();
  for (const player of Object.values(loaded?.players ?? {})) player.release();
  loaded = { voice, players: { ten: load(voice, 'ten'), next: load(voice, 'next') } };
  return loaded.players;
}

/** Says a line. Music gets quieter for it, and it's heard with the phone on silent. */
export function say(voice: RestVoice, line: RestLine) {
  hush();
  const player = readyVoice(voice)[line];
  player.currentTime = 0;
  player.play();
}

export function hush() {
  for (const player of Object.values(loaded?.players ?? {})) if (player.playing) player.pause();
}
