import type { Body } from '@/lib/types';
import type { ThemeName } from '@/lib/theme';
import { MEDIA } from './media.generated';

type Look = `${Body}/${ThemeName}`;
/** The poster ships inside the app. The clip and the muscle map are downloaded, so these are their versions. */
export type MediaEntry = { poster: number | null; clip: string | null; map: string | null };
export type MediaManifest = Record<string, Partial<Record<Look, MediaEntry>>>;
/** A file to download: its address, and the name it is kept under on the device. */
export type RemoteFile = { url: string; name: string };

/** Where assets/media is online. A browser preview and local testing point it somewhere else. */
const HOST = process.env.EXPO_PUBLIC_MEDIA_URL ?? `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/public/exercise-media`;

/** The version is in both, so a clip that was redone is downloaded again and never mixed up with the old one. */
const remote = (id: string, file: string, version: string | null | undefined): RemoteFile | null =>
  version ? { url: `${HOST}/${id}/${file}?v=${version}`, name: `${id}_${version}_${file}` } : null;

/**
 * The only place the app looks up exercise media. It always uses the chosen body and theme and never
 * falls back to the other body.
 */
export function mediaFor(exerciseId: string, body: Body, theme: ThemeName): { poster: number | null; clip: RemoteFile | null; map: RemoteFile | null } {
  const entry = MEDIA[exerciseId]?.[`${body}/${theme}`];
  return {
    poster: entry?.poster ?? null,
    clip: remote(exerciseId, `${body}-${theme}.mp4`, entry?.clip),
    map: remote(exerciseId, `${body}-${theme}-map.jpg`, entry?.map),
  };
}
