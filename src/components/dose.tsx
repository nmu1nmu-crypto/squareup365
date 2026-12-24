import { StyleSheet, View } from 'react-native';
import type { Exercise } from '@/data/exercises';
import { countLabel, shortRounds } from '@/lib/format';
import type { PlanItem } from '@/lib/types';
import { Stepper, T } from './ui';

type Amount = Pick<PlanItem, 'sets' | 'reps'>;

/** Sets, and reps, seconds, minutes or steps, whichever the exercise counts. */
export function Dose({ exercise: ex, value, onChange }: { exercise: Exercise; value: Amount; onChange: (change: Partial<Amount>) => void }) {
  const short = shortRounds(ex, value.sets, value.reps);
  return (
    <View style={styles.numbers}>
      <View style={styles.number}>
        <T v="small" tone="muted">Sets</T>
        <Stepper label={`${ex.name} sets`} value={value.sets} min={1} max={10} onChange={(sets) => onChange({ sets })} />
      </View>
      <View style={styles.number}>
        <T v="small" tone="muted">{countLabel(ex, short)}</T>
        {ex.timed === 'cardio' && !short ? (
          <Stepper label={`${ex.name} minutes`} value={Math.max(1, Math.round(value.reps / 60))} min={1} max={120} onChange={(m) => onChange({ reps: m * 60 })} />
        ) : ex.timed ? (
          <Stepper label={`${ex.name} seconds`} value={value.reps} min={5} max={300} step={5} onChange={(reps) => onChange({ reps })} />
        ) : (
          <Stepper label={`${ex.name} ${ex.steps ? 'steps' : 'reps'}`} value={value.reps} min={1} max={50} onChange={(reps) => onChange({ reps })} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  number: { flexGrow: 1, gap: 6, alignItems: 'flex-start' },
});
