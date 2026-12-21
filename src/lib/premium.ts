import type { Exercise } from '@/data/exercises';
import { useStore } from './store';

/**
 * The premium switch. Everything is free while `enabled` is false.
 *
 * To start charging: turn `enabled` on, then either set `freeExercises` (the first N in the library
 * stay free) or mark single exercises with `premium: true`. The gates and paywall screen are already
 * wired up. Purchases still need RevenueCat plus store products, and a webhook that writes to the
 * `entitlements` table.
 */
export const PREMIUM = {
  enabled: false,
  freeExercises: null as number | null,
};

export type Entitlement = 'free' | 'premium';

export function isLocked(ex: Exercise, index: number, entitlement: Entitlement, config = PREMIUM): boolean {
  if (!config.enabled || entitlement === 'premium') return false;
  return !!ex.premium || (config.freeExercises !== null && index >= config.freeExercises);
}

export const useEntitlement = () => useStore((s) => s.entitlement);
