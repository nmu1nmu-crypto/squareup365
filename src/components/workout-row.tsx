import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { shortDate, volume } from '@/lib/format';
import { minutesOf } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { workoutVolume } from '@/lib/training';
import type { Workout } from '@/lib/types';
import { Icon } from './icon';
import { T } from './ui';

/** `bpm` is the average heart rate, when a watch or strap measured it. */
export function WorkoutRow({ workout, bpm }: { workout: Workout; bpm?: number }) {
  const t = useTheme();
  const unit = useStore((s) => s.profile!.unit);
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/history/[id]', params: { id: workout.id } })} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 10 }}>
      <View style={{ flex: 1 }}>
        <T v="strong">{workout.title}</T>
        <T v="small" tone="muted">{shortDate(workout.finishedAt!)} · {Math.round(minutesOf(workout))} min · {volume(workoutVolume(workout), unit)}{bpm ? ` · ${Math.round(bpm)} bpm` : ''}</T>
      </View>
      <Icon name="chevron" size={18} color={t.muted} />
    </Pressable>
  );
}
