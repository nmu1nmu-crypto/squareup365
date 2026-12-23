import { Directory, File, Paths } from 'expo-file-system';
import type { RemoteFile } from '@/data/media';

// The cache folder is left out of iCloud and Google backups. The system may empty it when the device is nearly full, and
// then the files are downloaded again.
const folder = () => new Directory(Paths.cache, 'exercise-media');

/** The address of the copy on this device, or null when there isn't one. */
export function savedUri({ name }: RemoteFile): string | null {
  const file = new File(folder(), name);
  return file.exists ? file.uri : null;
}

/** Saves a copy on this device and returns its address. */
export async function save({ name, url }: RemoteFile): Promise<string> {
  folder().create({ intermediates: true, idempotent: true });
  // A download that is cut off can leave half a file, so it only gets its real name once it is whole.
  const part = new File(folder(), `${name}.part`);
  await File.downloadFileAsync(url, part, { idempotent: true });
  const file = new File(folder(), name);
  await part.move(file, { overwrite: true });
  return file.uri;
}

/** Deletes every saved file that isn't in the list. */
export function keepOnly(names: Set<string>): void {
  if (!folder().exists) return;
  for (const file of folder().list()) if (!names.has(file.name)) file.delete();
}
