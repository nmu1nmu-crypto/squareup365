import { requireOptionalNativeModule, type NativeModule } from 'expo';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { readRecovery } from './health';
import { logWorkout } from './health-sync';
import { readiness } from './readiness';
import { pretending, useStore } from './store';
import { easierLine, readFromWatch, readLive, watchPlan, type WatchLive } from './watch-plan';

/** Our own small module, in modules/watch-link. Only on iPhone. */
type Link = {
  state(): Promise<{ paired: boolean; installed: boolean }>;
  live(): Promise<string | null>;
  /** Asks the watch to send every set as it's done. It does so for 20 minutes. */
  follow(): Promise<void>;
  /** Finished workouts that arrived, also while the app was closed. They stay there until `clear`. */
  inbox(): Promise<{ file: string; json: string }[]>;
  clear(files: string[]): Promise<void>;
  send(plan: string): Promise<boolean>;
};
const native = requireOptionalNativeModule<InstanceType<typeof NativeModule<{ onChange(): void; onReach(): void }>> & Link>('WatchLink');

type Watch = { paired: boolean; installed: boolean; live: WatchLive | null; /** The watch's workout that was put aside to use the phone. */ aside: string | null };
export const useWatch = create<Watch>(() => ({ paired: false, installed: false, live: null, aside: null }));

/** What the watch is doing now, unless someone chose the phone instead. */
export function useOnWatch(): WatchLive | null {
  const taken = useStore((s) => s.taken);
  return useWatch((s) => (s.live && s.live.id !== s.aside && s.live.id !== taken ? s.live : null));
}

/** Carries the watch's workout on here. The watch hears of it with the next plan, at once if it's near, and lets go. */
export function phoneInstead(live: WatchLive): void {
  if (live.workout) useStore.getState().takeOver(live);
  // An older watch app can't hand it over, so it stays there and only the card goes.
  else useWatch.setState({ aside: live.id });
}

let last = '';

async function send(): Promise<void> {
  const s = useStore.getState();
  if (!native || !s.hydrated || pretending() || !useWatch.getState().installed) return;
  const { profile, routines, workouts, received, taken, health } = s;
  // Nobody is set up here, such as after erasing everything, so the watch forgets the routines too.
  if (!profile) return void (await post(JSON.stringify({ v: 0, received })));
  const ready = health ? await readRecovery().then((r) => readiness(r), () => null) : null;
  await post(JSON.stringify(watchPlan({ profile, routines, workouts }, ready?.easy ? easierLine(ready.facts) : null, received, Date.now(), taken)));
}

async function post(json: string): Promise<void> {
  if (json === last) return;
  if (await native!.send(json)) last = json;
}

/** Brings in what the watch finished. Each one lands in History once, however often it arrives. */
export async function collect(link: Pick<Link, 'inbox' | 'clear'>): Promise<void> {
  // Practice puts the real data aside, so these wait until it's over.
  if (pretending() || !useStore.getState().profile) return;
  const files: string[] = [];
  for (const { file, json } of await link.inbox()) {
    const got = readFromWatch(json);
    // It carries on here, and the watch ended it before it heard. It waits until the one here is saved or thrown away.
    if (got && got.workout.id === useStore.getState().active?.id) continue;
    files.push(file);
    if (!got) continue;
    const isNew = useStore.getState().importWorkout(got.workout);
    if (isNew && !got.inHealth) logWorkout(got.workout);
  }
  if (files.length) await link.clear(files);
}

let busy: Promise<void> = Promise.resolve();
const refresh = () => {
  busy = busy
    .then(async () => {
      if (!native || !useStore.getState().hydrated) return;
      const state = await native.state();
      if (!state.installed) last = '';
      useWatch.setState({ ...state, live: state.installed ? readLive(await native.live()) : null });
      if (!state.paired) return;
      await collect(native);
      await send();
    })
    .catch(() => undefined);
  return busy;
};

const WAIT = 1500;
/** Shorter than the 20 minutes the watch goes on for. */
const ASK_AGAIN = 10 * 60_000;
/** Only while the app is in view, because each message from the watch wakes it. */
const follow = () => {
  if (AppState.currentState === 'active') native?.follow().catch(() => undefined);
};
/** Keeps the watch in step with the routines here, and brings back what it finished. */
export function useWatchLink(): void {
  useEffect(() => {
    if (!native) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), WAIT);
    };
    const opened = () => void refresh().then(follow);
    opened();
    const again = setInterval(follow, ASK_AGAIN);
    const subs = [native.addListener('onChange', () => void refresh()), native.addListener('onReach', follow), AppState.addEventListener('change', (s) => s === 'active' && opened())];
    const stop = useStore.subscribe((s, p) => {
      // Sets ticked in a live workout change nothing for the watch.
      if (s.profile !== p.profile || s.routines !== p.routines || s.workouts !== p.workouts || s.customExercises !== p.customExercises || s.hydrated !== p.hydrated || s.taken !== p.taken) soon();
    });
    return () => {
      clearTimeout(timer);
      clearInterval(again);
      stop();
      subs.forEach((x) => x.remove());
    };
  }, []);
}
