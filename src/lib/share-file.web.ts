export function clearShared(): void {}

/** Browsers download the file. */
export async function shareFile(name: string, text: string, type: 'text/csv' | 'application/json'): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
