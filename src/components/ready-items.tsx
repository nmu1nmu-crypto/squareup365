import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { getExercise } from '@/data/exercises';
import { dose } from '@/lib/format';
import type { PlanItem } from '@/lib/types';
import { Poster } from './demo';
import { LinkRow } from './ui';

/** The exercises of something on Explore. Each opens its own page. */
export function ReadyItems({ items }: { items: PlanItem[] }) {
  return items.map((i) => {
    const ex = getExercise(i.exerciseId)!;
    return (
      <View key={i.exerciseId} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={styles.thumb}><Poster exercise={ex} compact /></View>
        <View style={{ flex: 1 }}>
          <LinkRow title={ex.name} detail={`${dose(ex, i.sets, i.reps)}${ex.perSide ? ' a side' : ''}`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: i.exerciseId } })} />
        </View>
      </View>
    );
  });
}

const styles = StyleSheet.create({ thumb: { width: 84, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' } });
