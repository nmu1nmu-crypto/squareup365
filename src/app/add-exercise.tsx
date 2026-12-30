import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { ExerciseList } from '@/components/exercise-list';
import { Icon } from '@/components/icon';
import { SlideBar } from '@/components/sheet';
import { Screen, T } from '@/components/ui';
import { AddToDaySheet } from '@/components/week-sheets';
import { getExercise } from '@/data/exercises';
import { changeItem } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { startSets, targetReps } from '@/lib/training';
import { useTheme } from '@/lib/theme';
import type { PlanItem } from '@/lib/types';
import { alreadyIn, focusIn, whenOf } from '@/lib/week';

/**
 * Picks an exercise for the current workout, a routine, or a day or session in the week. With `swap` it takes the place of that
 * exercise, on that day only unless `every` is set. `live` is its place in the current workout.
 */
export default function AddExercise() {
  const { routine, day, live, swap, copy, every } = useLocalSearchParams<{ routine?: string; day?: string; live?: string; swap?: string; copy?: string; every?: string }>();
  const [picked, setPicked] = useState<string | null>(null);
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const active = useStore((s) => s.active);
  const added = useMemo(() => alreadyIn({ routine, day, every }, { profile, routines }, active), [routine, day, every, profile, routines, active]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const old = getExercise(swap ?? '');
  const title = swap ? `Swap ${old?.name ?? 'exercise'}` : 'Add exercise';
  return (
    <Screen>
      <Stack.Screen
        options={{
          title,
          // iPhones and iPads close this page when it is slid down, so it gets the same bar as the menus.
          ...(Platform.OS === 'ios' && {
            headerTitle: () => (
              <View style={{ alignItems: 'center', gap: 5 }}>
                <SlideBar />
                <T v="strong" header numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 17, lineHeight: 22 }}>{title}</T>
              </View>
            ),
          }),
          // A modal gets no back button of its own.
          headerLeft: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={back} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
              <Icon name="back" size={24} color={t.accent} />
            </Pressable>
          ),
        }}
      />
      <ExerciseList
        // Something for the same muscles is the likeliest swap, and what a routine trains is the likeliest to add.
        startAt={old ? [old.bodyPart] : focusIn({ routine, day }, { profile, routines }, active)}
        without={swap}
        added={added}
        onPick={(e, locked) => {
          if (locked) return router.push('/premium');
          const { addExercise, addToRoutine, swapExercise, updateRoutine, editDay } = useStore.getState();
          if (day && !swap) return setPicked(e.id);
          const swapped = (items: PlanItem[]) => changeItem(items, swap!, Number(copy ?? 0), { exerciseId: e.id, sets: startSets(e), reps: targetReps(e, profile) });
          if (live) swapExercise(Number(live), e.id);
          else if (day && swap) editDay(whenOf(day), every === '1', swapped);
          else if (routine && swap) updateRoutine(routine, { items: swapped(routines.find((r) => r.id === routine)!.items) });
          else if (routine) addToRoutine(routine, e.id);
          else addExercise(e.id);
          back();
        }}
      />
      {day && <AddToDaySheet at={whenOf(day)} exerciseId={picked} onClose={() => setPicked(null)} onAdded={() => { setPicked(null); back(); }} />}
    </Screen>
  );
}
