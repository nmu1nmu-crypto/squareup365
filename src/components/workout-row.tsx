import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { plural, shortDate, volume } from '@/lib/format';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { workoutVolume } from '@/lib/training';
import type { Workout } from '@/lib/types';
import { Icon } from './icon';
import { T } from './ui';

export function WorkoutRow({ workout }: { workout: Workout }) {
  const t = useTheme();
  const unit = useStore((s) => s.profile!.unit);
  const sets = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/history/[id]', params: { id: workout.id } })} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 10 }}>
      <View style={{ flex: 1 }}>
        <T v="strong">{workout.title}</T>
        <T v="small" tone="muted">{shortDate(workout.finishedAt!)} · {plural(sets, 'set')} · {volume(workoutVolume(workout), unit)}</T>
      </View>
      <Icon name="chevron" size={18} color={t.muted} />
    </Pressable>
  );
}
