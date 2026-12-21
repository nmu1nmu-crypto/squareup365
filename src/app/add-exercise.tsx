import { router } from 'expo-router';
import { ExerciseList } from '@/components/exercise-list';
import { Screen } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function AddExercise() {
  return (
    <Screen>
      <ExerciseList
        onPick={(e, locked) => {
          if (locked) return router.push('/premium');
          useStore.getState().addExercise(e.id);
          router.back();
        }}
      />
    </Screen>
  );
}
