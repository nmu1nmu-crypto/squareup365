import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { DashRing, Numbers } from '@/components/charts';
import { Icon } from '@/components/icon';
import { Button, Card, Columns, IconButton, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import { getExercise } from '@/data/exercises';
import { quoteFor } from '@/data/quotes';
import { coachNotes } from '@/lib/coach';
import { dose, loadLabel, longDate, plural, shortDate, volumeShort } from '@/lib/format';
import { useReadiness } from '@/lib/health-sync';
import { useLayout, useNow } from '@/lib/hooks';
import { PLACES } from '@/lib/options';
import { addWeeks, weekDays, weekSummary } from '@/lib/progress';
import { goalsOf, weekdaysOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { partLevels, TRAINER_NAME } from '@/lib/trainer';
import { daysTrainedInYear, estimateMinutes, nextRoutine, nextSession, suggest, weekStart, weekStreak, type Session } from '@/lib/training';

export default function Today() {
  const t = useTheme();
  const now = useNow(60_000);
  const profile = useStore((s) => s.profile)!;
  const plan = useStore((s) => s.plan)!;
  const workouts = useStore((s) => s.workouts);
  const active = useStore((s) => s.active);
  const { start, updateProfile } = useStore.getState();
  const recovery = useReadiness();

  const routines = useStore((s) => s.routines);
  const planned = nextSession(plan, workouts);
  // People who make their own workouts see those first, once there is one with exercises in it.
  const routine = profile.own ? nextRoutine(routines, workouts) : null;
  const session: Session = routine ? { title: routine.title.trim() || 'My routine', items: routine.items, routineId: routine.id, restSeconds: routine.restSeconds } : planned.session;
  const days = daysTrainedInYear(workouts, now);
  const streak = weekStreak(workouts, now);
  const items = session.items.map((i) => ({ ...i, exercise: getExercise(i.exerciseId)! }));
  const thisWeek = weekSummary(workouts, now);
  // For the first half of the week, last week's summary is the interesting one.
  const early = (new Date(now).getDay() + 6) % 7 < 3;
  const lastWeek = weekSummary(workouts, addWeeks(weekStart(now).getTime(), -1));
  const recap = early && lastWeek.count > 0 ? { s: lastWeek, ago: 1 } : thisWeek.count > 0 ? { s: thisWeek, ago: 0 } : null;
  const goal = goalsOf(profile).week;
  const { width, two, wide } = useLayout();
  // Two narrow columns, as on an open foldable, have no room for words beside the figures.
  const stacked = two && !wide;
  const title = active ? active.title.trim() || 'Workout' : session.title;
  const shownItems = active ? active.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length, reps: e.targetReps })) : session.items;
  const numbers: [string, string][] = [['Sets', `${thisWeek.sets}`], ['Reps', `${thisWeek.reps}`], ['Volume', volumeShort(thisWeek.volume, profile.unit)], ['Time', `${thisWeek.minutes} min`]];

  return (
    <Screen tab>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="small" tone="muted">{longDate(now)}</T>
          <T v="title" header>Ready to square up?</T>
          {!profile.hideQuotes && <T v="small">{quoteFor(now)}</T>}
        </View>
      </Row>
      <Columns>
        <>
          <Week days={weekDays(workouts, now)} planned={(!profile.own && weekdaysOf(profile)) || []} />
          <Card style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-around', gap: 18 }}>
            <View accessible accessibilityLabel={`${thisWeek.count} of ${goal} workouts this week`}>
              <DashRing size={132} fraction={thisWeek.count / goal} dashes={18} stroke={7} round color={t.accent} track={t.raised}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <T v="hero" style={{ fontSize: 38, lineHeight: 42 }}>{thisWeek.count}</T>
                  <T v="number" tone="muted">/{goal}</T>
                </View>
                <T v="label" tone="body">this week</T>
              </DashRing>
            </View>
            <Numbers when=" this week" items={numbers} />
          </Card>
          <Card style={{ padding: 0, paddingBottom: 14, gap: 4, overflow: 'hidden', backgroundColor: '#000' }}>
            <View style={{ flexDirection: stacked ? 'column' : 'row' }}>
              <View style={[!stacked && { flex: 1, paddingBottom: 14 }, { paddingTop: 18, paddingLeft: 18, gap: 10, justifyContent: 'space-between' }]}>
                <View>
                  <T v="small" tone="soft">{active ? 'In progress' : 'Up next'}</T>
                  <T v="title" header>{title}</T>
                </View>
                <T v="small">{active ? plural(shownItems.length, 'exercise') : `${plural(items.length, 'exercise')}${stacked ? ', ' : '\n'}${estimateMinutes(session.items)} min`}</T>
              </View>
              <View style={{ marginTop: 8 }}><BodyMap levels={partLevels(shownItems)} height={width < 380 ? 190 : 224} /></View>
            </View>
            <Button icon="play" label={active ? 'Continue workout' : 'Start workout'} onPress={() => { start(session); router.navigate('/workout'); }} style={{ marginHorizontal: 14, borderRadius: 26 }} />
          </Card>
          <Segmented label="Where you’re training" options={PLACES} value={profile.place} onChange={(place) => updateProfile({ place })} />
          <Card style={{ paddingBottom: 6 }}>
            <Row style={{ alignItems: 'flex-end' }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <T v="hero" tone="accent">{days}</T>
                <T v="small" tone="muted">/ 365 days</T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T v="small" tone="muted">Streak</T>
                <T v="number">{plural(streak, 'week')}</T>
              </View>
            </Row>
            <LinkRow icon="trophy" title="Goals and awards" onPress={() => router.push('/goals')} />
          </Card>
        </>
        <>
          <Card>
            <Row>
              <T v="heading" header>{active ? 'Next session' : 'In this session'}</T>
              <T v="small" tone="muted">{routine ? 'Your routine' : `${planned.index + 1} of ${plan.sessions.length}`}</T>
            </Row>
            {items.map((i) => {
              const s = suggest(i.exercise, i.reps, workouts, profile);
              return (
                <Row key={i.exerciseId} style={[styles.line, { borderColor: t.line }]}>
                  <View style={{ flex: 1 }}>
                    <T v="strong">{i.exercise.name}</T>
                    <T v="small" tone="muted">{dose(i.exercise, i.sets, s.reps)} · {loadLabel(i.exercise, s.kg, profile.unit)}</T>
                  </View>
                  <IconButton icon="chevron" label={`${i.exercise.name} details`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: i.exerciseId } })} />
                </Row>
              );
            })}
          </Card>
          {recap && (
            <Card style={{ paddingVertical: 6 }}>
              <LinkRow icon="stats" title={recap.ago ? 'Last week’s summary' : 'Your week so far'} detail={`${plural(recap.s.count, 'workout')}, ${plural(recap.s.sets, 'set')}${recap.s.bests.length ? `, ${plural(recap.s.bests.length, 'new best')}` : ''}`} onPress={() => router.push({ pathname: '/week', params: { ago: String(recap.ago) } })} />
            </Card>
          )}
          <Card tinted>
            <T v="strong" tone="soft">{TRAINER_NAME}</T>
            {recovery?.easy && <T v="small">An easier session might suit you today. {recovery.facts.join(' ')}</T>}
            {coachNotes(workouts, now).map((n) => <T key={n} v="small">{n}</T>)}
            <Button kind="quiet" icon="spark" label={recovery?.easy ? 'Build an easier session' : 'Build a different session'} onPress={() => router.push('/trainer')} />
          </Card>
        </>
      </Columns>
    </Screen>
  );
}

/** This week at a glance. A day you trained opens that workout. */
function Week({ days, planned }: { days: ReturnType<typeof weekDays>; planned: number[] }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {days.map((d, i) => {
        const due = planned.includes(i);
        const done = d.workoutId !== null;
        return (
          <Pressable
            key={d.at}
            accessibilityRole={done ? 'button' : 'text'}
            accessibilityLabel={`${shortDate(d.at)}${d.today ? ', today' : ''}${done ? ', trained. Open workout' : due ? ', training day' : ''}`}
            disabled={!done}
            onPress={() => router.push({ pathname: '/history/[id]', params: { id: d.workoutId! } })}
            style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <T v="label" tone={d.today ? 'text' : 'muted'}>{shortDate(d.at)[0]}</T>
            <View style={[styles.day, { backgroundColor: done ? t.accent : 'rgba(255,255,255,0.05)', borderColor: d.today ? (done ? t.text : t.accent) : 'transparent' }]}>
              <T v="number" tone={done ? 'onAccent' : d.today ? 'text' : 'muted'} style={{ fontSize: 17, lineHeight: 20 }}>{new Date(d.at).getDate()}</T>
              {done ? <Icon name="check" size={14} color={t.onAccent} /> : due && <View style={{ width: 6, height: 6, borderRadius: 2, marginVertical: 4, backgroundColor: t.accent }} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { width: '100%', maxWidth: 52, height: 52, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  line: { borderTopWidth: 1, paddingTop: 12 },
});
