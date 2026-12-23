import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ExerciseList } from '@/components/exercise-list';
import { Screen } from '@/components/ui';
import { AddToDaySheet } from '@/components/week-sheets';
import { getExercise } from '@/data/exercises';
import { changeItem } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { startSets, targetReps } from '@/lib/training';
import type { PlanItem } from '@/lib/types';

/**
 * Picks an exercise for the current workout, a routine, or a day in the week. With `swap` it takes the place of that
 * exercise, on that day only unless `every` is set. `live` is its place in the current workout.
 */
export default function AddExercise() {
  const { routine, day, live, swap, copy, every } = useLocalSearchParams<{ routine?: string; day?: string; live?: string; swap?: string; copy?: string; every?: string }>();
  const [picked, setPicked] = useState<string | null>(null);
  const old = getExercise(swap ?? '');
  return (
    <Screen>
      {swap && <Stack.Screen options={{ title: `Swap ${old?.name ?? 'exercise'}` }} />}
      <ExerciseList
        // Something for the same muscles is the likeliest swap.
        startAt={old?.bodyPart}
        without={swap}
        onPick={(e, locked) => {
          if (locked) return router.push('/premium');
          const { addExercise, addToRoutine, swapExercise, updateRoutine, routines, editDay, profile } = useStore.getState();
          if (day && !swap) return setPicked(e.id);
          const swapped = (items: PlanItem[]) => changeItem(items, swap!, Number(copy ?? 0), { exerciseId: e.id, sets: startSets(e), reps: targetReps(e, profile!.goal) });
          if (live) swapExercise(Number(live), e.id);
          else if (day && swap) editDay(Number(day), every === '1', swapped);
          else if (routine && swap) updateRoutine(routine, { items: swapped(routines.find((r) => r.id === routine)!.items) });
          else if (routine) addToRoutine(routine, e.id);
          else addExercise(e.id);
          router.back();
        }}
      />
      {day && <AddToDaySheet at={Number(day)} exerciseId={picked} onClose={() => setPicked(null)} onAdded={() => { setPicked(null); router.back(); }} />}
    </Screen>
  );
}
