import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getExercise } from '@/data/exercises';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Profile } from '@/lib/types';
import { Poster } from './demo';
import { T } from './ui';

type Look = NonNullable<Profile['watchLook']>;
export const WATCH_LOOKS: { value: Look; label: string }[] = [{ value: 'numbers', label: 'Numbers' }, { value: 'picture', label: 'Picture' }];

/** Picks how a set looks on the Apple Watch, from two small drawings of it. */
export function WatchLooks() {
  const t = useTheme();
  const look = useStore((s) => s.profile!.watchLook ?? 'numbers');
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Watch workout screen" style={{ flexDirection: 'row', gap: 12 }}>
      {WATCH_LOOKS.map(({ value, label }) => {
        const on = look === value;
        return (
          <Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${label}, ${value === 'numbers' ? 'the biggest numbers' : 'keeps the exercise’s picture on screen'}`} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => useStore.getState().updateProfile({ watchLook: value })} style={[styles.option, { borderColor: on ? t.accent : t.line, backgroundColor: on ? t.tint : t.inset }]}>
            <Face picture={value === 'picture'} />
            <T v="strong" tone={on ? 'text' : 'body'} style={{ fontSize: 15 }}>{label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const WHITE = '#F4F5F7';
const GREY = '#B4BAC5';

/** The watch, drawn small. Its words are part of the picture, so they don't grow with the text size. */
function Face({ picture }: { picture: boolean }) {
  const t = useTheme();
  const words = (size: number, color: string, weight: '500' | '600' | '700' = '600') => ({ fontSize: size, lineHeight: size * 1.2, color, fontWeight: weight });
  const tile = (value: string, unit: string) => (
    <View style={[styles.tile, { backgroundColor: t.card }, picture && styles.pill]}>
      <Text allowFontScaling={false} style={words(picture ? 13 : 20, GREY, '700')}>{value}</Text>
      <Text allowFontScaling={false} style={words(8, t.soft, '500')}>{unit}</Text>
    </View>
  );
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.watch}>
      <View style={styles.top}>
        <Text allowFontScaling={false} style={words(8, t.ink)}>Set 2 of 3</Text>
        <Text allowFontScaling={false} style={words(8, WHITE, '500')}>18:42</Text>
      </View>
      {picture && <View style={styles.photo}><Poster exercise={getExercise('bench-press')!} compact /></View>}
      <Text allowFontScaling={false} numberOfLines={1} style={[words(picture ? 8 : 9.5, WHITE), picture ? { textAlign: 'center' } : { paddingHorizontal: 5, marginTop: 5 }]}>Bench press</Text>
      <View style={styles.tiles}>{tile('60', 'kg')}{tile('8', 'reps')}</View>
      <Text allowFontScaling={false} style={[words(8, WHITE), { textAlign: 'center' }]}><Text style={{ color: t.danger }}>♥</Text> 128   ~96 cal</Text>
      <View style={[styles.done, { backgroundColor: t.accent }]}><Text allowFontScaling={false} style={words(11, t.onAccent)}>Done</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  option: { flex: 1, borderRadius: 20, borderWidth: 2, alignItems: 'center', gap: 8, paddingTop: 12, paddingBottom: 10 },
  watch: { width: 118, height: 142, borderRadius: 32, borderWidth: 3, borderColor: '#6B6F77', backgroundColor: '#000', overflow: 'hidden', paddingHorizontal: 6, paddingBottom: 6 },
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 9, paddingTop: 7 },
  photo: { alignSelf: 'center', width: 68, height: 38 },
  tiles: { flexDirection: 'row', gap: 4, flex: 1, marginVertical: 4 },
  tile: { flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', gap: 2, alignItems: 'baseline' },
  done: { height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
