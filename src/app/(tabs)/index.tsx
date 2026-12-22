import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Ring } from '@/components/charts';
import { Poster } from '@/components/demo';
import { Button, Card, Chip, Columns, IconButton, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, getExercise } from '@/data/exercises';
import { quoteFor } from '@/data/quotes';
import { coachNotes } from '@/lib/coach';
import { loadLabel, longDate, plural } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { PLACES } from '@/lib/options';
import { addWeeks, goalProgress, weekSummary } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { TRAINER_NAME } from '@/lib/trainer';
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
  const parts = [...new Set(items.map((i) => BODY_PART_LABEL[i.exercise.bodyPart]))];
  const thisWeek = weekSummary(workouts, now);
  // For the first half of the week, last week's summary is the interesting one.
  const early = (new Date(now).getDay() + 6) % 7 < 3;
  const lastWeek = weekSummary(workouts, addWeeks(weekStart(now).getTime(), -1));
  const recap = early && lastWeek.count > 0 ? { s: lastWeek, ago: 1 } : thisWeek.count > 0 ? { s: thisWeek, ago: 0 } : null;
  const hero = items.find((i) => i.exercise.id === 'incline-press') ?? items[0];

  return (
    <Screen tab>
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
          <Card>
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
            <Row style={{ justifyContent: 'space-around' }}>
              {goalProgress(workouts, profile, now).map((g) => <Ring key={g.key} done={g.done} target={g.target} label={g.label} />)}
            </Row>
            <LinkRow icon="trophy" title="Goals and awards" onPress={() => router.push('/goals')} />
          </Card>
          <Segmented label="Where you’re training" options={PLACES} value={profile.place} onChange={(place) => updateProfile({ place })} />
          <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
            <View style={styles.hero}>
              <Poster exercise={hero.exercise} />
            </View>
            <View style={{ padding: 18, gap: 12 }}>
              <Row style={{ alignItems: 'baseline' }}>
                <T v="heading" header style={{ flex: 1 }}>{active ? active.title : session.title}</T>
                {!active && <T v="small" tone="muted">{estimateMinutes(session.items)} min</T>}
              </Row>
              <T v="small">{active ? 'You have a workout in progress.' : session.note}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {!active && parts.map((p) => <Chip key={p} label={p} />)}
              </View>
              <Button icon="play" label={active ? 'Continue workout' : 'Start workout'} onPress={() => { start(); router.navigate('/workout'); }} />
            </View>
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

const styles = StyleSheet.create({
  hero: { height: 200, backgroundColor: '#000' },
  line: { borderTopWidth: 1, paddingTop: 12 },
});
