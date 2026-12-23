import { BackCareAdvice } from '@/components/back-care';
import { ExerciseRow } from '@/components/exercise-row';
import { Card, Columns, Screen, T } from '@/components/ui';
import { EXERCISES } from '@/data/exercises';
import { startSets } from '@/lib/training';

/** Gentle floor exercises, kept apart from the rest because they come with advice to read first. */
export default function BackCare() {
  return (
    <Screen>
      <Columns>
        <BackCareAdvice />
        <Card style={{ gap: 6 }}>
          <T v="heading" header>Exercises</T>
          <T v="small" tone="muted">Gentle ways to start. Your physiotherapist may suggest different numbers.</T>
          {EXERCISES.filter((e) => e.backCare).map((e) => <ExerciseRow key={e.id} exercise={e} sets={Math.min(2, startSets(e))} />)}
        </Card>
      </Columns>
    </Screen>
  );
}
