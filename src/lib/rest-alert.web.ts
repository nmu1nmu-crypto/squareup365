// Browsers have no scheduled notifications.
export function useRestAlert() {}
export const useRestAlertsOn = (): boolean | null => null;
export async function changeRestAlerts(): Promise<void> {}
export const useAlertsOnTime = (): boolean | null => null;
export async function allowAlertsOnTime(): Promise<void> {}
