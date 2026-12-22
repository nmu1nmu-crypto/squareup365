import { useEffect } from 'react';
import { AppState } from 'react-native';
import { readWeights } from './health';
import { useStore } from './store';

/** Brings in new weights from Apple Health. Quiet on failure, because it runs again next time the app opens. */
export async function pullWeights(): Promise<void> {
  if (!useStore.getState().health) return;
  useStore.getState().importWeights(await readWeights());
}

export function useHealthSync() {
  useEffect(() => {
    const go = () => void pullWeights().catch(() => undefined);
    const app = AppState.addEventListener('change', (s) => s === 'active' && go());
    go();
    return () => app.remove();
  }, []);
}
