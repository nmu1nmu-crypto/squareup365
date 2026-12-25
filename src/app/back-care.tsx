import { router } from 'expo-router';
import { BackCareAdvice } from '@/components/back-care';
import { ExerciseRow } from '@/components/exercise-row';
import { Card, Columns, LinkRow, Screen, T } from '@/components/ui';
import { EXERCISES } from '@/data/exercises';
import { READY_ROUTINES } from '@/data/routines';
import { BACK_CARE, infoOf } from '@/lib/routine';
import { startSets } from '@/lib/training';

const ROUTINE = READY_ROUTINES.find((r) => r.id === BACK_CARE)!;

/** Gentle floor exercises, kept apart from the rest because they come with advice to read first. */
export default function BackCare() {
  return (
    <Screen>
      <Columns>
        <>
          <BackCareAdvice />
          <Card style={{ gap: 6 }}>
            <T v="heading" header>Do them as a routine</T>
            <LinkRow icon="heart" title={ROUTINE.title} detail={infoOf(ROUTINE.items, ROUTINE.restSeconds)} onPress={() => router.push({ pathname: '/ready/[id]', params: { id: ROUTINE.id } })} />
          </Card>
        </>
        <Card style={{ gap: 6 }}>
          <T v="heading" header>Exercises</T>
          <T v="small" tone="muted">Gentle ways to start. Your physiotherapist may suggest different numbers.</T>
          {EXERCISES.filter((e) => e.backCare).map((e) => <ExerciseRow key={e.id} exercise={e} sets={Math.min(2, startSets(e))} />)}
        </Card>
      </Columns>
    </Screen>
  );
}
