// Browsers have no scheduled notifications. The check-in still shows on Routines when it is due.
export async function remindAt(_aimId: string, _at: number): Promise<string | null> {
  return null;
}
export async function cancelReminder(_id: string): Promise<void> {}
