import { useEffect } from 'react';
import { AppState } from 'react-native';
import { linesFor, setsLeft, voiceOf } from './rest-lines';
import { hush, readyVoice, say } from './rest-voice';
import { useStore } from './store';

/** Counts the rest down out loud while the app is open. With the phone locked, rest-alert.ts does it with notifications. */
export function speakRests(): () => void {
  let timers: ReturnType<typeof setTimeout>[] = [];
  const clear = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  const stop = useStore.subscribe((s, prev) => {
    if (s.restEndsAt === prev.restEndsAt && voiceOf(s.profile) === voiceOf(prev.profile)) return;
    clear();
    const now = Date.now();
    // Skipping the rest, or adding time to it, cuts off what was being said. A rest that ran out may still be saying its last word.
    if (!prev.restEndsAt || prev.restEndsAt > now) hush();
    const voice = voiceOf(s.profile);
    if (!s.restEndsAt || s.restEndsAt <= now || !voice) return;
    readyVoice(voice.id);
    timers = linesFor(s.restEndsAt, now).map(({ line, at }) =>
      setTimeout(() => {
        // Held up while the phone was locked: the notification has already said it.
        if (AppState.currentState !== 'background' && Date.now() - at < 1500 && setsLeft(useStore.getState().active)) say(voice.id, line);
      }, at - now),
    );
  });
  return () => {
    stop();
    clear();
    hush();
  };
}

export const useRestSpeaker = () => useEffect(speakRests, []);
