import { router } from 'expo-router';
import { placeFor } from './account';
import { useTour } from './practice';
import { endReplay, useStore } from './store';
import { useUndo } from './undo';

/** Leaves the first-time screens from anywhere, with everything as it was before. */
export function stopReplay(): void {
  // An open page may show something that is about to go.
  if (placeFor(useStore.getState()) === '(tabs)') router.dismissTo('/');
  useUndo.setState({ offer: null });
  useTour.setState({ at: null });
  endReplay();
}
