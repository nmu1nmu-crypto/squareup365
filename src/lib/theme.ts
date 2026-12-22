import { useStore } from './store';

export type ThemeName = 'green' | 'ember' | 'ice';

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
  green: { ...base, name: 'green', label: 'Green', accent: '#6EE7B7', onAccent: '#04251A', soft: '#A7F3D0', tint: 'rgba(110,231,183,0.12)', outline: 'rgba(110,231,183,0.38)', rest: '#7DB4FF', onRest: '#061A33', data: ['#6EE7B7', '#7DB4FF', '#FFC857', '#FF9B85'] },
  ember: { ...base, name: 'ember', label: 'Ember', accent: '#FF6B4A', onAccent: '#2B0A03', soft: '#FFAE9A', tint: 'rgba(255,107,74,0.13)', outline: 'rgba(255,107,74,0.40)', rest: '#22D3EE', onRest: '#04212A', data: ['#FF6B4A', '#6EE7B7', '#22D3EE', '#FFC857'] },
  ice: { ...base, name: 'ice', label: 'Ice', accent: '#22D3EE', onAccent: '#04212A', soft: '#8BE9F7', tint: 'rgba(34,211,238,0.12)', outline: 'rgba(34,211,238,0.38)', rest: '#FFC857', onRest: '#2B1D00', data: ['#22D3EE', '#6EE7B7', '#FFC857', '#FF9B85'] },
};

export function useTheme(): Theme {
  return THEMES[useStore((s) => s.profile?.theme ?? s.draftTheme)];
}

export const FONT = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_600SemiBold',
  body: 'Inter_400Regular',
  semi: 'Inter_600SemiBold',
};
