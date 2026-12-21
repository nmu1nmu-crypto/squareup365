import type { Body } from '@/lib/types';
import type { ThemeName } from '@/lib/theme';
import { MEDIA } from './media.generated';

/** A bundled asset id from require(). */
type Asset = number;
export type MediaEntry = { clip: Asset | null; poster: Asset | null; map: Asset | null };
export type MediaManifest = Record<string, Partial<Record<`${Body}/${ThemeName}`, MediaEntry>>>;

const EMPTY: MediaEntry = { clip: null, poster: null, map: null };

/**
 * The only place the app looks up exercise media. It always uses the chosen body and theme and never
 * falls back to the other body. To move clips to a CDN later, change this function.
 */
export function mediaFor(exerciseId: string, body: Body, theme: ThemeName): MediaEntry {
  return MEDIA[exerciseId]?.[`${body}/${theme}`] ?? EMPTY;
}
