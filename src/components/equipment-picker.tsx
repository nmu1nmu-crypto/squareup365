import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { EQUIPMENT_GROUPS, kitLabel, type Kit } from '@/data/equipment';
import { EQUIPMENT_PICTURE } from '@/data/equipment-pictures';
import { EXERCISES, type Place } from '@/data/exercises';
import { plural, toUnit } from '@/lib/format';
import { useLayout } from '@/lib/hooks';
import { bestAddition, fits, hasExercises, kitFor } from '@/lib/setup';
import { useTheme } from '@/lib/theme';
import type { Profile, Unit } from '@/lib/types';
import { Icon } from './icon';
import { Button, Picks, Row, Switchy, T } from './ui';

type Value = Pick<Profile, 'equipment' | 'dumbbells'>;
const LB = 2.2046226218;
const RACK: Record<Unit, number[]> = {
  kg: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40],
  lb: [3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90],
};
const same = (a: number, b: number) => Math.abs(a - b) < 0.1;

/** What you have at one place, as pictures, and which dumbbells. Weights are kept in kg whichever unit is showing. */
export function EquipmentPicker({ place, unit, value, onChange }: { place: Place; unit: Unit; value: Value; onChange: (v: Value) => void }) {
  const t = useTheme();
  const [query, setQuery] = useState('');
  const kit = kitFor({ place, equipment: value.equipment });
  const setKit = (next: Kit[]) => onChange({ ...value, equipment: { ...value.equipment, [place]: next } });
  const q = query.trim().toLowerCase();
  const groups = EQUIPMENT_GROUPS.map((g) => ({ title: g.title, items: g.items.filter((i) => `${i.label} ${g.title}`.toLowerCase().includes(q)).map((i): Kit => i.id) })).filter((g) => g.items.length);

  return (
    <View style={{ gap: 14 }}>
      <View style={[styles.search, { backgroundColor: t.inset, borderColor: t.line }]}>
        <Icon name="search" size={18} color={t.muted} />
        <TextInput accessibilityLabel="Search equipment" value={query} onChangeText={setQuery} placeholder="Search equipment" placeholderTextColor={t.muted} autoCorrect={false} style={{ flex: 1, height: 46, fontSize: 16, color: t.text }} />
      </View>
      {!groups.length && <T>Nothing matches that. Try a shorter word.</T>}
      {groups.map((g) => {
        const all = g.items.every((k) => kit.includes(k));
        return (
          <View key={g.title} style={{ gap: 8 }}>
            <Row>
              <T v="heading" header style={{ flex: 1, fontSize: 19 }}>{g.title}</T>
              <Pressable accessibilityRole="button" accessibilityLabel={`${all ? 'Clear' : 'Pick'} all ${g.title.toLowerCase()}`} onPress={() => setKit(all ? kit.filter((k) => !g.items.includes(k)) : [...new Set([...kit, ...g.items])])} style={{ minHeight: 44, justifyContent: 'center' }}>
                <T v="strong" tone="accent" style={{ fontSize: 14 }}>{all ? 'Clear all' : 'Pick all'}</T>
              </Pressable>
            </Row>
            <Tiles items={g.items} kit={kit} onToggle={(k) => setKit(kit.includes(k) ? kit.filter((x) => x !== k) : [...kit, k])} />
          </View>
        );
      })}
      {kit.includes('dumbbells') && !q && <Dumbbells place={place} unit={unit} value={value} onChange={onChange} />}
    </View>
  );
}

function Tiles({ items, kit, onToggle }: { items: Kit[]; kit: Kit[]; onToggle: (k: Kit) => void }) {
  const t = useTheme();
  const { width } = useLayout();
  const across = width >= 900 ? 6 : width >= 600 ? 5 : 3;
  return (
    <View style={styles.tiles}>
      {items.map((k) => {
        const on = kit.includes(k);
        return (
          <Pressable key={k} accessibilityRole="checkbox" accessibilityLabel={kitLabel(k)} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onToggle(k)} style={{ width: `${100 / across}%`, padding: 5, gap: 6 }}>
            <View style={[styles.tile, { backgroundColor: on ? t.accent : '#4A505C' }]}>
              <Image source={EQUIPMENT_PICTURE[k]} contentFit="contain" style={{ flex: 1, opacity: on ? 1 : 0.8 }} accessible={false} />
              {on && <View style={[styles.tick, { backgroundColor: t.onAccent }]}><Icon name="check" size={14} color={t.accent} /></View>}
            </View>
            <T v="small" tone={on ? 'text' : 'muted'} style={{ textAlign: 'center', lineHeight: 17, fontWeight: on ? '600' : '400' }}>{kitLabel(k)}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** How far the chosen equipment goes, and the one piece that would add the most. */
export function EquipmentSummary({ place, value, onChange }: { place: Place; value: Value; onChange: (v: Value) => void }) {
  const t = useTheme();
  const setup = { place, equipment: value.equipment };
  const kit = kitFor(setup);
  const usable = EXERCISES.filter((e) => fits(e, setup)).length;
  const waiting = kit.filter((k) => !hasExercises(k)).length;
  const best = bestAddition(setup);
  return (
    <View style={{ gap: 10 }}>
      {best && (
        <View style={[styles.tip, { backgroundColor: t.card, borderColor: t.line }]}>
          <View style={[styles.tipArt, { backgroundColor: '#4A505C' }]}><Image source={EQUIPMENT_PICTURE[best.kit]} contentFit="contain" style={{ flex: 1 }} accessible={false} /></View>
          <T v="small" style={{ flex: 1 }}><T v="strong" style={{ fontSize: 14 }}>{kitLabel(best.kit)}</T> would add {best.adds.length === 1 ? `one exercise: ${best.adds[0].name.toLowerCase()}` : plural(best.adds.length, 'exercise')}.</T>
          <Button kind="quiet" label="Add" onPress={() => onChange({ ...value, equipment: { ...value.equipment, [place]: [...kit, best.kit] } })} style={{ minHeight: 44, paddingHorizontal: 14, paddingVertical: 8 }} />
        </View>
      )}
      <T v="small" tone="muted">
        {kit.length} picked. {usable} of {EXERCISES.length} exercises fit.{waiting > 0 && ` We don’t have exercises for ${waiting} of these yet, but we’ll remember them.`}
      </T>
    </View>
  );
}

function Dumbbells({ place, unit, value, onChange }: { place: Place; unit: Unit; value: Value; onChange: (v: Value) => void }) {
  const owned = value.dumbbells?.[place] ?? [];
  const setOwned = (next: number[]) => onChange({ ...value, dumbbells: { ...value.dumbbells, [place]: next } });
  const options = RACK[unit].map((w) => ({ value: w, label: String(w) }));
  // Weights saved in the other unit rarely land on a round number here, so show them too.
  for (const kg of owned) {
    const shown = Math.round(toUnit(kg, unit) * 10) / 10;
    if (!options.some((o) => same(o.value, shown))) options.push({ value: shown, label: String(shown) });
  }
  options.sort((a, b) => a.value - b.value);
  const chosen = options.map((o) => o.value).filter((w) => owned.some((kg) => same(toUnit(kg, unit), w)));

  return (
    <View style={{ gap: 14 }}>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="strong">Only some weights</T>
          <T v="small" tone="muted">{owned.length ? `Tap every dumbbell you have, in ${unit}.` : 'Off means a full rack, so any weight can be suggested.'}</T>
        </View>
        <Switchy label="Only some weights" value={owned.length > 0} onChange={(on) => setOwned(on ? (unit === 'kg' ? [4, 6, 8, 10] : [10, 15, 20, 25].map((w) => w / LB)) : [])} />
      </Row>
      {owned.length > 0 && (
        <Picks
          label={`Dumbbells in ${unit}`}
          options={options}
          chosen={chosen}
          onToggle={(w) => {
            const rest = owned.filter((kg) => !same(toUnit(kg, unit), w));
            // Turning off the last one would mean a full rack, so keep at least one.
            if (rest.length < owned.length) return void (rest.length && setOwned(rest));
            setOwned([...owned, unit === 'kg' ? w : w / LB]);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', margin: -5 },
  tile: { aspectRatio: 1, borderRadius: 20, padding: 5, overflow: 'hidden' },
  tick: { position: 'absolute', right: 6, top: 6, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 1, padding: 10 },
  tipArt: { width: 50, height: 50, borderRadius: 12, padding: 3 },
});
