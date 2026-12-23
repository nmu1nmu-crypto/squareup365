import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { Exercise } from '@/data/exercises';
import { dose } from '@/lib/format';
import { startSets, targetReps } from '@/lib/training';
import { Poster } from './demo';
import { LinkRow } from './ui';

/** An exercise with its picture and what to start with. Opens the exercise. Used by the sections with their own page. */
export function ExerciseRow({ exercise: e, sets = startSets(e) }: { exercise: Exercise; sets?: number }) {
  return (
    <View style={styles.line}>
      <View style={styles.thumb}><Poster exercise={e} compact /></View>
      <View style={{ flex: 1 }}>
        <LinkRow title={e.name} detail={`${dose(e, sets, targetReps(e, 'fitness'))}${e.perSide ? ' a side' : ''}`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 84, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
});
