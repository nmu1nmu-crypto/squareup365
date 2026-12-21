import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useStore } from './store';
import { supabase } from './supabase';
import { buildPlan, planKey } from './training';
import type { Profile, Workout } from './types';

type WorkoutRow = { id: string; user_id: string; data: Workout; updated_ms: number; synced_at: string };

const PAGE = 200;
let running: Promise<void> | null = null;

export class WrongAccountError extends Error {}

/** Newer edit wins, per workout. */
export function mergeWorkouts(local: Workout[], remote: Workout[]): Workout[] {
  const all = new Map(local.map((w) => [w.id, w]));
  for (const w of remote) {
    const mine = all.get(w.id);
    if (!mine || w.updatedAt > mine.updatedAt) all.set(w.id, w);
  }
  return [...all.values()].sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
}

export function sync(): Promise<void> {
  running ??= run().finally(() => (running = null));
  return running;
}

async function run(): Promise<void> {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return;

  const state = useStore.getState();
  if (state.ownerId && state.ownerId !== user.id) throw new WrongAccountError();
  const startedAt = Date.now();
  const firstSync = state.ownerId === null;

  // Pull first. On a new device the saved profile beats the one just made in onboarding.
  const remoteProfile = await supabase.from('profiles').select('data').eq('user_id', user.id).maybeSingle();
  if (remoteProfile.error) throw remoteProfile.error;
  const entitlement = await supabase.from('entitlements').select('active_until').eq('user_id', user.id).maybeSingle();
  if (entitlement.error) throw entitlement.error;

  let cursor = state.pullCursor;
  const pulled: Workout[] = [];
  for (;;) {
    let q = supabase.from('workouts').select('data, synced_at').eq('user_id', user.id).order('synced_at').limit(PAGE);
    if (cursor) q = q.gt('synced_at', cursor);
    const { data: rows, error } = await q.returns<Pick<WorkoutRow, 'data' | 'synced_at'>[]>();
    if (error) throw error;
    pulled.push(...rows.map((r) => r.data));
    if (rows.length) cursor = rows[rows.length - 1].synced_at;
    if (rows.length < PAGE) break;
  }

  useStore.setState((s) => {
    const theirs = remoteProfile.data?.data as Profile | undefined;
    const profile = theirs && (firstSync || !s.profile || theirs.updatedAt > s.profile.updatedAt) ? theirs : s.profile;
    const until = entitlement.data?.active_until;
    return {
      ownerId: user.id,
      pullCursor: cursor,
      workouts: mergeWorkouts(s.workouts, pulled),
      profile,
      plan: profile && s.plan?.key !== planKey(profile) ? buildPlan(profile) : s.plan,
      entitlement: until && new Date(until).getTime() > Date.now() ? 'premium' : 'free',
    };
  });

  const now = useStore.getState();
  if (now.profile && now.profile.updatedAt > (remoteProfile.data?.data?.updatedAt ?? 0)) {
    const { error } = await supabase.from('profiles').upsert({ user_id: user.id, data: now.profile });
    if (error) throw error;
  }
  const pulledAt = new Map(pulled.map((w) => [w.id, w.updatedAt]));
  const dirty = now.workouts.filter((w) => (firstSync || w.updatedAt > now.lastSyncedAt) && w.updatedAt !== pulledAt.get(w.id));
  for (let i = 0; i < dirty.length; i += PAGE) {
    const rows = dirty.slice(i, i + PAGE).map((w) => ({ id: w.id, user_id: user.id, data: w, updated_ms: w.updatedAt }));
    const { error } = await supabase.from('workouts').upsert(rows);
    if (error) throw error;
  }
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
      if (s.workouts === prev.workouts && s.profile === prev.profile) return;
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
