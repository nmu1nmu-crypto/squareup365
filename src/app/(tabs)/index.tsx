import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BodyMap } from '@/components/body-map';
import { DashRing } from '@/components/charts';
import { Icon } from '@/components/icon';
import { Button, Card, Columns, IconButton, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, getExercise } from '@/data/exercises';
import { quoteFor } from '@/data/quotes';
import { coachNotes } from '@/lib/coach';
import { loadLabel, longDate, plural, shortDate, volume } from '@/lib/format';
import { useLayout, useNow } from '@/lib/hooks';
import { PLACES } from '@/lib/options';
import { addWeeks, weekDays, weekSummary } from '@/lib/progress';
import { goalsOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { FONT, useTheme } from '@/lib/theme';
import { partLevels, TRAINER_NAME } from '@/lib/trainer';
import { daysTrainedInYear, estimateMinutes, nextSession, suggest, weekStart, weekStreak } from '@/lib/training';

export default function Today() {
  const t = useTheme();
  const now = useNow(60_000);
  const profile = useStore((s) => s.profile)!;
  const plan = useStore((s) => s.plan)!;
  const workouts = useStore((s) => s.workouts);
  const active = useStore((s) => s.active);
  const { start, updateProfile } = useStore.getState();

  const { session, index } = nextSession(plan, workouts);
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
  const shownParts = [...new Set(shownItems.map((i) => BODY_PART_LABEL[getExercise(i.exerciseId)!.bodyPart]))];
  const numbers = [['Sets', `${thisWeek.sets}`], ['Reps', `${thisWeek.reps}`], ['Volume', volume(thisWeek.volume, profile.unit)], ['Time', `${thisWeek.minutes} min`]];

  return (
    <Screen
      tab
      panel={
        <SafeAreaView edges={['left', 'right', 'bottom']}>
          <View style={[styles.go, { backgroundColor: t.raised }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={active ? `${title}, in progress` : `${title}, up next. Choose another session`} onPress={() => router.navigate('/workout')} style={styles.choose}>
              <View style={{ flexShrink: 1 }}>
                <T v="strong" numberOfLines={1}>{title}</T>
                <T v="label" tone="body" numberOfLines={1} style={{ fontFamily: FONT.body }}>{active ? 'In progress' : `${plural(items.length, 'exercise')}, ${estimateMinutes(session.items)} min`}</T>
              </View>
              {!active && <Icon name="down" size={18} color={t.body} />}
            </Pressable>
            <Button label={active ? 'Continue' : 'Start workout'} onPress={() => { start(); router.navigate('/workout'); }} style={{ minHeight: 50, borderRadius: 25 }} />
          </View>
        </SafeAreaView>
      }>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="small" tone="muted">{longDate(now)}</T>
          <T v="title" header>Ready to square up?</T>
          {!profile.hideQuotes && <T v="small">{quoteFor(now)}</T>}
        </View>
        <IconButton icon="user" label="Settings" active onPress={() => router.push('/settings')} />
      </Row>
      <Columns>
        <>
          <Week days={weekDays(workouts, now)} />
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
            <View style={styles.stats}>
              {numbers.map(([label, value], i) => (
                <View key={label} accessible accessibilityLabel={`${label} this week: ${value}`} style={{ width: '50%' }}>
                  <T v="small" tone="muted">{label}</T>
                  <T v="number" numberOfLines={1} style={{ color: t.data[i] }}>{value}</T>
                </View>
              ))}
            </View>
          </Card>
          <Segmented label="Where you’re training" options={PLACES} value={profile.place} onChange={(place) => updateProfile({ place })} />
          <Card style={{ flexDirection: stacked ? 'column' : 'row', padding: 0, gap: 0, overflow: 'hidden', backgroundColor: '#000' }}>
            <View style={[!stacked && { flex: 1 }, { paddingTop: 18, paddingLeft: 18, gap: 10, justifyContent: 'space-between' }, !stacked && { paddingBottom: 18 }]}>
              <View>
                <T v="small" tone="soft">{active ? 'In progress' : 'Up next'}</T>
                <T v="title" header>{title}</T>
              </View>
              <T v="small">{shownParts.join(stacked ? ', ' : '\n')}</T>
            </View>
            <View style={{ marginVertical: 8 }}><BodyMap levels={partLevels(shownItems)} height={width < 380 ? 190 : 224} /></View>
          </Card>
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
              <T v="small" tone="muted">{index + 1} of {plan.sessions.length}</T>
            </Row>
            {items.map((i) => {
              const s = suggest(i.exercise, i.reps, workouts, profile);
              return (
                <Row key={i.exerciseId} style={[styles.line, { borderColor: t.line }]}>
                  <View style={{ flex: 1 }}>
                    <T v="strong">{i.exercise.name}</T>
                    <T v="small" tone="muted">{i.sets} × {s.reps} · {loadLabel(i.exercise, s.kg, profile.unit)}</T>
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
            {coachNotes(workouts, now).map((n) => <T key={n} v="small">{n}</T>)}
            <Button kind="quiet" icon="spark" label="Build a different session" onPress={() => router.push('/trainer')} />
          </Card>
        </>
      </Columns>
    </Screen>
  );
}

/** This week at a glance. A day you trained opens that workout. */
function Week({ days }: { days: ReturnType<typeof weekDays> }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {days.map((d) => {
        const done = d.workoutId !== null;
        return (
          <Pressable
            key={d.at}
            accessibilityRole={done ? 'button' : 'text'}
            accessibilityLabel={`${shortDate(d.at)}${d.today ? ', today' : ''}${done ? ', trained. Open workout' : ''}`}
            disabled={!done}
            onPress={() => router.push({ pathname: '/history/[id]', params: { id: d.workoutId! } })}
            style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <T v="label" tone={d.today ? 'text' : 'muted'}>{shortDate(d.at)[0]}</T>
            <View style={[styles.day, { backgroundColor: done ? t.accent : 'rgba(255,255,255,0.05)', borderColor: d.today ? (done ? t.text : t.accent) : 'transparent' }]}>
              <T v="number" tone={done ? 'onAccent' : d.today ? 'text' : 'muted'} style={{ fontSize: 17, lineHeight: 20 }}>{new Date(d.at).getDate()}</T>
              {done && <Icon name="check" size={14} color={t.onAccent} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { width: '100%', maxWidth: 52, height: 52, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  stats: { flexGrow: 1, flexBasis: 150, maxWidth: 260, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  go: { width: '92%', maxWidth: 560, alignSelf: 'center', marginVertical: 8, minHeight: 62, borderRadius: 31, padding: 6, paddingLeft: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  choose: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  line: { borderTopWidth: 1, paddingTop: 12 },
});
