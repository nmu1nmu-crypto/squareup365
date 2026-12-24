import { storage } from '@/lib/storage';
import { BODY_LAYERS } from '@/data/body.generated';
import { EXERCISES } from '@/data/exercises';
import { mediaFor } from '@/data/media';
import { CARD_COLORS, CARD_INK, CARD_PILL, ON_CARD_PILL } from '@/lib/card-colors';
import { useStore } from '@/lib/store';
import { THEMES } from '@/lib/theme';

const profile = { body: 'female', goal: 'muscle', daysPerWeek: 3, place: 'gym', unit: 'kg', updatedAt: 1 };
const load = async (version: number, theme: string) => {
  await storage.setItem('squareup365', JSON.stringify({ version, state: { draftTheme: theme, profile: { ...profile, theme }, workouts: [] } }));
  await useStore.persist.rehydrate();
  return useStore.getState().profile?.theme;
};

test('green is the default, and saved data moves from the old default once', async () => {
  expect(useStore.getInitialState().draftTheme).toBe('green');
  expect(await load(1, 'ember')).toBe('green');
  expect(await load(1, 'ice')).toBe('ice');
  expect(await load(2, 'ember')).toBe('ember');
});

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(Object.values(THEMES))('$label', (t) => {
  it('is easy to read', () => {
    for (const [text, ground] of [[t.onAccent, t.accent], [t.onRest, t.rest], [t.ink, t.card], [t.soft, t.card], ...t.data.map((d) => [d, t.card])]) expect(contrast(text, ground)).toBeGreaterThanOrEqual(4.5);
    // Shapes such as bars and icons.
    expect(contrast(t.accent, t.card)).toBeGreaterThanOrEqual(3);
  });
  it('has every clip and muscle map', () => {
    for (const body of ['male', 'female'] as const) {
      expect(Object.keys(BODY_LAYERS[body][t.name])).toHaveLength(9);
      for (const e of EXERCISES) expect(Object.values(mediaFor(e.id, body, t.name)).every(Boolean)).toBe(true);
    }
  });
});

test('words on coloured cards are easy to read', () => {
  for (const c of CARD_COLORS) expect(contrast(CARD_INK, c.fill)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(ON_CARD_PILL, CARD_PILL)).toBeGreaterThanOrEqual(4.5);
});
