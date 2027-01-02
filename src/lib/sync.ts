import { useEffect } from 'react';
import { AppState } from 'react-native';
import { ownData, practising, pretending, useStore } from './store';
import { supabase } from './supabase';
import { mergeWeekly } from './week';
import type { CustomExercise, Measure, Profile, Routine, Workout } from './types';

type Kind = 'routine' | 'exercise' | 'measure';
type RecordRow = { kind: Kind; data: { id: string; updatedAt: number }; synced_at: string };

const PAGE = 200;
let running: Promise<void> | null = null;

export class WrongAccountError extends Error {
  constructor() {
    super('This device holds another account’s workouts. Sign in to that account, or erase the data on this device first.');
  }
}

/** Whether the data on this device belongs to this account, or to nobody yet. */
export function ownedBy(s: { ownerId: string | null; accountId: string | null }, userId: string): boolean {
  const owner = s.ownerId ?? s.accountId;
  return owner === null || owner === userId;
}

/** Newer edit wins, per workout. Like `merge`, it returns the same list when nothing is new. */
export function mergeWorkouts(local: Workout[], remote: Workout[]): Workout[] {
  const all = merge(local, remote);
  return all === local ? local : all.sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
}

/** Newer edit wins, per item. Returns the same list when nothing is new, because a new one looks like an edit and would start another sync. */
export function merge<X extends { id: string; updatedAt: number }>(local: X[], remote: X[]): X[] {
  const all = new Map(local.map((x) => [x.id, x]));
  let changed = false;
  for (const x of remote) {
    const mine = all.get(x.id);
    if (mine && x.updatedAt <= mine.updatedAt) continue;
    all.set(x.id, x);
    changed = true;
  }
  return changed ? [...all.values()] : local;
}

/** Everything the user made that is backed up. Measurements from Apple Health stay on the device. */
export function recordsOf(s: { routines: Routine[]; customExercises: CustomExercise[]; measures: Measure[] }): { kind: Kind; data: RecordRow['data'] }[] {
  return [
    ...s.routines.map((data) => ({ kind: 'routine' as const, data })),
    ...s.customExercises.map((data) => ({ kind: 'exercise' as const, data })),
    ...s.measures.filter((m) => !m.fromHealth).map((data) => ({ kind: 'measure' as const, data })),
  ];
}

/** Reads every row after the cursor, a page at a time. */
async function pull<R extends { synced_at: string }>(table: string, columns: string, userId: string, cursor: string | null): Promise<{ rows: R[]; cursor: string | null }> {
  const rows: R[] = [];
  for (;;) {
    let q = supabase!.from(table).select(columns).eq('user_id', userId).order('synced_at').limit(PAGE);
    if (cursor) q = q.gt('synced_at', cursor);
    const { data, error } = await q.returns<R[]>();
    if (error) throw error;
    rows.push(...data);
    if (data.length) cursor = data[data.length - 1].synced_at;
    if (data.length < PAGE) return { rows, cursor };
  }
}

async function push(table: string, rows: object[]): Promise<void> {
  for (let i = 0; i < rows.length; i += PAGE) {
    const { error } = await supabase!.from(table).upsert(rows.slice(i, i + PAGE));
    if (error) throw error;
  }
}

export function sync(): Promise<void> {
  running ??= run().finally(() => (running = null));
  return running;
}

/** Whether this account has a backup, as far as someone trying the first-time screens is concerned. Nobody else's counts. */
export function backupInReplay(accountId: string | null): boolean {
  const own = ownData();
  return !!own?.profile && !!own.backup && accountId !== null && accountId === (own.ownerId ?? own.accountId);
}

/** Stands in for bringing a backup back while trying the first-time screens: a copy of what is on this device, with no server involved. */
function bringBackCopy(): void {
  const own = ownData();
  const s = useStore.getState();
  if (!own || practising() || !s.signedIn || !s.backup || s.ownerId || !backupInReplay(s.accountId)) return;
  const routines = merge(s.routines, own.routines);
  useStore.setState({
    ownerId: s.accountId,
    customExercises: merge(s.customExercises, own.customExercises),
    measures: merge(s.measures, own.measures.filter((m) => !m.fromHealth)),
    workouts: mergeWorkouts(s.workouts, own.workouts),
    ...mergeWeekly(s.profile && { profile: s.profile, routines }, own.profile!, routines, true),
  });
}

async function run(): Promise<void> {
  if (ownData()) return bringBackCopy();
  // Practice is never backed up. The end of the tour puts the real data back, which syncs again.
  if (!supabase || pretending() || !useStore.getState().signedIn) return;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return;

  const state = useStore.getState();
  if (!ownedBy(state, user.id)) throw new WrongAccountError();

  const entitlement = await supabase.from('entitlements').select('active_until').eq('user_id', user.id).maybeSingle();
  if (entitlement.error) throw entitlement.error;
  const until = entitlement.data?.active_until;
  useStore.setState({ entitlement: until && new Date(until).getTime() > Date.now() ? 'premium' : 'free' });
  // Without a yes, nothing the user logged goes to the server.
  if (!useStore.getState().backup) return;

  const startedAt = Date.now();
  const firstSync = state.ownerId === null;

  // Pull first. On a new device the saved profile beats the one just made in onboarding.
  const remoteProfile = await supabase.from('profiles').select('data').eq('user_id', user.id).maybeSingle();
  if (remoteProfile.error) throw remoteProfile.error;

  const [workouts, records] = await Promise.all([
    pull<{ data: Workout; synced_at: string }>('workouts', 'data, synced_at', user.id, state.pullCursor),
    pull<RecordRow>('records', 'kind, data, synced_at', user.id, state.recordCursor),
  ]);
  // Signing out, erasing, turning backup off or starting the practice tour while this was loading wins.
  const wanted = () => !pretending() && useStore.getState().signedIn && useStore.getState().backup;
  if (!wanted()) return;
  const pulled = workouts.rows.map((r) => r.data);
  const of = <X>(kind: Kind) => records.rows.filter((r) => r.kind === kind).map((r) => r.data as X);

  useStore.setState((s) => {
    const theirs = remoteProfile.data?.data as Profile | undefined;
    const routines = merge(s.routines, of<Routine>('routine'));
    return {
      ownerId: user.id,
      pullCursor: workouts.cursor,
      recordCursor: records.cursor,
      customExercises: merge(s.customExercises, of<CustomExercise>('exercise')),
      measures: merge(s.measures, of<Measure>('measure')),
      workouts: mergeWorkouts(s.workouts, pulled),
      ...mergeWeekly(s.profile && { profile: s.profile, routines }, theirs, routines, firstSync),
    };
  });

  const now = useStore.getState();
  if (now.profile && now.profile.updatedAt > (remoteProfile.data?.data?.updatedAt ?? 0)) {
    const { error } = await supabase.from('profiles').upsert({ user_id: user.id, data: now.profile });
    if (error) throw error;
  }
  const pulledAt = new Map([...pulled, ...records.rows.map((r) => r.data)].map((x) => [x.id, x.updatedAt]));
  const changed = (x: { id: string; updatedAt: number }) => (firstSync || x.updatedAt > now.lastSyncedAt) && x.updatedAt !== pulledAt.get(x.id);
  const row = <X extends { id: string; updatedAt: number }>(data: X) => ({ id: data.id, user_id: user.id, data, updated_ms: data.updatedAt });
  await push('workouts', now.workouts.filter(changed).map(row));
  await push('records', recordsOf(now).filter((r) => changed(r.data)).map((r) => ({ ...row(r.data), kind: r.kind })));
  useStore.setState({ lastSyncedAt: startedAt });
}

/** Syncs on launch, on return to the app, and shortly after any change. Failures retry on the next trigger. */
export function useAutoSync() {
  useEffect(() => {
    if (!supabase) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => void sync().catch(() => undefined);
    const app = AppState.addEventListener('change', (s) => s === 'active' && go());
    const { data } = supabase.auth.onAuthStateChange((event) => {
      // Deferred: supabase-js deadlocks if its client is called inside this callback.
      if (event === 'SIGNED_IN') setTimeout(go, 0);
    });
    const unsubscribe = useStore.subscribe((s, prev) => {
      if (s.workouts === prev.workouts && s.profile === prev.profile && s.routines === prev.routines && s.customExercises === prev.customExercises && s.measures === prev.measures) return;
      clearTimeout(timer);
      timer = setTimeout(go, 3000);
    });
    go();
    return () => {
      app.remove();
      data.subscription.unsubscribe();
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);
}
