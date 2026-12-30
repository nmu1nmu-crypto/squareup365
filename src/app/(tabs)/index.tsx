import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Poster } from '@/components/demo';
import { Icon } from '@/components/icon';
import { LiveWorkout } from '@/components/live-workout';
import { Joined } from '@/components/superset';
import { SwipeList, SwipeRow } from '@/components/swipe-row';
import { Button, Card, Columns, IconButton, LinkRow, RoundButton, Row, Screen, T } from '@/components/ui';
import { WeekList } from '@/components/week-list';
import { ChangeDaySheet, DayItemSheet, QuickStartSheet } from '@/components/week-sheets';
import { getExercise } from '@/data/exercises';
import { quoteFor } from '@/data/quotes';
import { useQuickStart } from '@/lib/app-shortcut';
import { dayRange, longDate, plural, setsLabel, shortDate } from '@/lib/format';
import { useReadiness } from '@/lib/health-sync';
import { useLayout, useNow } from '@/lib/hooks';
import { splice } from '@/lib/list';
import { WEEKDAYS } from '@/lib/options';
import { minutesOf } from '@/lib/progress';
import { copyAt, infoOf, nameOf, sessionOf } from '@/lib/routine';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { opensRun } from '@/lib/superset';
import { useTheme } from '@/lib/theme';
import { partLevels } from '@/lib/trainer';
import { nextRoutine, opening } from '@/lib/training';
import type { PlanItem } from '@/lib/types';
import { offerUndo } from '@/lib/undo';
import { nextPlanned, progressOf, thisWeek, type WeekDay } from '@/lib/week';

/** What to do today. While a workout is going, it is the workout. */
export default function TodayTab() {
  const active = useStore((s) => s.active);
  return active ? <LiveWorkout key={active.id} workout={active} /> : <Today />;
}

function Today() {
  const t = useTheme();
  const now = useNow(60_000);
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const workouts = useStore((s) => s.workouts);
  const weekView = useStore((s) => s.weekView);
  const { start, startRoutine, moveDay, editDay, setWeekView } = useStore.getState();
  const recovery = useReadiness();
  const { width } = useLayout();
  // The day being looked at. Null is the whole week if that is how Today opens, and otherwise follows today, so the page is right again after midnight.
  const [picked, setPicked] = useState<number | null>(null);
  const [changing, setChanging] = useState(false);
  const quick = useQuickStart((s) => s.open);
  const setQuick = (open: boolean) => useQuickStart.setState({ open });
  const [editing, setEditing] = useState<{ item: PlanItem; copy: number } | null>(null);

  const week = thisWeek({ profile, routines }, workouts, now);
  const today = week.find((d) => d.today)!;
  const chosen = week.find((d) => d.at === picked);
  const day = chosen ?? today;
  const whole = weekView && !chosen;
  const { done, planned } = progressOf(week);
  const next = nextPlanned(now, { profile, routines });
  // Nobody has to plan a week: with no days set, the routine left longest is offered instead.
  const unplanned = !next && !today.routine;
  const offer = unplanned && day.today && !day.workout ? nextRoutine(routines, workouts) : null;
  const upNext = next && `Next, ${nameOf(next.routine!)} on ${WEEKDAYS[next.weekday]}`;

  // Once a workout is done, the next one gets the bold colour instead of what's behind you.
  const leadNext = !!day.workout && !!next && next.at !== day.at;

  const change = <Button kind="quiet" icon="swap" label="Change routine" onPress={() => setChanging(true)} style={styles.half} />;
  let card: ReactNode;
  let list: PlanItem[] = [];
  if (day.workout) {
    const w = day.workout;
    const sets = w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
    card = (
      <DayCard kicker={day.today ? 'Done today' : 'Done'} title={w.title.trim() || 'Workout'} detail={`${sets ? `${plural(sets, 'set')}, ` : ''}${Math.round(minutesOf(w))} min`} items={w.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length, reps: e.targetReps }))}>
        <Button kind={leadNext ? 'quiet' : 'primary'} icon="check" label="See your workout" onPress={() => router.push({ pathname: '/history/[id]', params: { id: w.id } })} style={styles.main} />
        {day.today && <Button kind="quiet" label="Do another workout" onPress={() => setQuick(true)} style={styles.round} />}
      </DayCard>
    );
  } else if (day.routine) {
    const r = day.routine;
    const replaces = today.routine && !today.workout ? ` instead of ${nameOf(today.routine)}` : '';
    list = day.items;
    card = (
      <DayCard kicker={day.today ? 'Today' : day.past ? `${WEEKDAYS[day.weekday]}, not done` : WEEKDAYS[day.weekday]} title={nameOf(r)} detail={infoOf(day.items, r.restSeconds)} items={day.items}>
        {day.today ? (
          <Button icon="play" label="Start workout" disabled={!day.items.length} onPress={() => start(sessionOf(r, day.items))} style={styles.main} />
        ) : (
          !today.workout && <Button icon="play" label={`Start it now${replaces}`} disabled={!day.items.length} onPress={() => { moveDay(day.at, today.at); start(sessionOf(r, day.items)); }} style={styles.main} />
        )}
        {!day.past && (
          <View style={styles.pair}>
            {change}
            <Button kind="quiet" icon="plus" label="Add exercise" onPress={() => router.push({ pathname: '/add-exercise', params: { day: String(day.at) } })} style={styles.half} />
          </View>
        )}
      </DayCard>
    );
  } else if (offer) {
    list = offer.items;
    card = (
      <DayCard kicker="From my routines" title={nameOf(offer)} detail={infoOf(offer.items, offer.restSeconds)} items={offer.items}>
        <Button icon="play" label="Start workout" onPress={() => start(sessionOf(offer))} style={styles.main} />
        {change}
      </DayCard>
    );
  } else {
    card = (
      <Card style={{ backgroundColor: '#000', borderRadius: 26 }}>
        <View style={{ gap: 4 }}>
          <T v="title" header>{unplanned ? 'Nothing planned yet' : day.past ? 'No workout' : 'Rest day'}</T>
          <T>{unplanned ? 'Choose a routine for today, or plan your whole week.' : day.past ? `You had nothing planned on ${WEEKDAYS[day.weekday]}.` : day.today && upNext ? `${upNext}.` : 'Nothing planned.'}</T>
        </View>
        {!day.past && <Button icon="plus" label={day.today ? 'Choose a routine for today' : 'Choose a routine for this day'} onPress={() => setChanging(true)} style={styles.round} kind={unplanned ? 'primary' : 'quiet'} />}
        {unplanned && <Button kind="quiet" icon="today" label="Plan my week" onPress={() => router.push('/plan')} style={styles.round} />}
        {day.today && next && week.some((d) => d.at === next.at) && <Button kind="quiet" icon="play" label={`Start ${WEEKDAYS[next.weekday]}’s workout now`} onPress={() => startRoutine(next.routine!.id)} style={styles.round} />}
        {day.today && <LinkRow icon="figure" title="Stretch & mobility" detail="A gentle one for a day off" onPress={() => router.push('/stretch')} />}
      </Card>
    );
  }

  const editable = !!day.routine && !day.past;
  // Only for this day. Its … menu can change the routine itself.
  const removeOnce = (item: PlanItem, i: number) => {
    editDay(day.at, false, (items) => splice(items, i, 1));
    offerUndo(`${getExercise(item.exerciseId)?.name ?? 'Exercise'} removed ${day.today ? 'for today' : `this ${WEEKDAYS[day.weekday]}`}`, () => editDay(day.at, false, (items) => splice(items, i, 0, item)));
  };
  // A rest day's own card already says what is next.
  const soon = next && next.at !== day.at && !(day.today && !day.routine && !day.workout) && (
    <Card style={[{ paddingVertical: 6 }, leadNext && { backgroundColor: t.accent, borderColor: t.accent }]}>
      <LinkRow
        onAccent={leadNext}
        icon="today"
        title={`Next: ${nameOf(next.routine!)}`}
        detail={`${WEEKDAYS[next.weekday]}. ${done} of ${planned} done this week`}
        onPress={() => (week.some((d) => d.at === next.at) ? setPicked(next.at) : router.push({ pathname: '/routine/[id]', params: { id: next.routine!.id } }))}
      />
    </Card>
  );

  // Small enough for "Workout schedule" to stay on one line beside two buttons.
  const titleSize = width < 480 && { fontSize: width < 390 ? 22 : width < 430 ? 24 : 27, lineHeight: 33 };
  const showWeek = (on: boolean) => {
    setWeekView(on);
    setPicked(null);
  };
  if (whole) {
    return (
      <Screen tab fill>
        <Row>
          <View style={{ flex: 1 }}>
            <T v="small" tone="muted">{dayRange(week[0].at, week[6].at)}{planned > 0 && `, ${done} of ${planned} done`}</T>
            <T v="title" header style={titleSize}>This week</T>
          </View>
          <RoundButton icon="today" label="Show one day" onPress={() => showWeek(false)} />
          <RoundButton icon="more" label="Quick start" onPress={() => setQuick(true)} />
        </Row>
        <WeekList week={week} onOpen={(d) => setPicked(d.at)} onStart={(d) => start(sessionOf(d.routine!, d.items))} />
        {!planned && <Button icon="today" label="Plan my week" onPress={() => router.push('/plan')} style={styles.round} />}
        <QuickStartSheet open={quick} week={week} onClose={() => setQuick(false)} />
      </Screen>
    );
  }

  return (
    <Screen tab>
      <View>
        <Row>
          <View style={{ flex: 1 }}>
            <T v="small" tone="muted">{longDate(day.at)}</T>
            <T v="title" header style={titleSize}>{day.today ? 'Workout schedule' : WEEKDAYS[day.weekday]}</T>
          </View>
          <RoundButton icon="list" label="Show the whole week" onPress={() => showWeek(true)} />
          <RoundButton icon="more" label="Quick start" onPress={() => setQuick(true)} />
        </Row>
        {!profile.hideQuotes && day.today && <T v="small">{quoteFor(now)}</T>}
      </View>
      <WeekStrip week={week} open={day.at} onPick={(d) => setPicked(d.today && !weekView ? null : d.at)} />
      <Columns>
        <>
          {card}
          {soon}
        </>
        <>
          {list.length > 0 && (
            <Card style={{ paddingVertical: 4, gap: 0 }}>
              <SwipeList>
                {list.map((item, i) => (
                  <SwipeRow key={`${item.exerciseId}-${i}`} actions={editable ? [{ icon: 'trash', label: 'Remove', danger: true, onPress: () => removeOnce(item, i) }] : []}>
                    <Joined list={list} index={i}><ItemRow item={item} routineId={day.routine?.id} first={i === 0 || opensRun(list, i)} onMore={editable ? () => setEditing({ item, copy: copyAt(list, i) }) : undefined} /></Joined>
                  </SwipeRow>
                ))}
              </SwipeList>
            </Card>
          )}
          {day.today && !day.workout && (
            <Card style={{ paddingVertical: 6 }}>
              <LinkRow icon="spark" title={recovery?.easy ? 'An easier session might suit you' : 'Not feeling it today?'} detail={recovery?.easy ? recovery.facts.join(' ') : 'Build an easier workout'} onPress={() => router.push('/trainer')} />
            </Card>
          )}
        </>
      </Columns>
      <QuickStartSheet open={quick} week={week} onClose={() => setQuick(false)} />
      <ChangeDaySheet day={changing ? day : null} onClose={() => setChanging(false)} />
      <DayItemSheet key={day.at} day={day} item={editing?.item ?? null} copy={editing?.copy ?? 0} onClose={() => setEditing(null)} />
    </Screen>
  );
}

/** The day's workout, with what it trains. */
function DayCard({ kicker, title, detail, items, children }: { kicker: string; title: string; detail: string; items: PlanItem[]; children: ReactNode }) {
  const { width, two, wide } = useLayout();
  // Two narrow columns, as on an open foldable, have no room for words beside the figures.
  const stacked = two && !wide;
  return (
    <Card style={styles.card}>
      <View style={{ flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'stretch' : 'center', gap: 8 }}>
        <View style={[!stacked && { flex: 1 }, { gap: 4 }]}>
          <T v="strong" tone="accent" style={{ fontSize: 13 }}>{kicker}</T>
          <T v="title" header style={width < 380 && { fontSize: 26, lineHeight: 31 }}>{title}</T>
          <T v="small">{detail}</T>
        </View>
        {items.length > 0 && <BodyMap levels={partLevels(items)} height={width < 380 ? 130 : 152} />}
      </View>
      {children}
    </Card>
  );
}

function ItemRow({ item, first, routineId, onMore }: { item: PlanItem; routineId?: string; first: boolean; onMore?: () => void }) {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const workouts = useStore((s) => s.workouts);
  const { two, wide } = useLayout();
  const ex = getExercise(item.exerciseId);
  if (!ex) return null;
  const { sets } = opening(ex, item, workouts, profile, (from) => !!from && from === routineId);
  return (
    <View style={[styles.item, { borderColor: t.line, borderTopWidth: first ? 0 : 1 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${ex.name}, open demo and form cues`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: ex.id } })} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
        <View style={[styles.thumb, two && !wide && { width: 52, height: 44 }]}><Poster exercise={ex} compact /></View>
        <View style={{ flex: 1 }}>
          <T v="strong">{ex.name}</T>
          <T v="small" tone="muted">{setsLabel(ex, sets, profile.unit)}</T>
          {!fits(ex, profile) && <T v="small" tone="soft">Needs equipment you don’t have here</T>}
        </View>
      </Pressable>
      {onMore && <IconButton icon="more" label={`Change ${ex.name}`} onPress={onMore} />}
    </View>
  );
}

/** Monday to Sunday. Tap a day to see it. */
function WeekStrip({ week, open, onPick }: { week: WeekDay[]; open: number; onPick: (d: WeekDay) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {week.map((d) => {
        const done = d.workout !== null;
        const on = d.at === open;
        const state = done ? `trained, ${d.workout!.title}` : d.routine ? nameOf(d.routine) : 'rest';
        return (
          <Pressable key={d.at} accessibilityRole="button" accessibilityLabel={`${shortDate(d.at)}${d.today ? ', today' : ''}, ${state}`} accessibilityState={{ selected: on }} aria-selected={on} onPress={() => onPick(d)} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <T v="label" tone={d.today ? 'text' : 'muted'}>{shortDate(d.at)[0]}</T>
            <View style={[styles.day, { backgroundColor: done ? t.accent : 'rgba(255,255,255,0.05)', borderColor: on ? (done ? t.text : t.ink) : 'transparent' }]}>
              <T v="number" tone={done ? 'onAccent' : on || d.today ? 'text' : 'muted'} style={{ fontSize: 17, lineHeight: 20 }}>{new Date(d.at).getDate()}</T>
              {done ? <Icon name="check" size={14} color={t.onAccent} /> : d.routine && <View style={{ width: 6, height: 6, borderRadius: 2, marginVertical: 4, backgroundColor: d.past ? t.muted : t.ink }} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { width: '100%', maxWidth: 52, height: 52, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  card: { backgroundColor: '#000', borderRadius: 26, padding: 16, gap: 10 },
  main: { borderRadius: 26 },
  round: { borderRadius: 24, minHeight: 48 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  half: { flexGrow: 1, flexBasis: 'auto', minHeight: 46, borderRadius: 23, paddingHorizontal: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 74, height: 50, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
});
