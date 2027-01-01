import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Poster } from '@/components/demo';
import { Icon } from '@/components/icon';
import { LiveWorkout } from '@/components/live-workout';
import { Joined } from '@/components/superset';
import { SwipeList, SwipeRow } from '@/components/swipe-row';
import { Button, Card, Columns, IconButton, LinkRow, RoundButton, Row, Screen, T } from '@/components/ui';
import { ViewMenu } from '@/components/view-menu';
import { SessionList, WeekList } from '@/components/week-list';
import { ChangeDaySheet, DayItemSheet, QuickStartSheet, SessionOrderSheet } from '@/components/week-sheets';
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
import { spot as mark } from '@/lib/practice';
import { practising, useStore } from '@/lib/store';
import { opensRun } from '@/lib/superset';
import { useTheme } from '@/lib/theme';
import { partLevels } from '@/lib/trainer';
import { nextRoutine, opening } from '@/lib/training';
import type { PlanItem, Workout } from '@/lib/types';
import { offerUndo } from '@/lib/undo';
import { useOnWatch, useWatch } from '@/lib/watch';
import { dateKey, nextPlanned, progressOf, roundOf, thisWeek, type SessionDay, type WeekDay, type When } from '@/lib/week';

/** What to do today. While a workout is going, it is the workout. */
export default function TodayTab() {
  const active = useStore((s) => s.active);
  const replaying = useStore((s) => s.replaying);
  return active ? <LiveWorkout key={active.id} workout={active} /> : <Today key={practising() ? 'practice' : replaying ? 'replay' : 'own'} />;
}

function Today() {
  const now = useNow(60_000);
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const workouts = useStore((s) => s.workouts);
  const weekView = useStore((s) => s.weekView);
  const { start, startRoutine, moveDay, editDay, setTodayView, startRound } = useStore.getState();
  const recovery = useReadiness();
  const { width } = useLayout();
  // The day or session being looked at. Null is the whole list if that is how Today opens, and otherwise follows today, so the page is right again after midnight.
  const [picked, setPicked] = useState<When | null>(null);
  const [changing, setChanging] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const onWatch = useOnWatch();
  const quick = useQuickStart((s) => s.open);
  const setQuick = (open: boolean) => useQuickStart.setState({ open });
  const [editing, setEditing] = useState<{ item: PlanItem; copy: number } | null>(null);

  const week = thisWeek({ profile, routines }, workouts, now);
  const today = week.find((d) => d.today)!;
  const chosen = week.find((d) => d.at === picked);
  const day = chosen ?? today;
  const bySession = !!profile.bySession;
  const round = roundOf({ profile, routines }, workouts, now);
  const { sessions, over } = round;
  // The one just done stays in view for the rest of the day, as a day does.
  const doneToday = round.last && dateKey(round.last.workout!.finishedAt!) === dateKey(now) ? round.last : null;
  const session = sessions.find((d) => d.at === picked) ?? doneToday ?? round.next ?? sessions[0];
  // What is shown is already the next round, so save that it began.
  useEffect(() => {
    if (bySession && over) startRound();
  }, [bySession, over, startRound]);
  const whole = weekView && !(bySession ? sessions.some((d) => d.at === picked) : chosen);
  const { done, planned } = progressOf(week);
  const next = nextPlanned(now, { profile, routines });
  // Nobody has to plan a week: with no days set, the routine left longest is offered instead.
  const unplanned = !next && !today.routine;
  const offer = unplanned && day.today && !day.workout ? nextRoutine(routines, workouts) : null;
  const upNext = next && `Next, ${nameOf(next.routine!)} on ${WEEKDAYS[next.weekday]}`;

  const change = <Button kind="quiet" icon="swap" label="Change routine" onPress={() => setChanging(true)} style={styles.half} />;
  const addTo = (at: When) => router.push({ pathname: '/add-exercise', params: { day: String(at) } });
  let card: ReactNode;
  let list: PlanItem[] = [];
  if (onWatch && !practising()) {
    card = (
      <Card style={styles.card}>
        <View style={{ gap: 4 }}>
          <T v="strong" tone="accent" style={{ fontSize: 13 }}>On your watch now</T>
          <T v="title" header>{onWatch.title.trim() || 'Workout'}</T>
          <T>Started {timeOf(onWatch.startedAt)}. Your sets appear here when you finish.</T>
        </View>
        <T v="small">Watch lost or flat? You can start on the phone instead.</T>
        <Button kind="quiet" label="Use the phone instead" onPress={() => useWatch.setState({ aside: onWatch.id })} style={styles.round} />
      </Card>
    );
  } else if (bySession && !session) {
    card = (
      <Card style={{ backgroundColor: '#000', borderRadius: 26 }}>
        <View style={{ gap: 4 }}>
          <T v="title" header>No sessions yet</T>
          <T>Each workout in your week becomes a session, to do on any day.</T>
        </View>
        <Button icon="today" label="Plan my workouts" onPress={() => router.push('/plan')} style={styles.round} />
        <Button kind="quiet" icon="play" label="Start a routine" onPress={() => setQuick(true)} style={styles.round} />
      </Card>
    );
  } else if (bySession && session.workout) {
    card = (
      <DoneCard workout={session.workout} kicker={`Session ${session.n}, done${session === doneToday || dateKey(session.workout.finishedAt!) === dateKey(now) ? ' today' : ''}`}>
        {round.next ? (
          <Button label={`Go to session ${round.next.n}`} onPress={() => setPicked(round.next!.at)} style={styles.round} />
        ) : (
          <Button label="Start again at session 1" onPress={() => { startRound(); setPicked(null); }} style={styles.round} />
        )}
      </DoneCard>
    );
  } else if (bySession) {
    list = session.items;
    card = (
      <DayCard kicker={`${session === round.next ? 'Up next, session' : 'Session'} ${session.n} of ${sessions.length}`} title={nameOf(session.routine)} detail={infoOf(session.items, session.routine.restSeconds)} items={session.items}>
        <Button icon="play" label="Start workout" disabled={!session.items.length} ref={mark('start')} onPress={() => start(sessionOf(session.routine, session.items))} style={styles.main} />
        <View style={styles.pair}>
          {change}
          <Button kind="quiet" icon="plus" label="Add exercise" onPress={() => addTo(session.at)} style={styles.half} />
        </View>
      </DayCard>
    );
  } else if (day.workout) {
    card = (
      <DoneCard workout={day.workout} kicker={day.today ? 'Done today' : 'Done'}>
        {day.today && <Button kind="quiet" label="Do another workout" onPress={() => setQuick(true)} style={styles.round} />}
      </DoneCard>
    );
  } else if (day.routine) {
    const r = day.routine;
    const replaces = today.routine && !today.workout ? ` instead of ${nameOf(today.routine)}` : '';
    list = day.items;
    card = (
      <DayCard kicker={day.today ? 'Today' : day.past ? `${WEEKDAYS[day.weekday]}, not done` : WEEKDAYS[day.weekday]} title={nameOf(r)} detail={infoOf(day.items, r.restSeconds)} items={day.items}>
        {day.today ? (
          <Button icon="play" label="Start workout" disabled={!day.items.length} ref={mark('start')} onPress={() => start(sessionOf(r, day.items))} style={styles.main} />
        ) : (
          !today.workout && <Button icon="play" label={`Start it now${replaces}`} disabled={!day.items.length} onPress={() => { moveDay(day.at, today.at); start(sessionOf(r, day.items)); }} style={styles.main} />
        )}
        {!day.past && (
          <View style={styles.pair}>
            {change}
            <Button kind="quiet" icon="plus" label="Add exercise" onPress={() => addTo(day.at)} style={styles.half} />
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

  const spot: WeekDay | SessionDay = bySession && session ? session : day;
  const editable = !!spot.routine && !spot.past;
  // Only for this day or session. Its … menu can change the routine itself.
  const removeOnce = (item: PlanItem, i: number) => {
    const { at } = spot;
    editDay(at, false, (items) => splice(items, i, 1));
    offerUndo(`${getExercise(item.exerciseId)?.name ?? 'Exercise'} removed ${bySession ? 'this time' : day.today ? 'for today' : `this ${WEEKDAYS[day.weekday]}`}`, () => editDay(at, false, (items) => splice(items, i, 0, item)));
  };

  // Small enough for "Workout schedule" to stay on one line beside two buttons.
  const titleSize = width < 480 && { fontSize: width < 390 ? 22 : width < 430 ? 24 : 27, lineHeight: 33 };
  // Asking for the next session means that one, even on a day one was done.
  const show = (sessionsNow: boolean, all: boolean) => {
    setTodayView(sessionsNow, all);
    const s = useStore.getState();
    setPicked(!all && sessionsNow ? (roundOf({ profile: s.profile!, routines }, workouts).next?.at ?? null) : null);
  };
  const buttons = (
    <>
      <ViewMenu bySession={bySession} all={whole} onPick={show} />
      <RoundButton icon="more" label="Quick start" onPress={() => setQuick(true)} />
    </>
  );
  const quickStart = <QuickStartSheet open={quick} week={bySession ? sessions : week} onClose={() => setQuick(false)} />;
  if (whole && bySession && sessions.length) {
    return (
      <Screen
        tab
        fill
        header={
          <Row>
            <View style={{ flex: 1 }}>
              <T v="small" tone="muted">{longDate(now)}</T>
              <T v="title" header style={titleSize}>All sessions</T>
              <T v="small">{round.done} of {sessions.length} done, in order on any day</T>
            </View>
            {buttons}
          </Row>
        }>
        <SessionList sessions={sessions} next={round.next} below={ORDER_BUTTON} onOpen={(d) => setPicked(d.at)} onStart={(d) => start(sessionOf(d.routine, d.items))} />
        <Button kind="quiet" icon="swap" label="Change the order" onPress={() => setOrdering(true)} style={styles.round} />
        <SessionOrderSheet open={ordering} sessions={sessions} started={round.done > 0} onClose={() => setOrdering(false)} />
        {quickStart}
      </Screen>
    );
  }
  if (whole && !bySession) {
    return (
      <Screen
        tab
        fill
        header={
          <Row>
            <View style={{ flex: 1 }}>
              <T v="small" tone="muted">{dayRange(week[0].at, week[6].at)}{planned > 0 && `, ${done} of ${planned} done`}</T>
              <T v="title" header style={titleSize}>This week</T>
            </View>
            {buttons}
          </Row>
        }>
        <WeekList week={week} onOpen={(d) => setPicked(d.at)} onStart={(d) => start(sessionOf(d.routine!, d.items))} />
        {!planned && <Button icon="today" label="Plan my week" onPress={() => router.push('/plan')} style={styles.round} />}
        {quickStart}
      </Screen>
    );
  }

  return (
    <Screen
      tab
      header={
        <Row>
          <View style={{ flex: 1 }}>
            <T v="small" tone="muted">{longDate(bySession ? now : day.at)}</T>
            <T v="title" header style={titleSize}>{bySession ? 'Workout sessions' : day.today ? 'Workout schedule' : WEEKDAYS[day.weekday]}</T>
          </View>
          {buttons}
        </Row>
      }>
      {/* Close under the title, but it scrolls away. */}
      {bySession ? <T v="small" style={styles.under}>Do the next one whenever it suits you.</T> : !profile.hideQuotes && day.today && <T v="small" style={styles.under}>{quoteFor(now)}</T>}
      {bySession ? <SessionStrip sessions={sessions} next={round.next} done={round.done} open={session?.at} onPick={(d) => setPicked(d.at)} /> : <WeekStrip week={week} open={day.at} onPick={(d) => setPicked(d.today && !weekView ? null : d.at)} />}
      <Columns>
        {card}
        <>
          {list.length > 0 && (
            <Card style={{ paddingVertical: 4, gap: 0 }}>
              <SwipeList>
                {list.map((item, i) => (
                  <SwipeRow key={`${item.exerciseId}-${i}`} actions={editable ? [{ icon: 'trash', label: 'Remove', danger: true, onPress: () => removeOnce(item, i) }] : []}>
                    <Joined list={list} index={i}><ItemRow item={item} routineId={spot.routine?.id} first={i === 0 || opensRun(list, i)} onMore={editable ? () => setEditing({ item, copy: copyAt(list, i) }) : undefined} /></Joined>
                  </SwipeRow>
                ))}
              </SwipeList>
            </Card>
          )}
          {(bySession ? !!session && session === round.next && !doneToday : day.today && !day.workout) && (
            <Card style={{ paddingVertical: 6 }}>
              <LinkRow icon="spark" title={recovery?.easy ? 'An easier session might suit you' : 'Not feeling it today?'} detail={recovery?.easy ? recovery.facts.join(' ') : 'Build an easier workout'} onPress={() => router.push('/trainer')} />
            </Card>
          )}
        </>
      </Columns>
      {quickStart}
      <ChangeDaySheet day={changing ? spot : null} onClose={() => setChanging(false)} />
      <DayItemSheet key={spot.at} day={spot} item={editing?.item ?? null} copy={editing?.copy ?? 0} onClose={() => setEditing(null)} />
    </Screen>
  );
}

const timeOf = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** A finished workout, with what to do after it below. */
function DoneCard({ workout: w, kicker, children }: { workout: Workout; kicker: string; children: ReactNode }) {
  const sets = w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  return (
    <DayCard kicker={kicker} title={w.title.trim() || 'Workout'} detail={`${sets ? `${plural(sets, 'set')}, ` : ''}${Math.round(minutesOf(w))} min`} items={w.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length, reps: e.targetReps }))}>
      <Button kind="quiet" icon="check" label="See your workout" onPress={() => router.push({ pathname: '/history/[id]', params: { id: w.id } })} style={styles.main} />
      {children}
    </DayCard>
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
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {week.map((d) => {
        const state = d.workout ? `trained, ${d.workout.title}` : d.routine ? nameOf(d.routine) : 'rest';
        return <Tile key={d.at} letter={shortDate(d.at)[0]} number={new Date(d.at).getDate()} label={`${shortDate(d.at)}${d.today ? ', today' : ''}, ${state}`} done={!!d.workout} on={d.at === open} bright={d.today} dot={d.routine ? (d.past ? 'muted' : 'ink') : undefined} onPress={() => onPick(d)} />;
      })}
    </View>
  );
}

/** The sessions of this round, in order. Tap one to see it. */
function SessionStrip({ sessions, next, done, open, onPick }: { sessions: SessionDay[]; next: SessionDay | null; done: number; open?: When; onPick: (d: SessionDay) => void }) {
  if (!sessions.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Row>
        <T v="label" tone="muted">Sessions in order</T>
        <T v="label" tone="muted">{done} of {sessions.length} done</T>
      </Row>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {sessions.map((d) => <Tile key={d.at} wide number={d.n} label={`Session ${d.n}, ${nameOf(d.routine)}${d.workout ? ', done' : d === next ? ', next' : ''}`} done={!!d.workout} on={d.at === open} bright={d === next} dot={d === next ? 'ink' : 'muted'} onPress={() => onPick(d)} />)}
      </View>
    </View>
  );
}

function Tile({ letter, number, label, done, on, bright, dot, wide, onPress }: { letter?: string; number: number; label: string; done: boolean; on: boolean; bright: boolean; dot?: 'ink' | 'muted'; wide?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} aria-selected={on} onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      {letter && <T v="label" tone={bright ? 'text' : 'muted'}>{letter}</T>}
      <View style={[styles.day, wide && { maxWidth: 'auto' }, { backgroundColor: done ? t.accent : 'rgba(255,255,255,0.05)', borderColor: on ? (done ? t.text : t.ink) : 'transparent' }]}>
        <T v="number" tone={done ? 'onAccent' : on || bright ? 'text' : 'muted'} style={{ fontSize: 17, lineHeight: 20 }}>{number}</T>
        {done ? <Icon name="check" size={14} color={t.onAccent} /> : dot && <View style={{ width: 6, height: 6, borderRadius: 2, marginVertical: 4, backgroundColor: t[dot] }} />}
      </View>
    </Pressable>
  );
}

/** The height of "Change the order" and the gap above it. */
const ORDER_BUTTON = 64;

const styles = StyleSheet.create({
  under: { marginTop: -8 },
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
