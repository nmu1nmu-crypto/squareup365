import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { shortDate, volume } from '@/lib/format';
import { minutesOf } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { workoutVolume } from '@/lib/training';
import type { Workout } from '@/lib/types';
import { Icon } from './icon';
import { SwipeRow } from './swipe-row';
import { Confirm, T } from './ui';

/** Goes in a SwipeList. `bpm` is the average heart rate, when a watch or strap measured it. */
export function WorkoutRow({ workout, bpm }: { workout: Workout; bpm?: number }) {
  const t = useTheme();
  const unit = useStore((s) => s.profile!.unit);
  const [asking, setAsking] = useState(false);
  return (
    <SwipeRow actions={[{ icon: 'trash', label: 'Delete', danger: true, onPress: () => setAsking(true) }]}>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/history/[id]', params: { id: workout.id } })} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T v="strong">{workout.title}</T>
          <T v="small" tone="muted">{shortDate(workout.finishedAt!)} · {Math.round(minutesOf(workout))} min{workout.exercises.length ? ` · ${volume(workoutVolume(workout), unit)}` : ''}{bpm ? ` · ${Math.round(bpm)} bpm` : ''}</T>
        </View>
        <Icon name="chevron" size={18} color={t.muted} />
      </Pressable>
      <DeleteWorkout open={asking} id={workout.id} onClose={() => setAsking(false)} />
    </SwipeRow>
  );
}

/** Asks before a finished workout is deleted. */
export function DeleteWorkout({ open, id, onClose }: { open: boolean; id: string; onClose: () => void }) {
  return <Confirm open={open} onClose={onClose} onConfirm={() => useStore.getState().deleteWorkout(id)} title="Delete this workout?" message="It will be removed from your history." action="Delete" />;
}
