import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ExerciseList } from '@/components/exercise-list';
import { Screen } from '@/components/ui';
import { AddToDaySheet } from '@/components/week-sheets';
import { changeItem } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { startSets, targetReps } from '@/lib/training';

/**
 * Picks an exercise for the current workout, a routine, or a day in the week. With `swap` it takes the place of that
 * exercise, on that day only unless `every` is set.
 */
export default function AddExercise() {
  const { routine, day, swap, copy, every } = useLocalSearchParams<{ routine?: string; day?: string; swap?: string; copy?: string; every?: string }>();
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <Screen>
      <ExerciseList
        onPick={(e, locked) => {
          if (locked) return router.push('/premium');
          const { addExercise, addToRoutine, editDay, profile } = useStore.getState();
          if (day && !swap) return setPicked(e.id);
          if (day && swap) editDay(Number(day), every === '1', (items) => changeItem(items, swap, Number(copy ?? 0), { exerciseId: e.id, sets: startSets(e), reps: targetReps(e, profile!.goal) }));
          else if (routine) addToRoutine(routine, e.id);
          else addExercise(e.id);
          router.back();
        }}
      />
      {day && <AddToDaySheet at={Number(day)} exerciseId={picked} onClose={() => setPicked(null)} onAdded={() => { setPicked(null); router.back(); }} />}
    </Screen>
  );
}
