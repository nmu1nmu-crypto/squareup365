import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BackCareAdvice } from '@/components/back-care';
import { Poster } from '@/components/demo';
import { Card, Columns, LinkRow, Screen, T } from '@/components/ui';
import { EXERCISES } from '@/data/exercises';
import { dose } from '@/lib/format';
import { startSets, targetReps } from '@/lib/training';

/** Gentle floor exercises, kept apart from the rest because they come with advice to read first. */
export default function BackCare() {
  return (
    <Screen>
      <Columns>
        <BackCareAdvice />
        <Card style={{ gap: 6 }}>
          <T v="heading" header>Exercises</T>
          <T v="small" tone="muted">Gentle ways to start. Your physiotherapist may suggest different numbers.</T>
          {EXERCISES.filter((e) => e.backCare).map((e) => (
            <View key={e.id} style={styles.line}>
              <View style={styles.thumb}><Poster exercise={e} compact /></View>
              <View style={{ flex: 1 }}>
                <LinkRow title={e.name} detail={`${dose(e, Math.min(2, startSets(e)), targetReps(e, 'fitness'))}${e.perSide ? ' a side' : ''}`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })} />
              </View>
            </View>
          ))}
        </Card>
      </Columns>
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 84, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
});
