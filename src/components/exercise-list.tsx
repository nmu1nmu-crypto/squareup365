import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { BODY_PART_LABEL, BODY_PARTS, EXERCISES, type BodyPart, type Exercise } from '@/data/exercises';
import { plural } from '@/lib/format';
import { toExercise } from '@/lib/library';
import { useLayout } from '@/lib/hooks';
import { isLocked, useEntitlement } from '@/lib/premium';
import { fits, noEquipment } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { BackCareNote } from './back-care';
import { BodyMap } from './body-map';
import { Poster } from './demo';
import { FilterBar } from './filter-bar';
import { Icon } from './icon';
import { Sheet, SheetRow } from './sheet';
import { Card, Confirm, T } from './ui';

/** Groups that aren't a muscle. */
const SPECIAL = {
  cardio: { label: 'Cardio', has: (e: Exercise) => e.timed === 'cardio' },
  stretch: { label: 'Stretch & mobility', has: (e: Exercise) => !!e.stretch },
  backCare: { label: 'Back care', has: (e: Exercise) => !!e.backCare },
};
type Special = keyof typeof SPECIAL;
const isSpecial = (g: BodyPart | Special): g is Special => g in SPECIAL;
const labelOf = (g: BodyPart | Special) => (isSpecial(g) ? SPECIAL[g].label : BODY_PART_LABEL[g]);
const inGroup = (e: Exercise, g: BodyPart | Special | null) => !g || (isSpecial(g) ? SPECIAL[g].has(e) : e.bodyPart === g);

type KitFilter = 'none' | 'mine';
/** One at a time, because everything without equipment is also something you have the equipment for. */
const KIT_FILTERS: { value: KitFilter; label: string; title: string }[] = [
  { value: 'none', label: 'No equipment', title: 'No equipment' },
  { value: 'mine', label: 'My equipment', title: 'Only what I have equipment for' },
];

/** Searchable library grid, shared by the Exercises tab and the add-exercise picker. `map` adds a figure to tap. `startAt` opens on one body part, and `without` leaves an exercise out. Your own exercises have an x to delete them. */
export function ExerciseList({ onPick, map, startAt, without }: { map?: boolean; startAt?: BodyPart; without?: string; onPick: (e: Exercise, locked: boolean) => void }) {
  const t = useTheme();
  const { width, two } = useLayout();
  const entitlement = useEntitlement();
  const [query, setQuery] = useState('');
  const [kit, setKit] = useState<KitFilter | null>(null);
  const [choosing, setChoosing] = useState(false);
  const profile = useStore((s) => s.profile);
  const custom = useStore((s) => s.customExercises);
  const [group, setGroup] = useState<BodyPart | Special | null>(startAt ?? null);
  // Kept after the question closes, so its text doesn't vanish while it fades out.
  const [chosen, setChosen] = useState<Exercise | null>(null);
  const [asking, setAsking] = useState(false);
  const part = !group || isSpecial(group) ? null : group;
  const columns = width >= 900 ? 4 : two ? 3 : 2;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const own = custom.filter((c) => !c.deletedAt).map((c) => ({ e: toExercise(c), i: 0 }));
    return [...own, ...EXERCISES.map((e, i) => ({ e, i }))].filter(
      ({ e }) => e.id !== without && (kit !== 'none' || noEquipment(e)) && (kit !== 'mine' || !profile || fits(e, profile)) && inGroup(e, group) && (!q || `${e.name} ${e.equipment} ${BODY_PART_LABEL[e.bodyPart]} ${e.muscles.map((m) => m.name).join(' ')}`.toLowerCase().includes(q)),
    );
  }, [query, group, kit, profile, custom, without]);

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
            <T v="heading" style={width < 600 && { fontSize: 17, lineHeight: 22 }}>{group ? labelOf(group) : 'All muscles'}</T>
            <T v="small">{plural(shown.length, 'exercise')}</T>
          </View>
          <BodyMap levels={part ? { [part]: 1 } : {}} onToggle={(p) => setGroup(p === part ? null : p)} height={width < 340 ? 168 : width < 380 ? 204 : 236} />
        </Card>
      )}
      <FilterBar
        label="Filters"
        filters={[
          { key: 'kit', label: KIT_FILTERS.find((k) => k.value === kit)?.label ?? 'Equipment', icon: 'exercises', on: !!kit, onPress: () => setChoosing(true) },
          ...[null, ...BODY_PARTS, ...(Object.keys(SPECIAL) as Special[])].map((p) => ({ key: p ?? 'all', label: p ? labelOf(p) : 'All', on: p === group, onPress: () => setGroup(p) })),
        ]}
      />
      {group === 'backCare' && <BackCareNote />}
      {!shown.length && <T tone="muted">{kit ? 'Nothing matches. Try another word or body part, or turn off the equipment filter.' : 'Nothing matches. Try another word or body part.'}</T>}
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
              {/* Beside the card's button, not inside it, so screen readers can reach both. */}
              {e.custom && (
                <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${e.name}`} onPress={() => { setChosen(e); setAsking(true); }} style={({ pressed }) => [styles.delete, { opacity: pressed ? 0.6 : 1 }]}>
                  <View style={styles.deleteBadge}><Icon name="close" size={16} color="#F4F5F7" /></View>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>
      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Equipment">
        <View>
          {[{ value: null, title: 'Show everything' }, ...KIT_FILTERS].map((k, i) => <SheetRow key={k.title} first={i === 0} icon={i === 0 ? 'list' : i === 1 ? 'figure' : 'exercises'} title={k.title} on={k.value === kit} onPress={() => { setKit(k.value); setChoosing(false); }} />)}
        </View>
      </Sheet>
      {chosen && <DeleteExercise open={asking} exercise={chosen} onClose={() => setAsking(false)} />}
    </>
  );
}

/** Asks before one of your own exercises is deleted. */
export function DeleteExercise({ open, exercise, onClose, onDeleted }: { open: boolean; exercise: Pick<Exercise, 'id' | 'name'>; onClose: () => void; onDeleted?: () => void }) {
  return (
    <Confirm
      open={open}
      onClose={onClose}
      onConfirm={() => { useStore.getState().deleteExercise(exercise.id); onDeleted?.(); }}
      title={`Delete ${exercise.name}?`}
      message="It’s taken out of your library and routines. Past workouts keep it."
      action="Delete"
    />
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, borderRadius: 16, borderWidth: 1, paddingHorizontal: 14 },
  input: { flex: 1, height: 48, fontSize: 16, minWidth: 0 },
  map: { flexDirection: 'row', paddingVertical: 8, paddingRight: 6, gap: 0, backgroundColor: '#000' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -6 },
  item: { flex: 1, borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  lock: { position: 'absolute', top: 8, right: 8, padding: 6, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)' },
  // 44 to tap, with a smaller badge drawn in the corner.
  delete: { position: 'absolute', top: 6, right: 6, width: 44, height: 44, alignItems: 'flex-end', padding: 8 },
  deleteBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  cover: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden', backgroundColor: '#000' },
});
