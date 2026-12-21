import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Poster } from '@/components/demo';
import { Bar, Button, Card, Chip, Columns, IconButton, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, getExercise } from '@/data/exercises';
import { coachNotes } from '@/lib/coach';
import { loadLabel, longDate, plural } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { PLACES } from '@/lib/options';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { daysTrainedInYear, estimateMinutes, nextSession, suggest, weekStreak } from '@/lib/training';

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
  const hero = items.find((i) => i.exercise.id === 'incline-press') ?? items[0];

  return (
    <Screen tab>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="small" tone="muted">{longDate(now)}</T>
          <T v="title" header>Ready to square up?</T>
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
            <Bar fraction={days / 365} />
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
              const s = suggest(i.exercise, i.reps, workouts, profile.place);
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
          <Card tinted>
            <T v="strong" tone="soft">Coach</T>
            {coachNotes(workouts, now).map((n) => <T key={n} v="small">{n}</T>)}
            <Button kind="quiet" icon="spark" label="Open coach" onPress={() => router.push('/coach')} />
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
