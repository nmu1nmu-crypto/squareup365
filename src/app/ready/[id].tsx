import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { BackCareAdvice } from '@/components/back-care';
import { ReadyItems, ReadyWords } from '@/components/ready-items';
import { ReadyWeekPage } from '@/components/ready-week';
import { RoutineBar, RoutineHero, STAGE } from '@/components/routine-hero';
import { Button, Card, Columns, Row, Screen, T } from '@/components/ui';
import { RoutineSheet, type RoutineChoice } from '@/components/week-sheets';
import { getExercise } from '@/data/exercises';
import { READY_PAIRS, READY_WEEKS } from '@/data/ready-weeks';
import { READY_ROUTINES } from '@/data/routines';
import { useBySession } from '@/lib/hooks';
import { readyLead } from '@/lib/lead';
import { BACK_CARE, copyOf, kitFor, tipsFor } from '@/lib/routine';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { estimateMinutes, listed } from '@/lib/training';

export default function ReadyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const week = [...READY_WEEKS, ...READY_PAIRS].find((w) => w.id === id);
  return week ? <ReadyWeekPage week={week} /> : <ReadyRoutinePage id={id} />;
}

function ReadyRoutinePage({ id }: { id: string }) {
  const profile = useStore((s) => s.profile)!;
  const active = useStore((s) => s.active);
  const { start, createRoutine } = useStore.getState();
  const mine = useStore((s) => s.routines.find((x) => x.readyId === id && listed(x)));
  const bySession = useBySession();
  const [added, setAdded] = useState<RoutineChoice | null>(null);
  const r = READY_ROUTINES.find((x) => x.id === id);
  if (!r) return <Redirect href="/ready" />;

  const kit = kitFor(r.items);
  const missing = r.items.map((i) => getExercise(i.exerciseId)!).filter((ex) => !fits(ex, profile));

  return (
    <Screen
      hero={{ color: STAGE, bar: <RoutineBar fallback="/ready" />, content: (
        <RoutineHero exerciseId={readyLead(r.id)} height={300}>
          <ReadyWords card={r} facts={[[estimateMinutes(r.items, r.restSeconds), 'minutes'], [r.timesPerWeek, bySession ? 'times a week' : 'days a week'], [r.restSeconds, 'seconds rest']]} kit={kit} />
        </RoutineHero>
      ) }}
      footer={
        <Row>
          <Button kind="quiet" icon={mine ? 'edit' : 'plus'} label={mine ? 'Open mine' : 'Add to mine'} style={{ flex: 1 }} onPress={() => (mine ? router.push({ pathname: '/routine/[id]', params: { id: mine.id } }) : setAdded({ id: createRoutine(copyOf(r)), mode: 'added' }))} />
          <Button icon="play" label={active ? 'Workout in progress' : 'Start now'} disabled={!!active} style={{ flex: 1 }} onPress={() => { start({ title: r.title, items: r.items, restSeconds: r.restSeconds, routineId: r.id }); router.dismissTo('/'); }} />
        </Row>
      }>
      {r.id === BACK_CARE && <BackCareAdvice />}
      <Columns>
        <Card style={{ gap: 6 }}>
          <T v="heading" header>Exercises</T>
          <ReadyItems items={r.items} />
          {missing.length > 0 && <T v="small" tone="soft">Your equipment here doesn’t cover {missing.map((m) => m.name.toLowerCase()).join(', ')}. Add this to yours to swap {missing.length === 1 ? 'it' : 'them'}.</T>}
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
