import { longLink, pack, shortLink, unpack, type Shared } from './share';
import { useStore } from './store';
import { supabase } from './supabase';
import type { CustomExercise, Routine } from './types';

/** The link for a routine: a short one when signed in with a connection, otherwise one with the routine inside. */
export async function makeLink(routine: Pick<Routine, 'title' | 'items' | 'restSeconds'>, custom: CustomExercise[]): Promise<string> {
  const packed = pack(routine, custom);
  if (supabase && useStore.getState().signedIn) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 6000);
    try {
      const { data, error } = await supabase.rpc('share_routine', { routine: packed }).abortSignal(stop.signal);
      if (!error && typeof data === 'string') return shortLink(data);
    } catch {
      // The long link works without the server.
    } finally {
      clearTimeout(timer);
    }
  }
  return longLink(packed);
}

/** The routine behind a short link. Null means there is none. Throws when the server can't be reached. */
export async function openLink(code: string): Promise<Shared | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('shared_routine', { code });
  if (error) throw error;
  return unpack(data);
}
