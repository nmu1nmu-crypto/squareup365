import { takeLink } from '@/lib/incoming';

/** Every link that opens the app comes through here first. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return takeLink(path) ?? path;
}
