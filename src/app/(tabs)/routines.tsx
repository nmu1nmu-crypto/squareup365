import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Figure } from '@/components/figure';
import { Icon } from '@/components/icon';
import { NewRoutineSheet } from '@/components/new-routine-sheet';
import { Sheet, SheetRow } from '@/components/sheet';
import { SwipeList, SwipeRow } from '@/components/swipe-row';
import { Button, Card, Columns, IconButton, LinkRow, RoundButton, Row, Screen, T } from '@/components/ui';
import { archive, RoutineSheet, type RoutineChoice } from '@/components/week-sheets';
import { aimOf, aimTitle, isDue, progressLine, showCount } from '@/lib/ask';
import { plural, shortDate } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { leadOf } from '@/lib/lead';
import { WEEKDAYS } from '@/lib/options';
import { dayNames, infoOf, itemsOf, nameOf } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { THEMES, Tint, useTheme } from '@/lib/theme';
import { readyTint, tintOf } from '@/lib/tint';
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
    <Screen tab float={<ExploreButton />}>
      <Row>
        <T v="title" header style={{ flex: 1 }}>Routines</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <RoundButton icon="more" label="Page options" onPress={() => setMenu(true)} />
          <RoundButton primary icon="plus" label="New routine" onPress={() => setMaking(true)} />
        </View>
      </Row>
      <Columns>
        <>
          <UpNext now={now} week={week} />
          <MyGoal now={now} />
        </>
        <>
          <T v="heading" header>My routines</T>
          {mine.length ? (
            <List routines={mine} week={week} onChoose={setChoice} />
          ) : (
            <Card>
              <T>You have no routines yet. Make your own, or start with a ready-made one.</T>
              <Button icon="plus" label="New routine" onPress={() => setMaking(true)} />
            </Card>
          )}
          {archived > 0 && (
            <Card style={{ paddingVertical: 6 }}>
              <LinkRow icon="archive" title="Archived" value={String(archived)} onPress={() => router.push('/archived')} />
            </Card>
          )}
        </>
      </Columns>
      <NewRoutineSheet open={making} onClose={() => setMaking(false)} />
      <RoutineSheet choice={choice} onClose={() => setChoice(null)} />
      <Sheet open={menu} onClose={() => setMenu(false)} title="Routines page">
        <View>
          <SheetRow first icon="spark" title="Plan a new week for me" detail="From your goal, days, time and equipment" onPress={option(() => router.push('/plan'))} />
          <SheetRow icon="sort" title={byName ? 'Sort by day' : 'Sort by name'} onPress={option(() => useStore.getState().updateProfile({ routinesByName: !byName }))} />
          {/* Also here, because the Explore button can cover the row at the end of the list. */}
          {archived > 0 && <SheetRow icon="archive" title="Archived routines" detail="Bring one back or delete it" onPress={option(() => router.push('/archived'))} />}
        </View>
      </Sheet>
    </Screen>
  );
}

/** One home for the goal: pick it here, then see how it's going and check the routines against it whenever you like. */
function MyGoal({ now }: { now: number }) {
  const aims = useStore((s) => s.aims);
  const unit = useStore((s) => s.profile!.unit);
  const aim = aims.find((a) => isDue(a, now)) ?? aims[0];
  if (!aim)
    return (
      <Card style={{ paddingVertical: 6 }}>
        <LinkRow icon="target" title="What’s your goal?" detail="Find a routine that fits it, or check the ones you have" onPress={() => router.push('/ask-ai')} />
      </Card>
    );
  const { measure } = aimOf(aim.kind);
  const numbers = progressLine(aim, unit)?.split(/\. (?!\d)/)[0].replace(/[.:]$/, '') ?? (measure && aim.start !== undefined ? `${showCount(measure, aim.start, unit)} now${aim.target === undefined ? '' : `, aiming for ${showCount(measure, aim.target, unit)}`}` : null);
  return (
    <Card tinted style={{ paddingVertical: 6 }}>
      <LinkRow icon="target" title={`My goal: ${aimTitle(aim).toLowerCase()}`} detail={[numbers, isDue(aim, now) ? 'Time to check in' : `Next check on ${shortDate(aim.checkAt)}`].filter(Boolean).join('. ')} onPress={() => router.push({ pathname: '/ask-ai/[id]', params: { id: aim.id } })} />
    </Card>
  );
}

/** Always in reach above the menu, however long the list gets. */
function ExploreButton() {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/ready')} style={({ pressed }) => [styles.explore, { backgroundColor: t.text, opacity: pressed ? 0.85 : 1 }]}>
      <Icon name="explore" size={22} color={t.bg} />
      <T v="strong" style={{ fontSize: 16, color: t.bg }}>Explore routines</T>
    </Pressable>
  );
}

/** The workout to do next, with a button to start it. */
function UpNext({ now, week }: { now: number; week: WeekDay[] }) {
  const app = useTheme();
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const workouts = useStore((s) => s.workouts);
  const active = useStore((s) => s.active);

  const today = week.find((d) => d.today)!;
  const due = !!today.routine && !today.workout;
  const day = due ? today : nextPlanned(now, { profile, routines });
  // With no days set, the routine left longest is offered instead.
  const routine = day?.routine ?? nextRoutine(routines, workouts);
  if (!active && !routine) return null;

  // Started from Explore, a workout has that routine's colour. One made up on the spot has the app's.
  const own = routines.find((r) => r.id === active?.routineId);
  const tint = active ? (own ? tintOf(own) : readyTint(active.routineId ?? '')) : tintOf(routine!);
  const t = tint ? THEMES[tint] : app;
  const { done, planned } = progressOf(week);
  const items = day?.items ?? routine?.items ?? [];
  // While a workout is on, the picture is of what is being done.
  const lead = active ? leadOf({ items: itemsOf(active) }) : leadOf({ items, readyId: routine!.readyId });
  const begin = () => {
    useStore.getState().startRoutine(routine!.id);
    router.navigate('/');
  };
  return (
    <Tint.Provider value={tint}>
      <View style={[styles.next, { backgroundColor: t.accent }]}>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
            <T v="strong" tone="onAccent">{active ? 'Workout in progress' : due ? 'Up next, today' : day ? `Up next, ${WEEKDAYS[day.weekday]}` : 'Up next'}</T>
            <T v="title" header tone="onAccent" style={styles.name}>{active ? active.title.trim() || 'Workout' : nameOf(routine!)}</T>
            {!active && <T tone="onAccent">{infoOf(items, routine!.restSeconds)}</T>}
          </View>
          {lead && <View style={styles.stage}><Figure exerciseId={lead} width={128} height={138} /></View>}
        </View>
        {planned > 0 && (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {Array.from({ length: planned }, (_, i) => <View key={i} style={[styles.bar, { backgroundColor: i < done ? t.onAccent : `${t.onAccent}47` }]} />)}
            </View>
            <Row>
              <T v="small" tone="onAccent">{done === planned ? 'All done this week' : `${plural(planned - done, 'workout')} left this week`}</T>
              <T v="label" tone="onAccent" style={{ fontSize: 13 }}>{done} of {planned} done</T>
            </Row>
          </View>
        )}
        {active ? (
          <Button icon="play" label="Back to workout" color={t.bg} onColor={t.text} onPress={() => router.navigate('/')} style={styles.start} />
        ) : (
          // One workout a day is enough to offer. Another can still be started from its own page.
          !today.workout && <Button icon="play" label={due || !day ? 'Start workout' : 'Start it now'} color={t.bg} onColor={t.text} disabled={!items.length} onPress={begin} style={styles.start} />
        )}
      </View>
    </Tint.Provider>
  );
}

function List({ routines, week, onChoose }: { routines: Routine[]; week: WeekDay[]; onChoose: (c: RoutineChoice) => void }) {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const when = (r: Routine) => {
    const days = daysOf(profile, r.id);
    if (days.length) return dayNames(days);
    const once = week.find((d) => d.routine?.id === r.id && !d.past);
    return once ? `${once.today ? 'Today' : WEEKDAYS[once.weekday]}, this week only` : 'No set day';
  };
  return (
    <SwipeList style={styles.list}>
      {routines.map((r) => (
        <SwipeRow
          key={r.id}
          actions={[
            { icon: 'archive', label: 'Archive', onPress: () => archive(r) },
            { icon: 'trash', label: 'Delete', danger: true, onPress: () => onChoose({ id: r.id, mode: 'delete' }) },
          ]}>
          <View style={[styles.row, { backgroundColor: t.card, borderColor: t.line }]}>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: r.id } })} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
              <View style={[styles.thumb, { backgroundColor: t.inset }]}>
                {leadOf(r) ? <Tint.Provider value={tintOf(r)}><Figure exerciseId={leadOf(r)!} width={84} height={84} /></Tint.Provider> : <Icon name="figure" size={30} color={t.muted} />}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="strong" style={{ fontSize: 18, lineHeight: 23 }}>{nameOf(r)}</T>
                <T style={{ fontSize: 14, lineHeight: 20, color: THEMES[tintOf(r)].soft }}>{when(r)}</T>
                <T tone="muted" style={{ fontSize: 14, lineHeight: 20 }}>{infoOf(r.items, r.restSeconds)}</T>
              </View>
            </Pressable>
            <IconButton round icon="more" label={`More for ${nameOf(r)}`} onPress={() => onChoose({ id: r.id, mode: 'menu' })} />
          </View>
        </SwipeRow>
      ))}
    </SwipeList>
  );
}

const styles = StyleSheet.create({
  next: { borderRadius: 30, padding: 20, gap: 14 },
  explore: { width: '100%', maxWidth: 480, minHeight: 54, borderRadius: 27, paddingHorizontal: 18, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: '0 6px 20px rgba(0,0,0,0.5)' },
  bar: { flex: 1, height: 6, borderRadius: 3 },
  start: { borderRadius: 26 },
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 26, borderWidth: 1, padding: 8, paddingRight: 12 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 84, height: 84, borderRadius: 19, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  stage: { alignSelf: 'center', borderRadius: 22, overflow: 'hidden' },
  name: { fontSize: 28, lineHeight: 31, fontWeight: '800', letterSpacing: -0.8 },
});
