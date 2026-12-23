import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { NewRoutineSheet } from '@/components/new-routine-sheet';
import { Sheet, SheetRow } from '@/components/sheet';
import { SwipeRow } from '@/components/swipe-row';
import { Button, Card, Chip, Columns, IconButton, LinkRow, RoundButton, Row, Screen, T } from '@/components/ui';
import { RoutineSheet, type RoutineChoice } from '@/components/week-sheets';
import { BODY_PART_LABEL, BODY_PARTS } from '@/data/exercises';
import { READY_ROUTINES } from '@/data/routines';
import { plural } from '@/lib/format';
import { useLayout, useNow } from '@/lib/hooks';
import { WEEKDAYS } from '@/lib/options';
import { dayNames, infoOf, nameOf } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { partLevels } from '@/lib/trainer';
import { listed, nextRoutine } from '@/lib/training';
import type { Routine } from '@/lib/types';
import { daysOf, nextPlanned, progressOf, thisWeek, type WeekDay } from '@/lib/week';

/** What's next, then every routine you have. */
export default function Routines() {
  const now = useNow(60_000);
  const profile = useStore((s) => s.profile)!;
  const all = useStore((s) => s.routines);
  const workouts = useStore((s) => s.workouts);
  const [making, setMaking] = useState(false);
  const [menu, setMenu] = useState(false);
  const [choice, setChoice] = useState<RoutineChoice | null>(null);

  const week = thisWeek({ profile, routines: all }, workouts, now);
  const byName = !!profile.routinesByName;
  const firstDay = (r: Routine) => daysOf(profile, r.id)[0] ?? 7;
  const mine = all.filter(listed).sort((a, b) => (byName ? nameOf(a).localeCompare(nameOf(b)) : firstDay(a) - firstDay(b)));
  const archived = all.filter((r) => r.archived && !r.deletedAt).length;
  const option = (act: () => void) => () => {
    setMenu(false);
    act();
  };

  return (
    <Screen tab>
      <Row>
        <T v="title" header style={{ flex: 1 }}>Routines</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <RoundButton icon="more" label="Page options" onPress={() => setMenu(true)} />
          <RoundButton primary icon="plus" label="New routine" onPress={() => setMaking(true)} />
        </View>
      </Row>
      <Columns>
        <UpNext now={now} week={week} />
        <>
          <T v="heading" header>My routines</T>
          {mine.length ? (
            <List routines={mine} week={week} pictures={!profile.hideRoutinePictures} onChoose={setChoice} />
          ) : (
            <Card>
              <T>You have no routines yet. Make your own, or start with a ready-made one.</T>
              <Button icon="plus" label="New routine" onPress={() => setMaking(true)} />
            </Card>
          )}
          <Card style={{ paddingVertical: 6 }}>
            <LinkRow icon="list" title="Ready-made routines" detail={`${READY_ROUTINES.length} to choose from`} onPress={() => router.push('/ready')} />
            {archived > 0 && <LinkRow icon="archive" title="Archived" value={String(archived)} onPress={() => router.push('/archived')} />}
          </Card>
        </>
      </Columns>
      <NewRoutineSheet open={making} onClose={() => setMaking(false)} />
      <RoutineSheet choice={choice} onClose={() => setChoice(null)} />
      <Sheet open={menu} onClose={() => setMenu(false)} title="Routines page">
        <View>
          <SheetRow first icon="spark" title="Plan a new week for me" detail="From your goal, days, time and equipment" onPress={option(() => router.push('/plan'))} />
          <SheetRow icon="sort" title={byName ? 'Sort by day' : 'Sort by name'} onPress={option(() => useStore.getState().updateProfile({ routinesByName: !byName }))} />
          <SheetRow icon="figure" title={profile.hideRoutinePictures ? 'Show muscle pictures' : 'Hide muscle pictures'} onPress={option(() => useStore.getState().updateProfile({ hideRoutinePictures: !profile.hideRoutinePictures }))} />
        </View>
      </Sheet>
    </Screen>
  );
}

/** The workout to do next, with a button to start it. */
function UpNext({ now, week }: { now: number; week: WeekDay[] }) {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const workouts = useStore((s) => s.workouts);
  const active = useStore((s) => s.active);
  const { two, wide } = useLayout();

  const today = week.find((d) => d.today)!;
  const due = !!today.routine && !today.workout;
  const day = due ? today : nextPlanned(now, { profile, routines });
  // With no days set, the routine left longest is offered instead.
  const routine = day?.routine ?? nextRoutine(routines, workouts);
  if (!active && !routine) return null;

  const { done, planned } = progressOf(week);
  const items = day?.items ?? routine?.items ?? [];
  const levels = partLevels(items);
  const parts = BODY_PARTS.filter((p) => levels[p]).sort((a, b) => levels[b]! - levels[a]!);
  const begin = () => {
    useStore.getState().startRoutine(routine!.id);
    router.navigate('/');
  };
  return (
    <Card style={styles.next}>
      <Row>
        <T v="strong" tone="accent" style={{ fontSize: 13 }}>{active ? 'Workout in progress' : due ? 'Up next, today' : day ? `Up next, ${WEEKDAYS[day.weekday]}` : 'Up next'}</T>
        {/* Two narrow columns, as on an open foldable, have no room for these. */}
        {!active && (!two || wide) && (
          <View style={{ flexDirection: 'row', gap: 6, flexShrink: 1 }}>
            {parts.slice(0, 2).map((p) => <Chip key={p} label={BODY_PART_LABEL[p]} />)}
          </View>
        )}
      </Row>
      <View style={{ gap: 2 }}>
        <T v="title" header>{active ? active.title.trim() || 'Workout' : nameOf(routine!)}</T>
        {!active && <T v="small">{infoOf(items, routine!.restSeconds)}</T>}
      </View>
      {planned > 0 && (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {Array.from({ length: planned }, (_, i) => <View key={i} style={[styles.bar, { backgroundColor: i < done ? t.accent : t.line }]} />)}
          </View>
          <Row>
            <T v="small" tone="muted">{done === planned ? 'All done this week' : `${plural(planned - done, 'workout')} left this week`}</T>
            <T v="small" tone="accent">{done} of {planned} done</T>
          </Row>
        </View>
      )}
      {active ? (
        <Button icon="play" label="Back to workout" onPress={() => router.navigate('/')} style={styles.start} />
      ) : (
        // One workout a day is enough to offer. Another can still be started from its own page.
        !today.workout && <Button icon="play" label={due || !day ? 'Start workout' : 'Start it now'} disabled={!items.length} onPress={begin} style={styles.start} />
      )}
    </Card>
  );
}

function List({ routines, week, pictures, onChoose }: { routines: Routine[]; week: WeekDay[]; pictures: boolean; onChoose: (c: RoutineChoice) => void }) {
  const t = useTheme();
  const { width: page } = useLayout();
  const profile = useStore((s) => s.profile)!;
  const openRef = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(page - 32);
  const when = (r: Routine) => {
    const days = daysOf(profile, r.id);
    if (days.length) return dayNames(days);
    const once = week.find((d) => d.routine?.id === r.id && !d.past);
    return once ? `${once.today ? 'Today' : WEEKDAYS[once.weekday]}, this week only` : 'No set day';
  };
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.list}>
      {routines.map((r, i) => (
        <SwipeRow
          key={r.id}
          width={width}
          openRef={openRef}
          actions={[
            { icon: 'archive', label: 'Archive', onPress: () => useStore.getState().archiveRoutine(r.id) },
            { icon: 'trash', label: 'Delete', danger: true, onPress: () => onChoose({ id: r.id, mode: 'delete' }) },
          ]}>
          <View style={[styles.row, { borderColor: t.line, borderTopWidth: i ? 1 : 0 }]}>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: r.id } })} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
              {pictures && <BodyMap levels={partLevels(r.items)} height={width < 330 ? 64 : 88} />}
              <View style={{ flex: 1, gap: 2 }}>
                <T v="heading">{nameOf(r)}</T>
                <T v="small" tone="soft">{when(r)}</T>
                <T v="small" tone="muted">{infoOf(r.items, r.restSeconds)}</T>
              </View>
            </Pressable>
            <IconButton icon="more" label={`More for ${nameOf(r)}`} onPress={() => onChoose({ id: r.id, mode: 'menu' })} />
          </View>
        </SwipeRow>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  next: { backgroundColor: '#000', borderRadius: 26, padding: 18, gap: 14 },
  bar: { flex: 1, height: 6, borderRadius: 3 },
  start: { borderRadius: 26 },
  list: { backgroundColor: '#000', borderRadius: 26, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14, paddingLeft: 14, paddingRight: 12 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
});
