import { router } from 'expo-router';
import { ExerciseList } from '@/components/exercise-list';
import { Button, Card, LinkRow, Row, Screen, T } from '@/components/ui';

export default function Exercises() {
  return (
    <Screen
      tab
      header={
        <Row>
          <T v="title" header style={{ flex: 1 }}>Exercises</T>
          <Button kind="quiet" icon="plus" label="New" onPress={() => router.push('/custom-exercise')} style={{ minHeight: 46 }} />
        </Row>
      }>
      <Card style={{ paddingVertical: 6 }}>
        <LinkRow icon="heart" title="Back care" detail="Gentle moves, with advice to read first" onPress={() => router.push('/back-care')} />
        <LinkRow icon="figure" title="Stretch & mobility" detail="Warm up before training, stretch after" onPress={() => router.push('/stretch')} />
      </Card>
      <ExerciseList tour onPick={(e, locked) => (locked ? router.push('/premium') : router.push({ pathname: '/exercise/[id]', params: { id: e.id } }))} />
    </Screen>
  );
}
