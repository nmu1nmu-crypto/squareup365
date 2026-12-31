import { create } from 'zustand';

type Offer = { text: string; label: string; act: () => void };

/** The last small thing that was done, while its button is on offer. */
export const useUndo = create<{ offer: Offer | null }>(() => ({ offer: null }));

/** Says what was just removed and offers to bring it back, in place of asking first. */
export const offerUndo = (text: string, undo: () => void) => useUndo.setState({ offer: { text, label: 'Undo', act: undo } });

/** Says what was just added and offers to open it. */
export const offerOpen = (text: string, act: () => void) => useUndo.setState({ offer: { text, label: 'Open', act } });
