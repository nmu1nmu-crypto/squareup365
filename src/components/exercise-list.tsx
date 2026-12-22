import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { BODY_PART_LABEL, BODY_PARTS, EXERCISES, type BodyPart, type Exercise } from '@/data/exercises';
import { toExercise } from '@/lib/library';
import { useLayout } from '@/lib/hooks';
import { isLocked, useEntitlement } from '@/lib/premium';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { FONT, useTheme } from '@/lib/theme';
import { Poster } from './demo';
import { Icon } from './icon';
import { Picks, T } from './ui';

/** Searchable library grid, shared by the Exercises tab and the add-exercise picker. */
export function ExerciseList({ onPick }: { onPick: (e: Exercise, locked: boolean) => void }) {
  const t = useTheme();
  const { width, two } = useLayout();
  const entitlement = useEntitlement();
  const [query, setQuery] = useState('');
  const [mine, setMine] = useState(false);
  const profile = useStore((s) => s.profile);
  const custom = useStore((s) => s.customExercises);
  const [part, setPart] = useState<BodyPart | null>(null);
  const columns = !two ? 1 : width >= 1100 ? 4 : width >= 900 ? 3 : 2;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const own = custom.filter((c) => !c.deletedAt).map((c) => ({ e: toExercise(c), i: 0 }));
    return [...own, ...EXERCISES.map((e, i) => ({ e, i }))].filter(
      ({ e }) => (!mine || !profile || fits(e, profile)) && (!part || e.bodyPart === part) && (!q || `${e.name} ${e.equipment} ${BODY_PART_LABEL[e.bodyPart]} ${e.muscles.map((m) => m.name).join(' ')}`.toLowerCase().includes(q)),
    );
  }, [query, part, mine, profile, custom]);

  return (
    <>
      <View style={[styles.search, { backgroundColor: t.card, borderColor: t.line }]}>
        <Icon name="search" size={18} color={t.muted} />
        <TextInput accessibilityLabel="Search exercises" value={query} onChangeText={setQuery} placeholder="Search by name, muscle or equipment" placeholderTextColor={t.muted} autoCorrect={false} style={[styles.input, { color: t.text }]} />
      </View>
      <View style={styles.filters}>
        {[null, ...BODY_PARTS].map((p) => {
          const on = p === part;
          return (
            <Pressable key={p ?? 'all'} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setPart(p)} style={[styles.filter, { backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.line }]}>
              <T v="label" tone={on ? 'onAccent' : 'body'} style={{ fontSize: 13 }}>{p ? BODY_PART_LABEL[p] : 'All'}</T>
            </Pressable>
          );
        })}
      </View>
      <Picks label="Equipment filter" options={[{ value: 'mine', label: 'Only what I have equipment for' }]} chosen={mine ? ['mine'] : []} onToggle={() => setMine(!mine)} />
      {!shown.length && <T tone="muted">Nothing matches. Try another word or body part.</T>}
      <View style={styles.grid}>
        {shown.map(({ e, i }) => {
          const locked = isLocked(e, i, entitlement);
          return (
            <View key={e.id} style={{ width: `${100 / columns}%`, padding: 6 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}, ${BODY_PART_LABEL[e.bodyPart]}${locked ? ', Premium' : ''}`} onPress={() => onPick(e, locked)} style={({ pressed }) => [styles.item, { backgroundColor: t.card, borderColor: t.line, opacity: pressed ? 0.8 : 1, flexDirection: columns === 1 ? 'row' : 'column', alignItems: columns === 1 ? 'center' : 'stretch', paddingRight: columns === 1 ? 14 : 0 }]}>
                <View style={columns === 1 ? styles.thumb : styles.cover}>
                  <Poster exercise={e} compact={columns === 1} />
                </View>
                <View style={{ flex: columns === 1 ? 1 : undefined, padding: columns === 1 ? 0 : 14, gap: 3 }}>
                  <T v="strong">{e.name}</T>
                  <T v="small" tone="muted">{BODY_PART_LABEL[e.bodyPart]} · {e.custom ? 'Yours' : e.level}</T>
                </View>
                {locked && <Icon name="lock" size={18} color={t.muted} />}
              </Pressable>
            </View>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, borderRadius: 16, borderWidth: 1, paddingHorizontal: 14 },
  input: { flex: 1, height: 48, fontFamily: FONT.body, fontSize: 16, minWidth: 0 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -6 },
  item: { borderRadius: 20, borderWidth: 1, overflow: 'hidden', gap: 0 },
  thumb: { width: 116, height: 82, marginRight: 14, overflow: 'hidden', backgroundColor: '#000' },
  cover: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden', backgroundColor: '#000' },
});
