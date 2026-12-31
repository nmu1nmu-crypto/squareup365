import type { ComponentRef } from 'react';
import type { View } from 'react-native';

/** A view as it is on the screen, which can be measured. */
export type Host = ComponentRef<typeof View>;

/** Scrolls the page in front. Each page sets it while it's open, for the practice tour. */
export const pageScroll: { by: ((points: number | 'top') => void) | null } = { by: null };
