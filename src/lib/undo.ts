import { create } from 'zustand';

type Offer = { text: string; undo: () => void };

/** The last small thing that was removed, while it can still be brought back. */
export const useUndo = create<{ offer: Offer | null }>(() => ({ offer: null }));

/** Says what was just removed and offers to bring it back, in place of asking first. */
export const offerUndo = (text: string, undo: () => void) => useUndo.setState({ offer: { text, undo } });
