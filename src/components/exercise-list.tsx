import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { BODY_PART_LABEL, BODY_PARTS, EXERCISES, type BodyPart, type Exercise } from '@/data/exercises';
import { plural } from '@/lib/format';
import { toExercise } from '@/lib/library';
import { useLayout } from '@/lib/hooks';
import { isLocked, useEntitlement } from '@/lib/premium';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { BodyMap } from './body-map';
import { Poster } from './demo';
import { Icon } from './icon';
import { Card, Picks, T } from './ui';

/** Searchable library grid, shared by the Exercises tab and the add-exercise picker. `map` adds a figure to tap. */
export function ExerciseList({ onPick, map }: { map?: boolean; onPick: (e: Exercise, locked: boolean) => void }) {
  const t = useTheme();
  const { width, two } = useLayout();
  const entitlement = useEntitlement();
  const [query, setQuery] = useState('');
  const [mine, setMine] = useState(false);
  const profile = useStore((s) => s.profile);
  const custom = useStore((s) => s.customExercises);
  const [part, setPart] = useState<BodyPart | null>(null);
  const columns = width >= 900 ? 4 : two ? 3 : 2;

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
      {map && (
        <Card style={styles.map}>
          <View style={{ flex: 1, paddingTop: 16, gap: 2 }}>
            <T v="small" tone="soft">Tap a muscle</T>
            <T v="heading" style={width < 600 && { fontSize: 17, lineHeight: 22 }}>{part ? BODY_PART_LABEL[part] : 'All muscles'}</T>
            <T v="small">{plural(shown.length, 'exercise')}</T>
          </View>
          <BodyMap levels={part ? { [part]: 1 } : {}} onToggle={(p) => setPart(p === part ? null : p)} height={width < 340 ? 168 : width < 380 ? 204 : 236} />
        </Card>
      )}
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
              <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}, ${BODY_PART_LABEL[e.bodyPart]}${locked ? ', Premium' : ''}`} onPress={() => onPick(e, locked)} style={({ pressed }) => [styles.item, { backgroundColor: t.card, borderColor: t.line, opacity: pressed ? 0.8 : 1 }]}>
                <View style={styles.cover}>
                  <Poster exercise={e} compact={!two} />
                </View>
                <View style={{ padding: 12, gap: 3 }}>
                  <T v="strong">{e.name}</T>
                  <T v="small" tone="muted">{BODY_PART_LABEL[e.bodyPart]} · {e.custom ? 'Yours' : e.level}</T>
                </View>
                {locked && <View style={styles.lock}><Icon name="lock" size={16} color={t.text} /></View>}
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
  input: { flex: 1, height: 48, fontSize: 16, minWidth: 0 },
  map: { flexDirection: 'row', paddingVertical: 8, paddingRight: 6, gap: 0, backgroundColor: '#000' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 13, minHeight: 44, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -6 },
  item: { flex: 1, borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  lock: { position: 'absolute', top: 8, right: 8, padding: 6, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)' },
  cover: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden', backgroundColor: '#000' },
});
