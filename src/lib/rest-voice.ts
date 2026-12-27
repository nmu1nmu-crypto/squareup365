import { createVideoPlayer, type VideoPlayer } from 'expo-video';
import type { RestLine } from './rest-lines';

// expo-video plays these too, so nothing asks for the microphone, as expo-audio would, and the clips and the voice share one audio session.
const SOURCES: Record<RestLine, number> = { ten: require('../../assets/voice/rest_ten.wav'), next: require('../../assets/voice/rest_next.wav') };
const players: Partial<Record<RestLine, VideoPlayer>> = {};

const playerFor = (line: RestLine) =>
  (players[line] ??= Object.assign(createVideoPlayer(SOURCES[line]), { audioMixingMode: 'duckOthers' as const }));

/** Loads both lines, so they start on time. */
export function readyVoice() {
  playerFor('ten');
  playerFor('next');
}

/** Says a line. Music gets quieter for it, and it's heard with the phone on silent. */
export function say(line: RestLine) {
  hush();
  const player = playerFor(line);
  player.currentTime = 0;
  player.play();
}

export function hush() {
  for (const player of Object.values(players)) if (player.playing) player.pause();
}
