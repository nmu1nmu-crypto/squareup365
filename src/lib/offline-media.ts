import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { EXERCISES } from '@/data/exercises';
import { mediaFor, type RemoteFile } from '@/data/media';
import { keepOnly, save, savedUri } from './files';
import { useStore } from './store';
import type { ThemeName } from './theme';
import type { Body, Profile, Routine, Week, Workout } from './types';
import { listed } from './training';

const underway = new Map<string, Promise<string>>();
/** Screens showing a file that failed. Any download that works means there is signal again, so they all try once more. */
const waiting = new Set<() => void>();

/** Downloads a file unless this device already has it. Two screens asking for the same one share a download. */
export function getFile(file: RemoteFile): Promise<string> {
  const saved = savedUri(file);
  if (saved) return Promise.resolve(saved);
  const now = underway.get(file.name);
  if (now) return now;
  const job = save(file)
    .finally(() => underway.delete(file.name))
    .then((uri) => {
      for (const retry of [...waiting]) retry();
      return uri;
    });
  underway.set(file.name, job);
  return job;
}

/** A file for a screen to show. It downloads if needed. After a failure it tries again when signal returns or the app is reopened. */
export function useFile(file: RemoteFile | null): { uri: string | null; failed: boolean; retry: () => void } {
  const { name, url } = file ?? {};
  const saved = useMemo(() => (name && url ? savedUri({ name, url }) : null), [name, url]);
  const [result, setResult] = useState<{ name: string; uri: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const mine = result?.name === name ? result : null;
  const failed = !!mine && mine.uri === null;

  useEffect(() => {
    if (!name || !url || saved) return;
    let live = true;
    getFile({ name, url }).then(
      (uri) => live && setResult({ name, uri }),
      () => live && setResult({ name, uri: null }),
    );
    return () => {
      live = false;
    };
  }, [name, url, saved, attempt]);

  const retry = () => {
    setResult(null);
    setAttempt((n) => n + 1);
  };
  useEffect(() => {
    if (!failed) return;
    waiting.add(retry);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && retry());
    return () => {
      waiting.delete(retry);
      sub.remove();
    };
  }, [failed]);

  return { uri: saved ?? mine?.uri ?? null, failed, retry };
}

type Training = { active: Workout | null; profile: Profile | null; routines: Routine[] };

/** The exercises someone is likely to do next, soonest first: this workout, their week, then their other routines. */
export function upcoming({ active, profile, routines }: Training): string[] {
  const { days = [], once = {} }: Partial<Week> = profile?.week ?? {};
  const kept = routines.filter(listed);
  const planned = kept.filter((r) => days.includes(r.id));
  const changed = Object.values(once).flatMap((c) => c.items ?? []);
  const items = [...(active?.exercises ?? []), ...changed, ...planned.flatMap((r) => r.items), ...kept.flatMap((r) => r.items)];
  return [...new Set(items.map((i) => i.exerciseId))];
}

const filesFor = (ids: string[], body: Body, theme: ThemeName) =>
  ids.flatMap((id) => {
    const { clip, map } = mediaFor(id, body, theme);
    return [clip, map].filter((f) => f !== null);
  });

const AT_ONCE = 3;

/** Downloads what is missing. A few failures usually mean no signal, so it stops there. */
export async function saveAll(files: RemoteFile[], stopped: () => boolean = () => false): Promise<void> {
  const queue = files.values();
  let failures = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (const file of queue) {
        if (failures >= AT_ONCE || stopped()) return;
        await getFile(file).catch(() => failures++);
      }
    }),
  );
}

/** Long enough to try out a few colours without downloading each one. */
const SETTLE_MS = 3000;

/**
 * Saves the clips and muscle maps for upcoming exercises before they are needed, because many gyms have no signal. It
 * runs when the app opens or is reopened, and when the week, a routine, the body or the theme changes.
 */
export function useSaveAhead() {
  const body = useStore((s) => s.profile?.body);
  const theme = useStore((s) => s.profile?.theme);
  const ids = useStore((s) => (s.hydrated ? upcoming(s).join() : ''));

  useEffect(() => {
    if (!body || !theme || !ids) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void saveAll(filesFor(ids.split(','), body, theme), () => stopped), SETTLE_MS);
    };
    run();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && run());
    return () => {
      stopped = true;
      clearTimeout(timer);
      sub.remove();
    };
  }, [body, theme, ids]);

  // Clears out the colours and old versions this person no longer uses, once each time the app opens.
  const hydrated = useStore((s) => s.hydrated);
  useEffect(() => {
    const profile = useStore.getState().profile;
    if (!hydrated || !profile) return;
    try {
      keepOnly(new Set(filesFor(EXERCISES.map((e) => e.id), profile.body, profile.theme).map((f) => f.name)));
    } catch {
      // Only tidying up, so it can wait until the next time.
    }
  }, [hydrated]);
}
