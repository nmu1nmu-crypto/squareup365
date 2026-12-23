import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/lib/theme';
import { T } from './ui';

/** On the web, gradients on two screens can't share a name. */
const useGradient = () => `g${useId().replace(/\W/g, '')}`;

function Light({ color, size, x = 0, y = 0 }: { color: string; size: number; x?: number; y?: number }) {
  const id = useGradient();
  return (
    <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ translateX: x }, { translateY: y }] }}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.5} />
          <Stop offset="0.5" stopColor={color} stopOpacity={0.18} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={size} height={size} fill={`url(#${id})`} />
    </Svg>
  );
}

/** The privacy step: a glowing shield in the theme colour. */
export function ShieldArt() {
  const t = useTheme();
  const id = useGradient();
  return (
    <View style={[styles.stage, { height: 220 }]} pointerEvents="none" aria-hidden>
      <Light color={t.accent} size={340} />
      <Svg width={140} height={160} viewBox="0 0 100 114">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.accent} />
            <Stop offset="1" stopColor={t.accent} stopOpacity={0.45} />
          </LinearGradient>
        </Defs>
        <Path d="M50 4C62 13 78 17 94 17v38c0 27-19 45-44 55C25 100 6 82 6 55V17C22 17 38 13 50 4z" fill={t.bg} />
        <Path d="M50 4C62 13 78 17 94 17v38c0 27-19 45-44 55C25 100 6 82 6 55V17C22 17 38 13 50 4z" fill={`url(#${id})`} stroke={t.ink} strokeWidth={2} />
        <Path d="M36 52V42a14 14 0 0 1 28 0v10" fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" />
        <Rect x={28} y={50} width={44} height={32} rx={9} fill="#FFFFFF" />
        <Rect x={44} y={60} width={12} height={12} rx={3} fill={t.onAccent === '#FFFFFF' ? t.accent : t.onAccent} />
      </Svg>
    </View>
  );
}

/** What we read, in our own drawings. Apple doesn't allow its Health icons or switches to be copied. */
const READS = [
  { label: 'Heart rate', color: '#FF6B6B', path: 'M12 20.5C5 15.5 2.5 12 2.5 8.300a4.9 4.9 0 0 1 9.5-1.6 4.9 4.9 0 0 1 9.5 1.600c0 3.7-2.5 7.2-9.5 12.200z' },
  { label: 'Calories', color: '#FFC857', path: 'M12.5 2c.6 3.8 6.5 6.3 6.5 12a7 7 0 0 1-14 0c0-2.9 1.5-4.7 2.9-6.2.3 1.7 1 2.7 2 3.200C9.7 7.7 10.3 4.3 12.5 2z' },
  { label: 'Sleep', color: '#7DB4FF', path: 'M20.5 14.800A9 9 0 1 1 9.2 3.500a7.3 7.3 0 0 0 11.3 11.300z' },
  { label: 'Measures', color: '#6EE7B7', path: 'M12 2.200a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.400zM4 9h16v2.600h-5V22h-2.400v-5.500h-1.200V22H9V11.600H4z' },
];

/** The Apple Health step: four glowing tiles. */
export function HealthArt() {
  return (
    <View style={[styles.stage, { height: 270 }]} aria-hidden>
      {READS.map((r, i) => <Light key={r.label} color={r.color} size={250} x={i % 2 ? 62 : -62} y={i > 1 ? 62 : -62} />)}
      <View style={styles.tiles}>
        {READS.map((r) => (
          <View key={r.label} style={styles.tile}>
            <Svg width={44} height={44} viewBox="0 0 24 24" fill={r.color}><Path d={r.path} /></Svg>
            <T v="label" style={{ fontSize: 13 }}>{r.label}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center' },
  tiles: { width: 222, flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  tile: { width: 104, height: 104, borderRadius: 28, backgroundColor: 'rgba(16,18,23,0.86)', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
