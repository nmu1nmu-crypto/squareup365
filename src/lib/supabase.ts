import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

/** null until the backend is configured. The whole app works offline without it. */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) : null;

/** A second client that forgets its sign-in when the app closes. */
export const throwawayClient = (): SupabaseClient => createClient(url!, key!, { auth: { storageKey: 'replay', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
