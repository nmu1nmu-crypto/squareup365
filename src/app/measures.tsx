import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { TrendChart } from '@/components/charts';
import { Button, Card, Columns, Field, IconButton, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import { fromUnit, shortDate, toUnit } from '@/lib/format';
import { healthAvailable } from '@/lib/health';
import { useNow } from '@/lib/hooks';
import { liveMeasures } from '@/lib/progress';
import { useStore } from '@/lib/store';

type Kind = 'kg' | 'waistCm' | 'bodyFat';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'kg', label: 'Weight' },
  { value: 'waistCm', label: 'Waist' },
  { value: 'bodyFat', label: 'Body fat' },
];
const IN = 2.54;
/** Sensible limits, so a slipped decimal point doesn't ruin the chart. */
const LIMITS: Record<Kind, [number, number]> = { kg: [20, 400], waistCm: [30, 250], bodyFat: [2, 75] };

const parse = (text: string) => {
  const n = Number(text.replace(',', '.'));
  return text.trim() && Number.isFinite(n) ? n : undefined;
};

export default function Measures() {
  const unit = useStore((s) => s.profile!.unit);
  const all = useStore((s) => s.measures);
  const health = useStore((s) => s.health);
  const { addMeasure, deleteMeasure } = useStore.getState();
  const [kind, setKind] = useState<Kind>('kg');
  const [draft, setDraft] = useState<Record<Kind, string>>({ kg: '', waistCm: '', bodyFat: '' });
  const [error, setError] = useState<string | null>(null);

  const suffix: Record<Kind, string> = { kg: unit, waistCm: unit === 'kg' ? 'cm' : 'in', bodyFat: '%' };
  const show = (k: Kind, v: number) => {
    const n = k === 'kg' ? toUnit(v, unit) : k === 'waistCm' && unit === 'lb' ? v / IN : v;
    return `${Math.round(n * 10) / 10}${k === 'bodyFat' ? '%' : ` ${suffix[k]}`}`;
  };
  const list = liveMeasures(all);
  const points = list.flatMap((m) => (m[kind] === undefined ? [] : [{ at: m.at, value: m[kind]! }]));

  // One point a day: the latest entry.
  const daily = points.filter((p, i) => new Date(p.at).toDateString() !== (points[i + 1] && new Date(points[i + 1].at).toDateString()));

  const now = useNow(60_000);
  const save = () => {
    const kg = parse(draft.kg);
    const waist = parse(draft.waistCm);
    const values: Partial<Record<Kind, number>> = {
      kg: kg === undefined ? undefined : fromUnit(kg, unit),
      waistCm: waist === undefined ? undefined : unit === 'lb' ? waist * IN : waist,
      bodyFat: parse(draft.bodyFat),
    };
    const bad = KINDS.find((k) => {
      const v = values[k.value];
      return draft[k.value].trim() !== '' && (v === undefined || v < LIMITS[k.value][0] || v > LIMITS[k.value][1]);
    });
    if (bad) return setError(`Check the ${bad.label.toLowerCase()}. It doesn’t look right.`);
    addMeasure({ at: now, ...Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)) });
    setDraft({ kg: '', waistCm: '', bodyFat: '' });
    setError(null);
  };

  return (
    <Screen>
      <Columns>
        <>
          <Card>
            <T v="heading" header>Add today</T>
            <T v="small" tone="muted">Fill in any you like.</T>
            {KINDS.map((k) => (
              <Row key={k.value}>
                <T style={{ flex: 1 }}>{k.label} ({suffix[k.value]})</T>
                <Field label={`${k.label} in ${suffix[k.value]}`} inputMode="decimal" maxLength={6} returnKeyType="done" value={draft[k.value]} onChangeText={(v) => setDraft({ ...draft, [k.value]: v })} style={{ width: 120 }} />
              </Row>
            ))}
            {error && <T v="small" tone="soft">{error}</T>}
            <Button label="Save" disabled={!Object.values(draft).some((v) => v.trim())} onPress={save} />
          </Card>
          {healthAvailable() && !health && (
            <Card style={{ paddingVertical: 6 }}>
              <LinkRow icon="heart" title="Bring weight in from Apple Health" detail="Turn it on in Profile" onPress={() => router.navigate('/profile')} />
            </Card>
          )}
        </>
        <>
          <Segmented label="Measurement" options={KINDS} value={kind} onChange={setKind} />
          <Card>
            {points.length ? <TrendChart key={kind} points={daily} format={(v) => show(kind, v)} label={KINDS.find((k) => k.value === kind)!.label} /> : <T v="small" tone="muted">Your {KINDS.find((k) => k.value === kind)!.label.toLowerCase()} chart starts with your first entry.</T>}
          </Card>
          {list.length > 0 && (
            <Card style={{ gap: 6 }}>
              <T v="strong">Entries</T>
              {[...list].reverse().slice(0, 30).map((m) => (
                <Row key={m.id} style={{ minHeight: 48 }}>
                  <View style={{ flex: 1 }}>
                    <T v="strong">{KINDS.filter((k) => m[k.value] !== undefined).map((k) => show(k.value, m[k.value]!)).join(' · ')}</T>
                    <T v="small" tone="muted">{shortDate(m.at)}{m.fromHealth ? ' · Apple Health' : ''}</T>
                  </View>
                  <IconButton icon="trash" label={`Delete entry from ${shortDate(m.at)}`} onPress={() => deleteMeasure(m.id)} />
                </Row>
              ))}
            </Card>
          )}
        </>
      </Columns>
    </Screen>
  );
}
