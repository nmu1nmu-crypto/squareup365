import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BODY_PART_LABEL, BODY_PARTS, EXERCISES, isUnder, type BodyPart, type Exercise } from '@/data/exercises';
import { plural } from '@/lib/format';
import { toExercise } from '@/lib/library';
import { useLayout } from '@/lib/hooks';
import { spot } from '@/lib/practice';
import { isLocked, useEntitlement } from '@/lib/premium';
import { exerciseIndex, searchExercises } from '@/lib/search';
import { fits, noEquipment } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { THEMES, useTheme } from '@/lib/theme';
import { BackCareNote } from './back-care';
import { BodyMap } from './body-map';
import { Poster } from './demo';
import { AskForIt } from './feedback';
import { FilterBar } from './filter-bar';
import { Icon } from './icon';
import { SearchBox } from './search-box';
import { Sheet, SheetRow } from './sheet';
import { Button, Card, Confirm, T } from './ui';

/** Groups that aren't a muscle. */
const SPECIAL = {
  cardio: { label: 'Cardio', has: (e: Exercise) => e.timed === 'cardio' },
  stretch: { label: 'Stretch & mobility', has: (e: Exercise) => !!e.stretch },
  backCare: { label: 'Back care', has: (e: Exercise) => !!e.backCare },
};
type Special = keyof typeof SPECIAL;
const isSpecial = (g: BodyPart | Special): g is Special => g in SPECIAL;
const labelOf = (g: BodyPart | Special) => (isSpecial(g) ? SPECIAL[g].label : BODY_PART_LABEL[g]);
const inGroup = (e: Exercise, g: BodyPart | Special | null) => !g || (isSpecial(g) ? SPECIAL[g].has(e) : isUnder(e, g));

/** Green in every theme, because a tick means done. */
const ADDED = THEMES.green;

type KitFilter = 'none' | 'mine';
/** One at a time, because everything without equipment is also something you have the equipment for. */
const KIT_FILTERS: { value: KitFilter; label: string; title: string }[] = [
  { value: 'none', label: 'No equipment', title: 'No equipment' },
  { value: 'mine', label: 'My equipment', title: 'Only what I have equipment for' },
];

/** Searchable library grid, shared by the Exercises tab and the add-exercise picker. `map` adds a figure to tap, folded away until it's opened. `startAt` opens with those body parts chosen, and `without` leaves an exercise out. Those in `added` get a green tick and can't be picked again. Your own exercises have an x to delete them. */
export function ExerciseList({ onPick, map, startAt, without, added }: { added?: string[]; map?: boolean; startAt?: BodyPart[]; without?: string; onPick: (e: Exercise, locked: boolean) => void }) {
  const t = useTheme();
  const { width, two } = useLayout();
  const entitlement = useEntitlement();
  const [query, setQuery] = useState('');
  const [kit, setKit] = useState<KitFilter | null>(null);
  const [choosing, setChoosing] = useState(false);
  const profile = useStore((s) => s.profile);
  const custom = useStore((s) => s.customExercises);
  // Any number at once. An exercise shows if it's in one of them, and with none chosen everything shows.
  const [groups, setGroups] = useState<(BodyPart | Special)[]>(startAt ?? []);
  const [mapOpen, setMapOpen] = useState(false);
  // Kept after the question closes, so its text doesn't vanish while it fades out.
  const [chosen, setChosen] = useState<Exercise | null>(null);
  const [asking, setAsking] = useState(false);
  const toggle = (g: BodyPart | Special) => setGroups((now) => (now.includes(g) ? now.filter((x) => x !== g) : [...now, g]));
  const columns = width >= 900 ? 4 : two ? 3 : 2;

  const place = useMemo(() => new Map(EXERCISES.map((e, i) => [e.id, i])), []);
  const index = useMemo(() => exerciseIndex([...custom.filter((c) => !c.deletedAt).map(toExercise), ...EXERCISES].filter((e) => e.id !== without)), [custom, without]);
  const found = useMemo(() => searchExercises(index, query), [index, query]);
  const shown = useMemo(
    () => found.items.filter((e) => (kit !== 'none' || noEquipment(e)) && (kit !== 'mine' || !profile || fits(e, profile)) && (!groups.length || groups.some((g) => inGroup(e, g)))),
    [found, groups, kit, profile],
  );
  const searching = query.trim() !== '';
  // Something we don't have. A search about pain gets advice instead.
  const missing = searching && found.backCare === undefined && (found.close || !found.items.length);
  // Matches that the chosen muscle or equipment filter is hiding.
  const hidden = searching ? found.items.length - shown.length : 0;
  const showHidden = (label: string) => <Button kind="quiet" label={label} onPress={() => { setGroups([]); setKit(null); }} />;

  const chosenLabel = groups.length ? groups.map(labelOf).join(', ') : 'All muscles';

  return (
    <>
      <SearchBox ref={map ? spot('search') : undefined} label="Search exercises" placeholder="Search by name, muscle or equipment" value={query} onChange={setQuery} />
      {/* While you search, the map and unused muscle buttons step aside so results sit right under the box. */}
      {map && !searching && (
        <Card style={styles.map}>
          <Pressable ref={spot('muscles')} accessibilityRole="button" accessibilityLabel={`Tap a muscle, ${chosenLabel}`} accessibilityState={{ expanded: mapOpen }} aria-expanded={mapOpen} onPress={() => setMapOpen(!mapOpen)} style={({ pressed }) => [styles.mapHead, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon name="figure" size={22} color={t.ink} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="strong">Tap a muscle</T>
              <T v="small" tone="muted">{chosenLabel} · {plural(shown.length, 'exercise')}</T>
            </View>
            <Icon name={mapOpen ? 'up' : 'down'} size={20} color={t.muted} />
          </Pressable>
          {mapOpen && <BodyMap levels={Object.fromEntries(groups.filter((g) => !isSpecial(g)).map((g) => [g, 1]))} onToggle={toggle} height={width < 340 ? 168 : width < 380 ? 204 : 236} />}
        </Card>
      )}
      <FilterBar
        label="Filters"
        filters={[
          { key: 'kit', label: KIT_FILTERS.find((k) => k.value === kit)?.label ?? 'Equipment', icon: 'exercises', on: !!kit, onPress: () => setChoosing(true) },
          ...(!searching || groups.length ? [{ key: 'all', label: 'All', on: !groups.length, onPress: () => setGroups([]) }] : []),
          ...(searching ? groups : [...BODY_PARTS, ...(Object.keys(SPECIAL) as Special[])]).map((g) => ({ key: g, label: labelOf(g), on: groups.includes(g), onPress: () => toggle(g) })),
        ]}
      />
      {(groups.includes('backCare') || found.backCare) && <BackCareNote />}
      {missing && <AskForIt kind="exercise" query={query} />}
      {hidden > 0 && !shown.length ? (
        <View style={{ gap: 10, alignItems: 'flex-start' }}>
          <T tone="muted">Nothing matches with the filters you picked.</T>
          {showHidden(`Show ${plural(hidden, 'exercise')} without filters`)}
        </View>
      ) : !shown.length ? (
        <T tone="muted">{kit ? 'Nothing matches. Try another word or body part, or turn off the equipment filter.' : 'Nothing matches. Try another word or body part.'}</T>
      ) : found.close && <T tone="muted">These are the closest.</T>}
      <View style={styles.grid}>
        {shown.map((e) => {
          const locked = isLocked(e, place.get(e.id) ?? 0, entitlement);
          const have = !!added?.includes(e.id);
          return (
            <View key={e.id} style={{ width: `${100 / columns}%`, padding: 6 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}, ${BODY_PART_LABEL[e.bodyPart]}${have ? ', already added' : locked ? ', Premium' : ''}`} accessibilityState={{ disabled: have }} disabled={have} onPress={() => onPick(e, locked)} style={({ pressed }) => [styles.item, { backgroundColor: t.card, borderColor: t.line, opacity: pressed ? 0.8 : 1 }]}>
                <View style={styles.cover}>
                  <Poster exercise={e} compact={!two} />
                </View>
                <View style={{ padding: 12, gap: 3 }}>
                  <T v="strong">{e.name}</T>
                  {have ? <T v="small" style={{ color: ADDED.accent }}>Already added</T> : <T v="small" tone="muted">{BODY_PART_LABEL[e.bodyPart]} · {e.custom ? 'Yours' : e.level}</T>}
                </View>
                {have ? <View style={styles.added}><Icon name="check" size={18} color={ADDED.onAccent} /></View> : locked && <View style={styles.lock}><Icon name="lock" size={16} color={t.text} /></View>}
              </Pressable>
              {/* Beside the card's button, not inside it, so screen readers can reach both. */}
              {e.custom && !have && (
                <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${e.name}`} onPress={() => { setChosen(e); setAsking(true); }} style={({ pressed }) => [styles.delete, { opacity: pressed ? 0.6 : 1 }]}>
                  <View style={styles.deleteBadge}><Icon name="close" size={16} color="#F4F5F7" /></View>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>
      {hidden > 0 && shown.length > 0 && showHidden(`Show ${hidden} more without filters`)}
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
  map: { paddingVertical: 6, gap: 4, backgroundColor: '#000' },
  mapHead: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -6 },
  item: { flex: 1, borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  lock: { position: 'absolute', top: 8, right: 8, padding: 6, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)' },
  added: { position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: ADDED.accent },
  // 44 to tap, with a smaller badge drawn in the corner.
  delete: { position: 'absolute', top: 6, right: 6, width: 44, height: 44, alignItems: 'flex-end', padding: 8 },
  deleteBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  cover: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden', backgroundColor: '#000' },
});
