import { router } from 'expo-router';
import { ExerciseList } from '@/components/exercise-list';
import { Screen, T } from '@/components/ui';

export default function Exercises() {
  return (
    <Screen tab>
      <T v="title" header>Exercises</T>
      <ExerciseList onPick={(e, locked) => (locked ? router.push('/premium') : router.push({ pathname: '/exercise/[id]', params: { id: e.id } }))} />
    </Screen>
  );
}
