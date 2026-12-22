import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { BarChart, Dashes } from '@/components/charts';
import { Card, Columns, IconButton, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, getExercise } from '@/data/exercises';
import { hours, MONTHS, plural, shortDate, volume, volumeShort, weight } from '@/lib/format';
import { useWorkoutsStats } from '@/lib/health-sync';
import { effortOf, monthBuckets, monthTotals, monthWorkouts, weekBuckets } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { monthStats } from '@/lib/training';

export default function Month() {
  const t = useTheme();
  const unit = useStore((s) => s.profile!.unit);
  const workouts = useStore((s) => s.workouts);
  // Months counted from year 0, so stepping back never has to think about new year.
  const [newest] = useState(() => new Date().getFullYear() * 12 + new Date().getMonth());
  const [offset, setOffset] = useState(0);
  const [range, setRange] = useState<'weeks' | 'months'>('weeks');
  const [measure, setMeasure] = useState<'volume' | 'minutes' | 'count'>('volume');
  const buckets = range === 'weeks' ? weekBuckets(workouts) : monthBuckets(workouts);
  const year = Math.floor((newest - offset) / 12);
  const month = (newest - offset) % 12;
  const s = monthStats(workouts, year, month);
  const totals = monthTotals(workouts, year, month);
  const before = monthTotals(workouts, year, month - 1);
  const current = useMemo(() => monthWorkouts(workouts, year, month), [workouts, year, month]);
  const previous = useMemo(() => monthWorkouts(workouts, year, month - 1), [workouts, year, month]);
  const stats = useWorkoutsStats(useMemo(() => [...current, ...previous], [current, previous]));
  const effort = effortOf(current, stats);
  const effortBefore = effortOf(previous, stats);
  const last = MONTHS[(month + 11) % 12];
  const beats = (v: number | null) => (v === null ? 'Not measured' : `${Math.round(v)} bpm`);
  const burned = (v: number | null) => (v === null ? 'Not measured' : `${Math.round(v).toLocaleString('en-GB')} kcal`);
  const tiles: [label: string, value: string, before: string, color: string][] = [
    ['Workouts', `${s.count}`, `${s.previousCount}`, t.data[0]],
    ['Time', hours(totals.minutes), hours(before.minutes), t.data[1]],
    ['Volume', volumeShort(s.volume, unit), volumeShort(s.previousVolume, unit), t.data[2]],
    ['New bests', `${totals.bests}`, `${before.bests}`, t.data[0]],
  ];
  // Left out altogether when nothing was measured, so nobody sees a heart rate of zero.
  if (effort.bpm !== null || effortBefore.bpm !== null) tiles.push(['Average heart rate', beats(effort.bpm), beats(effortBefore.bpm), t.data[3]]);
  if (effort.kcal !== null || effortBefore.kcal !== null) tiles.push(['Active calories', burned(effort.kcal), burned(effortBefore.kcal), t.data[3]]);
  const peak = Math.max(1, ...s.byDay.map((d) => d.volume));
  const top = s.parts[0]?.sets ?? 1;
  const change = s.previousVolume > 0 && offset > 0 ? Math.round((s.volume / s.previousVolume - 1) * 100) : null;

  return (
    <Screen>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="small" tone="muted">{year}{offset === 0 ? ', so far' : ''}</T>
          <T v="title" header>{MONTHS[month]}</T>
        </View>
        <IconButton icon="back" label="Previous month" onPress={() => setOffset(offset + 1)} />
        <IconButton icon="chevron" label="Next month" disabled={offset === 0} onPress={() => setOffset(offset - 1)} />
      </Row>
      <Columns>
        <>
          <View style={styles.tiles}>
            {tiles.map(([label, value, was, color]) => (
              <Card key={label} style={styles.tile}>
                <T v="small">{label}</T>
                <T v="number" numberOfLines={1} style={{ color }}>{value}</T>
                <T v="small" tone="muted">{last}: {was}</T>
              </Card>
            ))}
          </View>
          {tiles.length > 4 && <T v="small" tone="muted">Heart rate and calories were measured by your watch or strap, from Apple Health. They stay on this device.</T>}
          <Card>
            <Row>
              <T v="heading" header>Volume by day</T>
              {change !== null && <T v="small" tone="soft">{change >= 0 ? '+' : ''}{change}% vs {last.slice(0, 3)}</T>}
            </Row>
            <View accessible accessibilityLabel={`Volume by day. ${s.byDay.filter((d) => d.trained).length} training days this month`} style={{ flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 3 }}>
              {s.byDay.map((d, i) => (
                <View key={i} style={{ flex: 1, borderRadius: 3, height: d.trained ? Math.max(14, (d.volume / peak) * 90) : 4, backgroundColor: d.trained ? t.accent : t.raised }} />
              ))}
            </View>
            <Row>
              {[1, 8, 15, 22, s.byDay.length].map((d) => <T key={d} v="label" tone="muted">{d}</T>)}
            </Row>
            {s.bestLift && (
              <Row style={{ borderTopWidth: 1, borderColor: t.line, paddingTop: 12 }}>
                <View style={{ flex: 1 }}>
                  <T v="small" tone="muted">Best est. 1RM</T>
                  <T v="strong">{getExercise(s.bestLift.exerciseId)!.name}</T>
                </View>
                <T v="number" tone="accent">{weight(s.bestLift.kg, unit)}</T>
              </Row>
            )}
          </Card>
        </>
        <>
          <Card style={{ backgroundColor: '#000' }}>
            <T v="heading" header>Muscles trained most</T>
            {s.parts.length > 0 ? <BodyMap levels={Object.fromEntries(s.parts.map((p) => [p.part, p.sets / top]))} height={250} /> : <T v="small" tone="muted">Finish a workout to see your balance here.</T>}
            {s.parts.map((p) => (
              <View key={p.part} accessible accessibilityLabel={`${BODY_PART_LABEL[p.part]}, ${p.sets} sets`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <T v="small" tone="text" style={{ width: 72 }}>{BODY_PART_LABEL[p.part]}</T>
                <Dashes fraction={p.sets / top} />
                <T v="small" style={{ width: 34, textAlign: 'right' }}>{p.sets % 1 ? p.sets.toFixed(1) : p.sets}</T>
              </View>
            ))}
            {s.parts.length > 0 && <T v="small" tone="muted">Sets this month. Helper muscles count as half a set.</T>}
          </Card>
          <Card>
            <T v="heading" header>Over time</T>
            <Segmented label="Range" value={range} onChange={setRange} options={[{ value: 'weeks', label: '12 weeks' }, { value: 'months', label: '12 months' }]} />
            <Segmented label="Measure" value={measure} onChange={setMeasure} options={[{ value: 'volume', label: 'Volume' }, { value: 'minutes', label: 'Time' }, { value: 'count', label: 'Workouts' }]} />
            <BarChart
              key={range}
              label="Training over time"
              bars={buckets.map((b) => ({ key: b.from, value: b[measure], short: range === 'weeks' ? shortDate(b.from).slice(4) : MONTHS[new Date(b.from).getMonth()].slice(0, 3) }))}
              summary={(i) => {
                const b = buckets[i];
                const when = range === 'weeks' ? `Week of ${shortDate(b.from).slice(4)}` : MONTHS[new Date(b.from).getMonth()];
                return `${when}: ${measure === 'volume' ? volume(b.volume, unit) : measure === 'minutes' ? plural(b.minutes, 'minute') : plural(b.count, 'workout')}`;
              }}
            />
          </Card>
        </>
      </Columns>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', padding: 14, gap: 2, borderRadius: 20 },
});
