import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LEVELS, type Level } from '@/data/routines';
import { useLayout } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';
import { Figure } from './figure';
import { IconButton, T } from './ui';

/** Behind every figure, so its picture has no edges. */
export const STAGE = '#000000';
/** The gap above the round buttons, and their height. The figure leaves this much room for them. */
const [BAR_TOP, BAR] = [10, 46];

/** The back button of a routine's page, which stays in view. `actions` sit across from it. */
export function RoutineBar({ actions, fallback }: { actions?: ReactNode; fallback: '/ready' | '/routines' }) {
  const { two } = useLayout();
  return (
    <View pointerEvents="box-none" style={[styles.bar, { paddingHorizontal: two ? 28 : 20 }]}>
      {/* A page opened from a link has nothing behind it. */}
      <IconButton round icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))} />
      <View style={{ flexDirection: 'row', gap: 10 }}>{actions}</View>
    </View>
  );
}

/**
 * The top of a routine's page: its figure on black, out to the edges, under its `RoutineBar`. `below` starts the figure
 * under the bar, for one with buttons on both sides. On wide windows the words go beside the figure.
 */
export function RoutineHero({ exerciseId, height, below, children }: PropsWithChildren<{ exerciseId?: string; height: number; below?: boolean }>) {
  const t = useTheme();
  const { two, width } = useLayout();
  const across = two ? Math.min(width, 1240) / 2 : width;
  return (
    <View style={{ backgroundColor: STAGE }}>
      <SafeAreaView edges={['top', 'left', 'right']}>
        <View style={styles.inner}>
          <View style={two && { flexDirection: 'row', alignItems: 'center' }}>
            {/* Starts level with the back button on phones, unless there are more buttons in the way. */}
            {exerciseId && <View style={!two && { marginTop: below ? 0 : -26 }} pointerEvents="none"><Figure exerciseId={exerciseId} width={across} height={height} /></View>}
            <View style={[styles.words, { backgroundColor: two ? STAGE : t.bg, paddingHorizontal: two ? 28 : 20 }, two && { flex: 1 }]}>{children}</View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

/** One to three bars. Always next to the level's name. */
export function LevelBars({ level, color, off }: { level: Level; color: string; off: string }) {
  const n = LEVELS.indexOf(level);
  return (
    <View aria-hidden style={styles.bars}>
      {[6, 10, 14].map((height, i) => <View key={height} style={{ width: 4, height, borderRadius: 2, backgroundColor: i <= n ? color : off }} />)}
    </View>
  );
}

/** Two or three numbers in a row, each with what it counts under it. */
export function Facts({ facts }: { facts: [value: string | number, label: string][] }) {
  const t = useTheme();
  return (
    <View style={[styles.facts, { borderColor: t.line }]}>
      {facts.map(([value, label], i) => (
        <View key={label} accessible accessibilityLabel={`${value} ${label}`} style={{ flex: i ? 1 : 1.1 }}>
          <T v="title" style={{ fontSize: 26, lineHeight: 32, fontVariant: ['tabular-nums'] }}>{value}</T>
          <T v="small" tone="muted">{label}</T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingTop: BAR_TOP + BAR },
  bar: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingTop: BAR_TOP, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between' },
  words: { paddingTop: 20, gap: 14 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 14 },
  facts: { flexDirection: 'row', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1 },
});
