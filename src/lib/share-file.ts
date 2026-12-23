import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

// In the cache folder, so a copy never reaches an iCloud or Google backup by itself.
const folder = () => new Directory(Paths.cache, 'export');

/** Deletes the last export. */
export function clearShared(): void {
  if (folder().exists) folder().delete();
}

/** Opens the phone's share sheet with a file, to save it or send it on. */
export async function shareFile(name: string, text: string, type: 'text/csv' | 'application/json'): Promise<void> {
  clearShared();
  folder().create({ intermediates: true, idempotent: true });
  const file = new File(folder(), name);
  await file.write(text);
  await shareAsync(file.uri, { mimeType: type, UTI: type === 'text/csv' ? 'public.comma-separated-values-text' : 'public.json', dialogTitle: name });
  // Android can carry on before the other app has read the file, so there it stays until the next export.
  if (Platform.OS === 'ios') clearShared();
}
