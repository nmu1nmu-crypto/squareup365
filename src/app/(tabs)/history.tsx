import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ring, WeekBars } from '@/components/charts';
import { HealthMore } from '@/components/health-more';
import { WorkoutRow } from '@/components/workout-row';
import { SwipeList } from '@/components/swipe-row';
import { Card, Columns, IconButton, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import type { WorkoutStats } from '@/lib/health';
import { hours, MONTHS, plural, shortDate, volumeShort } from '@/lib/format';
import { useWorkoutsStats } from '@/lib/health-sync';
import { useLayout, useNow } from '@/lib/hooks';
import { addWeeks, awards, byDay, effortOf, goalProgress, minutesOf } from '@/lib/progress';
import { goalsOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { finished, weekStart, workoutVolume } from '@/lib/training';
import type { Workout } from '@/lib/types';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
type Measure = 'count' | 'minutes' | 'volume' | 'heart' | 'calories';

export default function History() {
  const workouts = useStore((s) => s.workouts);
  const profile = useStore((s) => s.profile)!;
  const now = useNow(60_000);
  const { two, wide } = useLayout();
  // Two narrow columns, as on an open foldable, need smaller rings.
  const narrow = two && !wide;
  const [week, setWeek] = useState<number | null>(null);
  const done = useMemo(() => finished(workouts), [workouts]);
  const thisWeek = weekStart(now).getTime();
  // Early in the week there is nothing to see yet, so last week shows until you train or pick a week.
  const from = week ?? (done[0] && done[0].finishedAt! < thisWeek && done[0].finishedAt! >= addWeeks(thisWeek, -1) ? addWeeks(thisWeek, -1) : thisWeek);
  // The newest workouts decide whether heart rate is offered at all, so it doesn't come and go between weeks.
  const measured = useMemo(() => done.filter((w, i) => i < 30 || (w.finishedAt! >= from && w.finishedAt! < addWeeks(from, 1))), [done, from]);
  const stats = useWorkoutsStats(measured);
  const earned = awards(workouts, goalsOf(profile).week);

  return (
    <Screen tab header={<T v="title" header>History</T>}>
      <Columns>
        <>
          <WeekCard from={from} thisWeek={thisWeek} oldest={done.length ? weekStart(done[done.length - 1].finishedAt!).getTime() : thisWeek} workouts={workouts} stats={stats} onWeek={setWeek} />
          <HealthMore text="Share heart rate and calories to see them here when you train with a watch." />
          <Calendar workouts={workouts} stats={stats} now={now} />
        </>
        <>
          <Card>
            <Row>
              <T v="heading" header>Goals</T>
              <Pressable accessibilityRole="button" accessibilityLabel="Edit goals" hitSlop={10} onPress={() => router.push('/goals')}>
                <T v="strong" tone="accent">Edit</T>
              </Pressable>
            </Row>
            <Row style={{ justifyContent: 'space-around' }}>
              {goalProgress(workouts, profile, now).map((g) => <Ring key={g.key} done={g.done} target={g.target} label={g.label} size={narrow ? 66 : undefined} />)}
            </Row>
          </Card>
          <Card style={{ paddingVertical: 6, gap: 4 }}>
            <LinkRow icon="stats" title="Monthly summary" value={MONTHS[new Date(now).getMonth()]} onPress={() => router.push('/month')} />
            <LinkRow icon="history" title="Weekly summary" onPress={() => router.push('/week')} />
            <LinkRow icon="today" title="All workouts" value={`${done.length}`} onPress={() => router.push('/workouts')} />
            <LinkRow icon="trophy" title="Awards" value={`${earned.filter((a) => a.earnedAt).length} of ${earned.length}`} onPress={() => router.push('/goals')} />
            <LinkRow icon="ruler" title="Body measures" onPress={() => router.push('/measures')} />
          </Card>
        </>
      </Columns>
    </Screen>
  );
}

function WeekCard({ from, thisWeek, oldest, workouts, stats, onWeek }: { from: number; thisWeek: number; oldest: number; workouts: Workout[]; stats: ReadonlyMap<string, WorkoutStats>; onWeek: (from: number) => void }) {
  const t = useTheme();
  const unit = useStore((s) => s.profile!.unit);
  const [picked, setPicked] = useState<Measure>('count');
  const days = byDay(workouts, from, 7);
  const total = days.flat();
  const minutes = (l: Workout[]) => Math.round(l.reduce((n, w) => n + minutesOf(w), 0));
  const lifted = (l: Workout[]) => l.reduce((n, w) => n + workoutVolume(w), 0);
  const effort = effortOf(total, stats);

  const all: Record<Measure, { label: string; color: string; of: (l: Workout[]) => number; text: (v: number) => string; total: string; detail: string }> = {
    count: { label: 'Workouts', color: t.data[0], of: (l) => l.length, text: String, total: `${total.length}`, detail: total.length === 1 ? 'workout' : 'workouts' },
    minutes: { label: 'Time', color: t.data[1], of: minutes, text: String, total: hours(minutes(total)), detail: 'training' },
    volume: { label: 'Volume', color: t.data[2], of: lifted, text: (v) => volumeShort(v, unit).replace(/ ?lb$/, ''), total: volumeShort(lifted(total), unit), detail: 'lifted' },
    heart: { label: 'Heart', color: t.data[3], of: (l) => Math.round(effortOf(l, stats).bpm ?? 0), text: String, total: effort.bpm ? `${Math.round(effort.bpm)} bpm` : 'Not measured', detail: effort.bpm ? 'average heart rate' : '' },
    calories: { label: 'Calories', color: t.data[3], of: (l) => Math.round(effortOf(l, stats).kcal ?? 0), text: String, total: effort.kcal ? `${Math.round(effort.kcal).toLocaleString('en-GB')} kcal` : 'Not measured', detail: effort.kcal ? 'active calories' : '' },
  };
  const offered: Measure[] = ['count', 'minutes', 'volume'];
  if (stats.size) offered.push('heart');
  if ([...stats.values()].some((s) => s.kcal !== null)) offered.push('calories');
  const measure = offered.includes(picked) ? picked : 'count';
  const m = all[measure];
  const ago = Math.round((thisWeek - from) / (7 * 86_400_000));
  const name = ago === 0 ? 'This week' : ago === 1 ? 'Last week' : `${ago} weeks ago`;
  const last = new Date(from);
  last.setDate(last.getDate() + 6);

  return (
    <Card>
      <Row>
        <IconButton icon="back" label="Week before" disabled={from <= oldest} onPress={() => onWeek(addWeeks(from, -1))} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="strong" header>{name}</T>
          <T v="small" tone="muted">{shortDate(from).slice(4)} to {shortDate(last.getTime()).slice(4)}</T>
        </View>
        <IconButton icon="chevron" label="Week after" disabled={from >= thisWeek} onPress={() => onWeek(addWeeks(from, 1))} />
      </Row>
      <Segmented label="Show" tight value={measure} onChange={setPicked} options={offered.map((value) => ({ value, label: all[value].label }))} />
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <T v="title" style={{ color: m.color }}>{m.total}</T>
        <T v="small">{m.detail}</T>
      </View>
      <WeekBars label={`${m.label} by day`} color={m.color} days={days.map((l, i) => ({ day: DAY_NAMES[i], value: m.of(l), text: m.text(m.of(l)) }))} />
      {(measure === 'heart' || measure === 'calories') && <T v="small" tone="muted">Measured by your watch or strap, from Apple Health. It stays on this device.</T>}
    </Card>
  );
}

/** A month of days. A day you trained shows its workouts underneath. */
function Calendar({ workouts, stats, now }: { workouts: Workout[]; stats: ReadonlyMap<string, WorkoutStats>; now: number }) {
  const t = useTheme();
  const [back, setBack] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const today = new Date(now);
  const first = new Date(today.getFullYear(), today.getMonth() - back, 1);
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const days = byDay(workouts, first.getTime(), length);
  const newest = days.findLastIndex((l) => l.length > 0);
  // The picked day can lose its workout, if that was deleted.
  const shown = picked !== null && days[picked]?.length ? picked : newest;
  const move = (by: number) => {
    setBack(back + by);
    setPicked(null);
  };
  const blanks = (first.getDay() + 6) % 7;
  const cells = [...Array<null>(blanks).fill(null), ...days.map((_, i) => i)];
  while (cells.length % 7) cells.push(null);

  return (
    <Card>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="heading" header>{MONTHS[first.getMonth()]}{first.getFullYear() === today.getFullYear() ? '' : ` ${first.getFullYear()}`}</T>
          <T v="small" tone="muted">{plural(days.flat().length, 'workout')}</T>
        </View>
        <IconButton icon="back" label="Month before" onPress={() => move(1)} />
        <IconButton icon="chevron" label="Month after" disabled={back === 0} onPress={() => move(-1)} />
      </Row>
      <View style={{ marginHorizontal: -6 }}>
        <View style={{ flexDirection: 'row' }} aria-hidden importantForAccessibility="no-hide-descendants">
          {DAY_NAMES.map((d) => <T key={d} v="label" tone="muted" style={{ flex: 1, textAlign: 'center' }}>{d[0]}</T>)}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {cells.slice(r * 7, r * 7 + 7).map((i, c) => {
              if (i === null) return <View key={c} style={{ flex: 1 }} />;
              const trained = days[i].length > 0;
              const isToday = back === 0 && i + 1 === today.getDate();
              const later = back === 0 && i + 1 > today.getDate();
              return (
                <Pressable
                  key={c}
                  accessibilityRole={trained ? 'button' : 'text'}
                  accessibilityLabel={`${i + 1} ${MONTHS[first.getMonth()]}${isToday ? ', today' : ''}${trained ? `, ${plural(days[i].length, 'workout')}` : ''}`}
                  accessibilityState={{ selected: trained && i === shown }}
                  disabled={!trained}
                  onPress={() => setPicked(i)}
                  style={styles.cell}>
                  <View style={[styles.day, { backgroundColor: trained ? t.accent : 'transparent', borderColor: trained && i === shown ? t.text : isToday ? t.accent : 'transparent' }]}>
                    <T v={trained ? 'strong' : 'body'} tone={trained ? 'onAccent' : later ? 'muted' : 'body'}>{i + 1}</T>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ borderTopWidth: 1, borderColor: t.line, paddingTop: 6 }}>
        {shown < 0 ? <T v="small" tone="muted" style={{ paddingTop: 6 }}>Workouts you finish show up here.</T> : <SwipeList>{days[shown].map((w) => <WorkoutRow key={w.id} workout={w} bpm={stats.get(w.id)?.average} />)}</SwipeList>}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1 },
  day: { width: '100%', maxWidth: 38, height: 38, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
