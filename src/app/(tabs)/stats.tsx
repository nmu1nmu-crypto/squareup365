import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { BarChart } from '@/components/charts';
import { WorkoutRow } from '@/components/workout-row';
import { Bar, Button, Card, Columns, IconButton, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, getExercise } from '@/data/exercises';
import { MONTHS, plural, shortDate, volume, weight } from '@/lib/format';
import { monthBuckets, weekBuckets } from '@/lib/progress';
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
          <Card>
            <T v="strong">Workouts</T>
            <T v="hero" tone="accent">{s.count}</T>
            <T v="small" tone="muted">
              {s.count === 0 ? 'Nothing logged this month.' : s.previousCount === 0 ? `${plural(s.count, 'workout')} logged.` : diff === 0 ? `The same as ${previous}.` : `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than ${previous}${offset === 0 ? ' so far' : ''}.`}
            </T>
            <View accessible accessibilityLabel={`Volume per day. ${s.byDay.filter((d) => d.trained).length} training days this month`} style={{ flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 3 }}>
              {s.byDay.map((d, i) => (
                <View key={i} style={{ flex: 1, borderRadius: 3, height: d.trained ? Math.max(14, (d.volume / peak) * 90) : 4, backgroundColor: d.trained ? t.accent : t.line }} />
              ))}
            </View>
            <Row>
              <T v="label" tone="muted">1</T>
              <T v="label" tone="muted">Volume by day</T>
              <T v="label" tone="muted">{s.byDay.length}</T>
            </Row>
          </Card>
          <Row style={{ alignItems: 'stretch' }}>
            <Card style={{ flex: 1, gap: 4 }}>
              <T v="small" tone="muted">Volume lifted</T>
              <T v="number">{volume(s.volume, unit)}</T>
              {change !== null && <T v="small" tone="soft">{change >= 0 ? '+' : ''}{change}% vs {previous.slice(0, 3)}</T>}
            </Card>
            <Card style={{ flex: 1, gap: 4 }}>
              <T v="small" tone="muted">Best est. 1RM</T>
              <T v="number">{s.bestLift ? weight(s.bestLift.kg, unit) : '–'}</T>
              {s.bestLift && <T v="small" tone="soft">{getExercise(s.bestLift.exerciseId)!.name}</T>}
            </Card>
          </Row>
        </>
        <>
          <Card>
            <T v="strong">Muscles trained most</T>
            {s.parts.length > 0 && (
              <View style={{ backgroundColor: '#000', borderRadius: 14, paddingVertical: 8 }}>
                <BodyMap levels={Object.fromEntries(s.parts.map((p) => [p.part, p.sets / top]))} height={250} />
              </View>
            )}
            {s.parts.length === 0 && <T v="small" tone="muted">Finish a workout to see your balance here.</T>}
            {s.parts.map((p) => (
              <View key={p.part} style={{ gap: 5 }}>
                <Row>
                  <T v="small" tone="text">{BODY_PART_LABEL[p.part]}</T>
                  <T v="small" tone="muted">{p.sets % 1 ? p.sets.toFixed(1) : p.sets} sets</T>
                </Row>
                <Bar fraction={p.sets / top} />
              </View>
            ))}
            {s.parts.length > 0 && <T v="small" tone="muted">Helper muscles count as half a set.</T>}
          </Card>
          <Card>
            <T v="strong">Over time</T>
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
            <LinkRow icon="ruler" title="Body measures" detail="Weight, waist and body fat" onPress={() => router.push('/measures')} />
            <LinkRow icon="trophy" title="Goals and awards" onPress={() => router.push('/goals')} />
          </Card>
          {recent.length > 0 && (
            <Card style={{ gap: 6 }}>
              <T v="strong">Recent workouts</T>
              {recent.map((w) => <WorkoutRow key={w.id} workout={w} />)}
              <Button kind="quiet" label="See all workouts" onPress={() => router.push('/history')} />
            </Card>
          )}
        </>
      </Columns>
    </Screen>
  );
}
