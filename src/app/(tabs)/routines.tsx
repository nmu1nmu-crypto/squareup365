import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Icon } from '@/components/icon';
import { NewRoutineSheet } from '@/components/new-routine-sheet';
import { Sheet, SheetRow } from '@/components/sheet';
import { Button, Card, Columns, IconButton, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import { ChangeDaySheet, UseRoutineSheet } from '@/components/week-sheets';
import { READY_ROUTINES, type ReadyGroup, type ReadyRoutine } from '@/data/routines';
import { shortDate } from '@/lib/format';
import { useLayout, useNow } from '@/lib/hooks';
import { WEEKDAYS } from '@/lib/options';
import { copyOf, infoOf, nameOf, sourceOf } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { partLevels } from '@/lib/trainer';
import type { Routine } from '@/lib/types';
import { progressOf, thisWeek, weekRoutines, type WeekDay } from '@/lib/week';

const GROUPS: { value: ReadyGroup | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'full', label: 'Full body' },
  { value: 'upper', label: 'Upper' },
  { value: 'legs', label: 'Legs' },
  { value: 'core', label: 'Core' },
];
const openRoutine = (id: string) => router.push({ pathname: '/routine/[id]', params: { id } });

/** Two narrow columns, as on an open foldable, have no room for the figures. */
function useStacked(): boolean {
  const { two, wide } = useLayout();
  return two && !wide;
}

/** Everything you can train with: your week, the rest of your list, and ready-made ones to add. */
export default function Routines() {
  const t = useTheme();
  const [tab, setTab] = useState<'mine' | 'ready'>('mine');
  const [making, setMaking] = useState(false);
  return (
    <Screen tab>
      <Row>
        <T v="title" header style={{ flex: 1 }}>Routines</T>
        <Pressable accessibilityRole="button" accessibilityLabel="New routine" onPress={() => setMaking(true)} style={({ pressed }) => [styles.add, { backgroundColor: t.accent, opacity: pressed ? 0.8 : 1 }]}>
          <Icon name="plus" size={24} color={t.onAccent} />
        </Pressable>
      </Row>
      <Segmented label="Which routines" options={[{ value: 'mine', label: 'My routines' }, { value: 'ready', label: 'Ready-made' }]} value={tab} onChange={setTab} />
      {tab === 'mine' ? <Mine /> : <Ready />}
      <NewRoutineSheet open={making} onClose={() => setMaking(false)} />
    </Screen>
  );
}

function Mine() {
  const stacked = useStacked();
  const now = useNow(60_000);
  const profile = useStore((s) => s.profile)!;
  const all = useStore((s) => s.routines);
  const workouts = useStore((s) => s.workouts);
  const [changing, setChanging] = useState<WeekDay | null>(null);
  const [adding, setAdding] = useState(false);
  // Remembered while the sheet fades out, so its choice stays the same.
  const [every, setEvery] = useState(false);
  const [using, setUsing] = useState<Routine | null>(null);

  const week = thisWeek({ profile, routines: all }, workouts, now);
  const { done, planned } = progressOf(week);
  const shown = week.filter((d) => d.routine);
  const free = week.filter((d) => !d.routine);
  const inWeek = new Set([...weekRoutines(profile, all), ...shown.map((d) => d.routine!)].map((r) => r.id));
  const others = all.filter((r) => !r.deletedAt && !inWeek.has(r.id));
  const change = (d: WeekDay, always: boolean) => {
    setEvery(always);
    setChanging(d);
  };

  return (
    <>
      <Columns>
        <Card style={{ backgroundColor: '#000', gap: 8 }}>
          <Row>
            <T v="heading" header>My week</T>
            {planned > 0 && <T v="strong" tone="accent">{done} of {planned} done</T>}
          </Row>
          {!planned && <T>Choose the days you train and what you do on each. Today then shows it for you.</T>}
          {shown.map((d) => <DayRow key={d.at} day={d} onChange={() => change(d, false)} />)}
          {free.length > 0 && <Button kind={planned ? 'quiet' : 'primary'} icon="plus" label="Add a day" onPress={() => setAdding(true)} style={{ borderRadius: 24, minHeight: 48, marginTop: 4 }} />}
          <LinkRow icon="spark" title="Plan a new week for me" detail="From your goal, days, time and equipment" onPress={() => router.push('/plan')} />
        </Card>
        <>
          <T v="heading" header>{planned ? 'Also in my list' : 'My list'}</T>
          {!others.length && <T v="small">{planned ? 'All your routines are in your week. ' : 'Nothing here yet. '}Make another with the plus button, or add a ready-made one.</T>}
          {others.map((r) => (
            <Card key={r.id} style={styles.routine}>
              <Pressable accessibilityRole="button" onPress={() => openRoutine(r.id)} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
                {!stacked && <BodyMap levels={partLevels(r.items)} height={62} />}
                <About routine={r} />
              </Pressable>
              <Button kind="quiet" label="Use" onPress={() => setUsing(r)} style={styles.use} />
            </Card>
          ))}
          <Card style={{ paddingVertical: 6 }}>
            <LinkRow icon="share" title="Add a shared routine" detail="Paste the message a friend sent you" onPress={() => router.push('/shared')} />
          </Card>
        </>
      </Columns>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Which day?">
        <View>{free.map((d, i) => <SheetRow key={d.at} first={i === 0} icon="today" title={d.today ? `${WEEKDAYS[d.weekday]}, today` : WEEKDAYS[d.weekday]} onPress={() => { setAdding(false); change(d, true); }} />)}</View>
      </Sheet>
      <ChangeDaySheet key={every ? 'every' : 'once'} day={changing} every={every} onClose={() => setChanging(null)} />
      <UseRoutineSheet routine={using} onClose={() => setUsing(null)} />
    </>
  );
}

function About({ routine: r, items = r.items, note }: { routine: Routine; items?: Routine['items']; note?: string }) {
  const t = useTheme();
  const source = sourceOf(r);
  return (
    <View style={{ flex: 1, gap: 1 }}>
      <T v="strong">{nameOf(r)}</T>
      <T v="small">{infoOf(items, r.restSeconds)}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Icon name={note ? 'today' : source.icon} size={13} color={t.muted} />
        <T v="small" tone="muted" style={{ flexShrink: 1 }}>{note ?? source.label}</T>
      </View>
    </View>
  );
}

function DayRow({ day: d, onChange }: { day: WeekDay; onChange: () => void }) {
  const t = useTheme();
  const { width, two, wide } = useLayout();
  const r = d.routine!;
  // The workout done may not be the one that was planned.
  const other = d.workout && (d.workout.routineId ? d.workout.routineId !== r.id : d.workout.title !== r.title) ? d.workout.title.trim() || 'Workout' : null;
  const name = d.today ? 'Today' : WEEKDAYS[d.weekday].slice(0, 3);
  return (
    <View style={[styles.day, d.today && { backgroundColor: t.tint }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${WEEKDAYS[d.weekday]}, ${nameOf(r)}${d.workout ? ', done' : ''}`} onPress={() => openRoutine(r.id)} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
        <T v="strong" tone={d.today ? 'accent' : 'muted'} style={{ width: 44, fontSize: 13 }}>{name}</T>
        {(two ? wide : width >= 360) && <BodyMap levels={partLevels(d.items)} height={56} />}
        <About routine={r} items={d.items} note={other ? `You did ${other}` : d.once ? 'Changed for this week only' : d.past && !d.workout ? 'Not done' : undefined} />
      </Pressable>
      {d.workout ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`See ${shortDate(d.at)}’s workout`} onPress={() => router.push({ pathname: '/history/[id]', params: { id: d.workout!.id } })} style={styles.tick}>
          <Icon name="check" size={22} color={t.ink} />
        </Pressable>
      ) : (
        <IconButton icon="swap" label={`Change ${WEEKDAYS[d.weekday]}`} onPress={onChange} />
      )}
    </View>
  );
}

function Ready() {
  const stacked = useStacked();
  const t = useTheme();
  const routines = useStore((s) => s.routines);
  const [group, setGroup] = useState<ReadyGroup | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const mine = (r: ReadyRoutine) => routines.find((x) => x.readyId === r.id && !x.deletedAt);
  const shown = READY_ROUTINES.filter((r) => !group || r.group === group);
  const fresh = shown.filter((r) => !mine(r));
  const have = shown.filter(mine);
  const row = (r: ReadyRoutine) => {
    const own = mine(r);
    return (
      <Card key={r.id} style={styles.routine}>
        <Pressable accessibilityRole="button" onPress={() => (own ? openRoutine(own.id) : router.push({ pathname: '/ready/[id]', params: { id: r.id } }))} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
          {!stacked && <BodyMap levels={partLevels(r.items)} height={76} />}
          <View style={{ flex: 1, gap: 1 }}>
            <T v="strong">{r.title}</T>
            <T v="small">{infoOf(r.items, r.restSeconds)}</T>
            <T v="small" tone="muted">{own ? `In your list${nameOf(own) === r.title ? '' : ` as ${nameOf(own)}`}` : r.level}</T>
          </View>
        </Pressable>
        {own ? <View style={styles.tick}><Icon name="check" size={22} color={t.ink} /></View> : <Button label="Add" onPress={() => setAdded(useStore.getState().createRoutine(copyOf(r)))} style={styles.use} />}
      </Card>
    );
  };
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Kind of routine" style={styles.filters}>
        {GROUPS.map((g) => {
          const on = g.value === group;
          return (
            <Pressable key={g.label} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => setGroup(g.value)} style={[styles.filter, { backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.line }]}>
              <T v="label" tone={on ? 'onAccent' : 'body'} style={{ fontSize: 13 }}>{g.label}</T>
            </Pressable>
          );
        })}
      </View>
      <Columns>
        <>
          {fresh.map(row)}
          {!fresh.length && <T v="small">You’ve added all of these.</T>}
        </>
        {have.length > 0 && (
          <>
            <T v="heading" header>Already in My routines</T>
            {have.map(row)}
          </>
        )}
      </Columns>
      <UseRoutineSheet added routine={routines.find((r) => r.id === added) ?? null} onClose={() => setAdded(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  add: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  day: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 18, paddingVertical: 8, paddingHorizontal: 8, marginHorizontal: -8 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  tick: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  routine: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: '#000' },
  use: { minHeight: 44, borderRadius: 22, paddingVertical: 8 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 13, minHeight: 44, justifyContent: 'center' },
});
