import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { BarChart, Dashes, DashRing, Numbers } from '@/components/charts';
import { WorkoutRow } from '@/components/workout-row';
import { Card, Columns, IconButton, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, getExercise } from '@/data/exercises';
import { MONTHS, plural, shortDate, volume, volumeShort, weight } from '@/lib/format';
import { monthBuckets, monthTotals, weekBuckets } from '@/lib/progress';
import { goalsOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { finished, monthStats } from '@/lib/training';

export default function Stats() {
  const t = useTheme();
  const unit = useStore((s) => s.profile!.unit);
  const workouts = useStore((s) => s.workouts);
  const today = new Date();
  const [offset, setOffset] = useState(0);
  const [range, setRange] = useState<'weeks' | 'months'>('weeks');
  const [measure, setMeasure] = useState<'volume' | 'minutes' | 'count'>('volume');
  const buckets = range === 'weeks' ? weekBuckets(workouts) : monthBuckets(workouts);
  const shown = new Date(today.getFullYear(), today.getMonth() - offset, 1);
  const s = monthStats(workouts, shown.getFullYear(), shown.getMonth());
  const totals = monthTotals(workouts, shown.getFullYear(), shown.getMonth());
  const goal = useStore((x) => goalsOf(x.profile!).month);
  const previous = MONTHS[(shown.getMonth() + 11) % 12];
  const peak = Math.max(1, ...s.byDay.map((d) => d.volume));
  const top = s.parts[0]?.sets ?? 1;
  const diff = s.count - s.previousCount;
  const change = s.previousVolume > 0 && offset > 0 ? Math.round((s.volume / s.previousVolume - 1) * 100) : null;
  const recent = finished(workouts).slice(0, 3);

  return (
    <Screen tab>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="small" tone="muted">{shown.getFullYear()}</T>
          <T v="title" header>{MONTHS[shown.getMonth()]}</T>
        </View>
        <IconButton icon="back" label="Previous month" onPress={() => setOffset(offset + 1)} />
        {offset > 0 && <IconButton icon="chevron" label="Next month" onPress={() => setOffset(offset - 1)} />}
      </Row>
      <Columns>
        <>
          <Card style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-around', gap: 18 }}>
            <View accessible accessibilityLabel={`${plural(s.count, 'workout')} this month. Goal ${goal}`}>
              <DashRing size={132} fraction={s.count / goal} dashes={24} stroke={7} round color={t.accent} track={t.raised}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <T v="hero" style={{ fontSize: 38, lineHeight: 42 }}>{s.count}</T>
                  <T v="number" tone="muted">/{goal}</T>
                </View>
                <T v="label" tone="body">workouts</T>
              </DashRing>
            </View>
            <Numbers items={[['Sets', `${totals.sets}`], ['Volume', volumeShort(s.volume, unit)], ['Time', totals.minutes < 60 ? `${totals.minutes} min` : `${Math.round(totals.minutes / 60)} h`], ['Bests', `${totals.bests}`]]} />
            <T v="small" tone="muted" style={{ width: '100%' }}>
              {s.count === 0 ? 'Nothing logged this month.' : s.previousCount === 0 ? `${plural(s.count, 'workout')} logged.` : diff === 0 ? `The same as ${previous}.` : `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than ${previous}${offset === 0 ? ' so far' : ''}.`}
            </T>
          </Card>
          <Card>
            <Row>
              <T v="heading" header>Volume by day</T>
              {change !== null && <T v="small" tone="soft">{change >= 0 ? '+' : ''}{change}% vs {previous.slice(0, 3)}</T>}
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
          <Card style={{ paddingVertical: 6, gap: 4 }}>
            <LinkRow icon="stats" title="Weekly summary" onPress={() => router.push('/week')} />
            <LinkRow icon="today" title="All workouts" onPress={() => router.push('/history')} />
          </Card>
          {recent.length > 0 && (
            <Card style={{ gap: 6 }}>
              <T v="heading" header>Recent workouts</T>
              {recent.map((w) => <WorkoutRow key={w.id} workout={w} />)}
            </Card>
          )}
        </>
      </Columns>
    </Screen>
  );
}
