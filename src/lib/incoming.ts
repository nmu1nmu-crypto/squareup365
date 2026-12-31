import { create } from 'zustand';
import { codeIn, readShared, type Shared } from './share';

/** A routine from a link that opened the app: its code, the routine itself, or a link that made no sense. */
export type Incoming = { code: string } | { shared: Shared } | { bad: true };

/** Kept here rather than in the address, so it is still waiting after someone new has signed in and set up. */
export const useIncoming = create<{ link: Incoming | null }>(() => ({ link: null }));

/** What a shared link or message holds, or null when there is nothing in it. */
export function incomingFrom(text: string): Incoming | null {
  const code = codeIn(text);
  if (code) return { code };
  const shared = readShared(text);
  return shared && { shared };
}

/** Takes a routine link that opened the app and says which page to show, or null when the link is for something else. */
export function takeLink(path: string): '/routines' | null {
  if (!/(?:^|\/)(?:r(?:\/|$|\?)|shared\?)/.test(path)) return null;
  useIncoming.setState({ link: incomingFrom(path) ?? { bad: true } });
  return '/routines';
}
