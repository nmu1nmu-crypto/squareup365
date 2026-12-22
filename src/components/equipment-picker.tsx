import { View } from 'react-native';
import { EQUIPMENT, type Kit } from '@/data/equipment';
import type { Place } from '@/data/exercises';
import { toUnit } from '@/lib/format';
import { kitFor } from '@/lib/setup';
import type { Profile, Unit } from '@/lib/types';
import { Picks, Row, Switchy, T } from './ui';

type Value = Pick<Profile, 'equipment' | 'dumbbells'>;
const LB = 2.2046226218;
const RACK: Record<Unit, number[]> = {
  kg: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40],
  lb: [3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90],
};
const same = (a: number, b: number) => Math.abs(a - b) < 0.1;

/** What you have at one place, and which dumbbells. Weights are kept in kg whichever unit is showing. */
export function EquipmentPicker({ place, unit, value, onChange }: { place: Place; unit: Unit; value: Value; onChange: (v: Value) => void }) {
  const kit = kitFor({ place, equipment: value.equipment });
  const owned = value.dumbbells?.[place] ?? [];
  const setKit = (next: Kit[]) => onChange({ ...value, equipment: { ...value.equipment, [place]: next } });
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
      <Picks label="Equipment" options={EQUIPMENT.map((e) => ({ value: e.id, label: e.label }))} chosen={kit} onToggle={(k) => setKit(kit.includes(k) ? kit.filter((x) => x !== k) : [...kit, k])} />
      {kit.includes('dumbbells') && (
        <>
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
        </>
      )}
    </View>
  );
}
