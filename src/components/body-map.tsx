import { Image } from 'expo-image';
import { Pressable, StyleSheet, View, type DimensionValue } from 'react-native';
import { BODY_LAYERS } from '@/data/body.generated';
import { BODY_PART_LABEL, BODY_PARTS, type BodyPart } from '@/data/exercises';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** Where to tap for each body part, in the 600 x 640 picture: left, top, width, height. */
const ZONES: [BodyPart, number, number, number, number][] = [
  ['shoulders', 42, 105, 52, 62], ['shoulders', 206, 105, 52, 62],
  ['chest', 95, 112, 110, 76],
  ['biceps', 28, 168, 68, 112], ['biceps', 204, 168, 68, 112],
  ['core', 98, 190, 104, 98],
  ['quads', 72, 330, 156, 116],
  ['shoulders', 342, 105, 52, 60], ['shoulders', 506, 105, 52, 60],
  ['back', 395, 95, 110, 180],
  ['triceps', 328, 166, 66, 100], ['triceps', 506, 166, 66, 100],
  ['glutes', 386, 277, 128, 176],
  ['calves', 386, 456, 128, 130],
];
const pct = (n: number, of: number) => `${(n / of) * 100}%` as DimensionValue;

/** Front and back figure with the given body parts lit, from 0 to 1. Pass `onToggle` to make it tappable. */
export function BodyMap({ levels, onToggle, height }: { levels: Partial<Record<BodyPart, number>>; onToggle?: (part: BodyPart) => void; height: number }) {
  const body = useStore((s) => s.profile?.body ?? 'male');
  const theme = useTheme().name;
  const lit = BODY_PARTS.filter((p) => (levels[p] ?? 0) > 0);
  return (
    <View style={{ height, aspectRatio: 600 / 640, maxWidth: '100%', alignSelf: 'center' }}>
      <View accessible={!onToggle} accessibilityLabel={`Body map. ${lit.length ? `Lit: ${lit.map((p) => BODY_PART_LABEL[p].toLowerCase()).join(', ')}` : 'Nothing lit'}`} style={StyleSheet.absoluteFill}>
        <Image source={BODY_LAYERS[body].base} contentFit="fill" style={StyleSheet.absoluteFill} accessible={false} />
        {lit.map((p) => (
          <Image key={p} source={BODY_LAYERS[body][theme][p]} contentFit="fill" style={[StyleSheet.absoluteFill, { opacity: 0.25 + 0.75 * Math.min(1, levels[p]!) }]} accessible={false} />
        ))}
      </View>
      {/* The labelled buttons beside the map do the same job for screen readers. */}
      {onToggle &&
        ZONES.map(([part, x, y, w, h], i) => (
          <Pressable key={i} testID={`zone-${part}`} accessible={false} aria-hidden tabIndex={-1} onPress={() => onToggle(part)} style={{ position: 'absolute', left: pct(x, 600), top: pct(y, 640), width: pct(w, 600), height: pct(h, 640) }} />
        ))}
    </View>
  );
}
