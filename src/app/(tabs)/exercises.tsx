import { router } from 'expo-router';
import { ExerciseList } from '@/components/exercise-list';
import { Button, Row, Screen, T } from '@/components/ui';

export default function Exercises() {
  return (
    <Screen tab>
      <Row>
        <T v="title" header style={{ flex: 1 }}>Exercises</T>
        <Button kind="quiet" icon="plus" label="New" onPress={() => router.push('/custom-exercise')} style={{ minHeight: 46 }} />
      </Row>
      <ExerciseList map onPick={(e, locked) => (locked ? router.push('/premium') : router.push({ pathname: '/exercise/[id]', params: { id: e.id } }))} />
    </Screen>
  );
}
