import { router, useLocalSearchParams } from 'expo-router';
import { ExerciseList } from '@/components/exercise-list';
import { Screen } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function AddExercise() {
  const { routine } = useLocalSearchParams<{ routine?: string }>();
  return (
    <Screen>
      <ExerciseList
        onPick={(e, locked) => {
          if (locked) return router.push('/premium');
          if (routine) useStore.getState().addToRoutine(routine, e.id);
          else useStore.getState().addExercise(e.id);
          router.back();
        }}
      />
    </Screen>
  );
}
