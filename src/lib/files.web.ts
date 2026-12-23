import type { RemoteFile } from '@/data/media';

// The browser streams and caches by itself, so nothing is saved.
export const savedUri = ({ url }: RemoteFile): string | null => url;
export const save = async ({ url }: RemoteFile): Promise<string> => url;
export const keepOnly = (_: Set<string>): void => undefined;
