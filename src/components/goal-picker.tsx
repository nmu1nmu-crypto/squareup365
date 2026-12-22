import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { GOALS } from '@/lib/options';
import { useTheme } from '@/lib/theme';
import type { Goal } from '@/lib/types';
import { DashRing } from './charts';
import { T } from './ui';

/** Reps per set for each goal, drawn as squares: few big ones for heavy sets, many small ones for light sets. */
const REPS: Record<Goal, { count: number; size: number }> = { strength: { count: 6, size: 12 }, muscle: { count: 10, size: 8 }, fitness: { count: 12, size: 6 } };
const GAP = 10;
const REACH = 64;

/** The logo with a line down to each goal. The chosen one lights up. */
export function GoalPicker({ value, onChange }: { value: Goal; onChange: (g: Goal) => void }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const middle = width / 2;
  const x = (i: number) => ((width + GAP) / GOALS.length) * (i + 0.5) - GAP / 2;
  // The chosen line is drawn last, so it sits on top where they meet.
  const lines = GOALS.map((g, i) => ({ ...g, x: x(i) })).sort((a, b) => Number(a.value === value) - Number(b.value === value));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ alignItems: 'center', paddingTop: 4 }}>
        <DashRing size={150} fraction={1} dashes={20} stroke={6} round color={t.accent} track={t.raised}>
          <Lifter size={96} />
        </DashRing>
      </View>
      <View style={{ height: REACH }}>
        {width > 0 && (
          <Svg width={width} height={REACH} aria-hidden>
            {lines.map((g) => (
              <Path key={g.value} d={`M${middle} 6C${middle} ${REACH * 0.65} ${g.x} ${REACH * 0.3} ${g.x} ${REACH}`} fill="none" stroke={g.value === value ? t.accent : '#3A3E47'} strokeWidth={2} />
            ))}
          </Svg>
        )}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Goal" style={{ flexDirection: 'row', gap: GAP }}>
        {GOALS.map((g) => {
          const on = g.value === value;
          const { count, size } = REPS[g.value];
          return (
            <Pressable key={g.value} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(g.value)} style={[styles.goal, { backgroundColor: t.card, borderColor: on ? t.accent : t.line }]}>
              {on && <View style={[StyleSheet.absoluteFill, { backgroundColor: t.tint }]} />}
              <View style={styles.reps}>
                {Array.from({ length: count }, (_, i) => <View key={i} style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: on ? t.accent : '#8A909C' }} />)}
              </View>
              <View style={{ gap: 2 }}>
                <T v="strong" style={{ fontSize: 14, textAlign: 'center' }}>{g.label}</T>
                <T v="small" style={{ fontSize: 12, lineHeight: 16, textAlign: 'center' }}>{g.detail}</T>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Lifter({ size }: { size: number }) {
  const t = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <G transform="translate(0 7)">
        <Rect x={12} y={23.5} width={76} height={7} rx={3.5} fill={t.accent} />
        <Rect x={19} y={13.5} width={9} height={27} rx={3.8} fill={t.accent} />
        <Rect x={72} y={13.5} width={9} height={27} rx={3.8} fill={t.accent} />
        <Path d="M36 27v31a14 14 0 0 0 28 0V27" fill="none" stroke={t.text} strokeWidth={9.5} strokeLinecap="round" />
        <Rect x={43} y={37} width={14} height={14} rx={3.4} fill={t.accent} />
      </G>
    </Svg>
  );
}

const styles = StyleSheet.create({
  goal: { flex: 1, minHeight: 140, borderWidth: 2, borderRadius: 22, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 14, alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  reps: { width: 58, minHeight: 34, flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignContent: 'center', justifyContent: 'center' },
});
