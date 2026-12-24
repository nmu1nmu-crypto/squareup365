import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Poster } from '@/components/demo';
import { CardText, HeroFact, LevelPill, RoutineHero } from '@/components/routine-hero';
import { Button, Card, Columns, LinkRow, Row, Screen, T } from '@/components/ui';
import { RoutineSheet, type RoutineChoice } from '@/components/week-sheets';
import { kitLabel } from '@/data/equipment';
import { getExercise } from '@/data/exercises';
import { LEVEL_FOR, READY_ROUTINES } from '@/data/routines';
import { CARD_COLORS } from '@/lib/card-colors';
import { dose } from '@/lib/format';
import { goalOf } from '@/lib/options';
import { copyOf, readyColor, tipsFor } from '@/lib/routine';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { estimateMinutes, listed } from '@/lib/training';

/** Exercises where a sturdy chair does the job of a bench. */
const CHAIR_WILL_DO = ['one-arm-row', 'shoulder-press', 'bench-dip', 'split-squat', 'step-up'];

export default function ReadyRoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useStore((s) => s.profile)!;
  const active = useStore((s) => s.active);
  const { start, createRoutine } = useStore.getState();
  const mine = useStore((s) => s.routines.find((x) => x.readyId === id && listed(x)));
  const [added, setAdded] = useState<RoutineChoice | null>(null);
  const r = READY_ROUTINES.find((x) => x.id === id);
  if (!r) return <Redirect href="/ready" />;

  const goal = goalOf(r.goal);
  const exercises = r.items.map((i) => ({ ...i, ex: getExercise(i.exerciseId)! }));
  const chair = exercises.every((e) => CHAIR_WILL_DO.includes(e.exerciseId) || !e.ex.needs.some((group) => group[0] === 'bench'));
  // One item from each group is enough, so list the plainest one.
  const kit = [...new Set(exercises.flatMap((e) => e.ex.needs.map((group) => group[0])))].map((k) => (k === 'bench' && chair ? 'Bench or sturdy chair' : kitLabel(k)));
  const missing = exercises.filter((e) => !fits(e.ex, profile));

  return (
    <Screen
      hero={{ color: CARD_COLORS[readyColor(r)].fill, content: (
        <RoutineHero color={readyColor(r)} fallback="/ready">
          <CardText size={32} strong>{r.title}</CardText>
          <View style={styles.level}>
            <LevelPill label={r.level} />
            <CardText size={14}>{LEVEL_FOR[r.level]}</CardText>
          </View>
          <CardText size={16}>{r.note}</CardText>
          <View style={{ gap: 8 }}>
            <HeroFact icon={goal.icon}>{goal.label}: {goal.aim.toLowerCase()}</HeroFact>
            <HeroFact icon="workout">About {estimateMinutes(r.items, r.restSeconds)} minutes</HeroFact>
            <HeroFact icon="calendar">{r.timesPerWeek} times a week</HeroFact>
            <HeroFact icon="exercises">{kit.length ? kit.join(', ') : 'No equipment'}</HeroFact>
          </View>
        </RoutineHero>
      ) }}
      footer={
        <Row>
          <Button kind="quiet" icon={mine ? 'edit' : 'plus'} label={mine ? 'Open mine' : 'Add to mine'} style={{ flex: 1 }} onPress={() => (mine ? router.push({ pathname: '/routine/[id]', params: { id: mine.id } }) : setAdded({ id: createRoutine(copyOf(r)), mode: 'added' }))} />
          <Button icon="play" label={active ? 'Workout in progress' : 'Start now'} disabled={!!active} style={{ flex: 1 }} onPress={() => { start({ title: r.title, items: r.items, restSeconds: r.restSeconds, routineId: r.id }); router.dismissTo('/'); }} />
        </Row>
      }>
      <Columns>
        <Card style={{ gap: 6 }}>
          <T v="heading" header>Exercises</T>
          {exercises.map((e) => (
            <View key={e.exerciseId} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.thumb}><Poster exercise={e.ex} compact /></View>
              <View style={{ flex: 1 }}>
                <LinkRow title={e.ex.name} detail={`${dose(e.ex, e.sets, e.reps)}${e.ex.perSide ? ' a side' : ''}`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })} />
              </View>
            </View>
          ))}
          {missing.length > 0 && <T v="small" tone="soft">Your equipment here doesn’t cover {missing.map((m) => m.ex.name.toLowerCase()).join(', ')}. Add this to yours to swap {missing.length === 1 ? 'it' : 'them'}.</T>}
        </Card>
        <Card>
          <T v="heading" header>How to do it</T>
          {tipsFor(r).map((tip) => <T key={tip}>{tip}</T>)}
          <T v="small" tone="muted">Add it to your routines to change anything.</T>
        </Card>
      </Columns>
      <RoutineSheet choice={added} onClose={() => setAdded(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  level: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  thumb: { width: 84, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
});
