import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { Exercise } from '@/data/exercises';
import { spot } from '@/lib/practice';
import { T } from './ui';

/** How to do an exercise in a few lines, under its enlarged video. The rest is on the exercise's own page. */
export function FormGuide({ exercise }: { exercise: Exercise }) {
  return (
    <View ref={spot('steps')} collapsable={false} style={{ gap: 6, paddingHorizontal: 4 }}>
      {exercise.cues.length ? (
        exercise.cues.map((cue, i) => (
          <View key={cue} style={{ flexDirection: 'row', gap: 8 }}>
            <T v="small" tone="accent" style={{ width: 14, fontWeight: '600' }}>{i + 1}</T>
            <T v="small" tone="text" style={{ flex: 1 }}>{cue}</T>
          </View>
        ))
      ) : (
        <T v="small">You haven’t added any notes for this one.</T>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={`More about ${exercise.name}`} hitSlop={8} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })} style={({ pressed }) => ({ alignSelf: 'flex-start', paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}>
        <T v="small" tone="soft" style={{ fontWeight: '600' }}>More about this exercise</T>
      </Pressable>
    </View>
  );
}
