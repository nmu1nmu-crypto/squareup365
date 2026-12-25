import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { getExercise } from '@/data/exercises';
import { FIGURES, POSTER } from '@/data/figures.generated';
import { Poster, useMedia } from './demo';

/** Past this, the picture starts to look soft. */
const MOST = 1.25;

/** An exercise's figure, cut close and centred, on black. Figures are different sizes in their posters, so each is scaled to fit. */
export function Figure({ exerciseId, width, height, pad = 0.94 }: { exerciseId: string; width: number; height: number; pad?: number }) {
  const { poster, body } = useMedia(exerciseId);
  const exercise = getExercise(exerciseId);
  if (!exercise) return <View style={{ width, height }} />;
  const box = FIGURES[exerciseId]?.[body];
  if (!poster || !box) return <View style={[styles.frame, { width, height }]}><Poster exercise={exercise} compact={height < 120} /></View>;
  const [x, y, w, h] = box;
  const scale = Math.min((width * pad) / w, (height * pad) / h, MOST);
  return (
    <View style={[styles.frame, { width, height }]}>
      <Image
        source={poster}
        contentFit="contain"
        accessibilityLabel={`${body} figure doing the ${exercise.name.toLowerCase()}`}
        style={{ position: 'absolute', width: POSTER.width * scale, height: POSTER.height * scale, left: width / 2 - (x + w / 2) * scale, top: height / 2 - (y + h / 2) * scale }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ frame: { overflow: 'hidden', backgroundColor: '#000' } });
