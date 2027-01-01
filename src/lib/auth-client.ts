import type { SupabaseClient } from '@supabase/supabase-js';
import { useStore } from './store';
import { supabase, throwawayClient } from './supabase';

let trial: SupabaseClient | null = null;

/** Where signing in and out happens. Trying the first-time screens signs in for real, but apart from the person's own sign-in, which stays as it is. */
export function authClient(): SupabaseClient | null {
  return supabase && useStore.getState().replaying ? (trial ??= throwawayClient()) : supabase;
}
