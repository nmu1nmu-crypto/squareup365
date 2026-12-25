import { createContext, useContext } from 'react';
import { useStore } from './store';

export type ThemeName = 'green' | 'ember' | 'ice' | 'forest' | 'gold' | 'blue';

const base = {
  bg: '#07080A',
  card: '#14161B',
  inset: '#0D0E12',
  line: '#22252C',
  raised: '#22252C',
  text: '#F4F5F7',
  body: '#C5CAD3',
  muted: '#9BA1AC',
  danger: '#FF8A8A',
};

export type Theme = typeof base & {
  name: ThemeName;
  label: string;
  /** Accent, text on accent, soft accent text, accent tint, accent outline. */
  accent: string;
  /** Accent for words on a dark background. Lighter than `accent` where that would be hard to read. */
  ink: string;
  onAccent: string;
  soft: string;
  tint: string;
  outline: string;
  /** Resting, so it never looks like the accent, and text on it. */
  rest: string;
  onRest: string;
  /** Tells the numbers on Today apart. */
  data: [string, string, string, string];
};

export const THEMES: Record<ThemeName, Theme> = {
  // squareUp's mint, the light green in its logo.
  green: { ...base, name: 'green', label: 'Green', accent: '#6EE7B7', ink: '#6EE7B7', onAccent: '#04251A', soft: '#A7F3D0', tint: 'rgba(110,231,183,0.12)', outline: 'rgba(110,231,183,0.38)', rest: '#7DB4FF', onRest: '#061A33', data: ['#6EE7B7', '#7DB4FF', '#FFC857', '#FF9B85'] },
  ember: { ...base, name: 'ember', label: 'Ember', accent: '#FF6B4A', ink: '#FF6B4A', onAccent: '#2B0A03', soft: '#FFAE9A', tint: 'rgba(255,107,74,0.13)', outline: 'rgba(255,107,74,0.40)', rest: '#22D3EE', onRest: '#04212A', data: ['#FF6B4A', '#6EE7B7', '#22D3EE', '#FFC857'] },
  ice: { ...base, name: 'ice', label: 'Ice', accent: '#22D3EE', ink: '#22D3EE', onAccent: '#04212A', soft: '#8BE9F7', tint: 'rgba(34,211,238,0.12)', outline: 'rgba(34,211,238,0.38)', rest: '#FFC857', onRest: '#2B1D00', data: ['#22D3EE', '#6EE7B7', '#FFC857', '#FF9B85'] },
  // The logo's deep green, #064E3B, lifted enough to show up on black.
  forest: { ...base, name: 'forest', label: 'Forest', accent: '#047857', ink: '#10B981', onAccent: '#FFFFFF', soft: '#86D9BC', tint: 'rgba(16,185,129,0.14)', outline: 'rgba(16,185,129,0.40)', rest: '#FFC857', onRest: '#2B1D00', data: ['#10B981', '#7DB4FF', '#FFC857', '#FF9B85'] },
  gold: { ...base, name: 'gold', label: 'Gold', accent: '#FFC23D', ink: '#FFC23D', onAccent: '#2B1D00', soft: '#FFDD94', tint: 'rgba(255,194,61,0.12)', outline: 'rgba(255,194,61,0.38)', rest: '#22D3EE', onRest: '#04212A', data: ['#FFC23D', '#6EE7B7', '#22D3EE', '#FF9B85'] },
  blue: { ...base, name: 'blue', label: 'Blue', accent: '#5C8DFF', ink: '#7DA5FF', onAccent: '#03122E', soft: '#B0C8FF', tint: 'rgba(92,141,255,0.14)', outline: 'rgba(92,141,255,0.42)', rest: '#FFC857', onRest: '#2B1D00', data: ['#7DA5FF', '#6EE7B7', '#FFC857', '#FF9B85'] },
};

/** Wraps something that has a colour of its own, such as a routine. */
export const Tint = createContext<ThemeName | null>(null);

export function useTheme(): Theme {
  const mine = useStore((s) => s.profile?.theme ?? s.draftTheme);
  return THEMES[useContext(Tint) ?? mine];
}
