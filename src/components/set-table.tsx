import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { Exercise } from '@/data/exercises';
import { lastSets, MAX_SECONDS } from '@/lib/training';
import { countUnit, fromUnit, setsLabel, shortRounds, weightNumber } from '@/lib/format';
import { useStore } from '@/lib/store';
import { offerUndo } from '@/lib/undo';
import { useTheme } from '@/lib/theme';
import type { SetEntry } from '@/lib/types';
import { Icon } from './icon';
import { SwipeList, SwipeRow } from './swipe-row';
import { Button, Card, Row, T } from './ui';

type Props = { workoutId: string | null; index: number; exercise: Exercise; sets: SetEntry[] };

/** The sets of a finished workout, with buttons to add and remove them. */
export function SetTable(props: Props) {
  const { workoutId, index, sets } = props;
  const { addSet } = useStore.getState();
  return (
    <Card style={{ padding: 12, gap: 0 }}>
      <SetRows {...props} />
      <Row style={{ marginTop: 10 }}>
        <Button kind="quiet" icon="minus" label="Remove set" disabled={sets.length < 2} onPress={() => removeWithUndo(workoutId, index, sets, sets.length - 1)} style={styles.small} />
        <Button kind="quiet" icon="plus" label="Add set" onPress={() => addSet(workoutId, index)} style={styles.small} />
      </Row>
    </Card>
  );
}

export function removeWithUndo(workoutId: string | null, index: number, sets: SetEntry[], i: number) {
  const { removeSet, insertSet } = useStore.getState();
  removeSet(workoutId, index, i);
  offerUndo(`Set ${i + 1} removed`, () => insertSet(workoutId, index, i, sets[i]));
}

/** What you did last time, above the sets of the live workout, with a button that puts those numbers in the boxes. */
export function LastTime({ exercise, sets }: { exercise: Exercise; sets: SetEntry[] }) {
  const unit = useStore((s) => s.profile?.unit ?? 'kg');
  const workouts = useStore((s) => s.workouts);
  const place = useStore((s) => s.active?.place ?? 'gym');
  const { fillSets } = useStore.getState();
  const last = lastSets(exercise, workouts, place);
  if (!last.length) return <T v="small" tone="muted">First time, so these numbers are a starting point.</T>;
  // Sets past the ones you did take the numbers of your last one.
  const open = sets.flatMap((s, i) => (s.done ? [] : [{ s, was: last[Math.min(i, last.length - 1)] }]));
  const differs = open.some(({ s, was }) => s.kg !== was.kg || s.reps !== was.reps);
  const use = () => {
    fillSets(Object.fromEntries(open.map(({ s, was }) => [s.id, was])));
    offerUndo('Using last time’s numbers', () => fillSets(Object.fromEntries(open.map(({ s }) => [s.id, s]))));
  };
  return (
    <View style={styles.last}>
      <T v="small" style={{ flex: 1 }}><T v="small" tone="muted">Last time </T><T v="small" tone="text" style={{ fontWeight: '600' }}>{setsLabel(exercise, last, unit)}</T></T>
      {differs && (
        <Pressable accessibilityRole="button" accessibilityLabel="Use last time’s numbers" hitSlop={12} onPress={use} style={({ pressed }) => ({ paddingHorizontal: 8, opacity: pressed ? 0.6 : 1 })}>
          <T v="strong" tone="soft" style={{ fontSize: 14 }}>Use</T>
        </Pressable>
      )}
    </View>
  );
}

/** Edits the sets of the live workout, or of a finished one when `workoutId` is set. */
export function SetRows({ workoutId, index, exercise, sets }: Props) {
  const t = useTheme();
  const { editSet, setRest, startRest } = useStore.getState();
  const unit = useStore((s) => s.profile?.unit ?? 'kg');
  const weighted = exercise.load !== 'bodyweight';

  const tick = (i: number, s: SetEntry) => {
    editSet(workoutId, index, i, { done: !s.done });
    if (workoutId !== null) return;
    if (!s.done) {
      startRest();
      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else setRest(null);
  };

  const short = shortRounds(exercise, sets.length, Math.max(...sets.map((s) => s.reps)));
  // Beside a weight there's only room for the unit, so the card above says it's for each side.
  const count = countUnit(exercise, short) + (exercise.perSide && !weighted ? ' a side' : '');

  return (
      <SwipeList>
        {sets.map((s, i) => (
          <SwipeRow key={s.id} actions={sets.length > 1 ? [{ icon: 'trash', label: 'Remove', danger: true, onPress: () => removeWithUndo(workoutId, index, sets, i) }] : []}>
            <View style={styles.line}>
              <View style={[styles.badge, s.done ? { backgroundColor: t.accent, borderColor: t.accent } : { borderColor: '#4A4F5A' }]}>
                <T v="label" tone={s.done ? 'onAccent' : 'body'} style={{ fontSize: 13 }}>{i + 1}</T>
              </View>
              {weighted && (
                <NumberField label={`Set ${i + 1} weight in ${unit}`} suffix={exercise.load === 'pair' ? `${unit} each` : unit} wide={exercise.load === 'pair'} decimal value={weightNumber(s.kg, unit)} onCommit={(v) => editSet(workoutId, index, i, { kg: Math.min(1000, fromUnit(v, unit)) })} />
              )}
              {exercise.timed === 'cardio' && !short ? (
                <NumberField label={`Set ${i + 1} minutes`} suffix={count} decimal value={String(Math.round(s.reps / 6) / 10)} onCommit={(v) => editSet(workoutId, index, i, { reps: Math.min(MAX_SECONDS.cardio, Math.round(v * 60)) })} />
              ) : exercise.timed ? (
                <NumberField label={`Set ${i + 1} seconds`} suffix={count} value={String(s.reps)} onCommit={(v) => editSet(workoutId, index, i, { reps: Math.min(MAX_SECONDS.hold, Math.round(v)) })} />
              ) : (
                <NumberField label={`Set ${i + 1} ${exercise.steps ? 'steps' : 'reps'}`} suffix={count} value={String(s.reps)} onCommit={(v) => editSet(workoutId, index, i, { reps: Math.min(200, Math.round(v)) })} />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Set ${i + 1} effort, ${s.rpe ? `RPE ${s.rpe}` : 'not rated'}. Tap to change`}
                onPress={() => editSet(workoutId, index, i, { rpe: s.rpe === null ? 7 : s.rpe >= 10 ? null : s.rpe + 1 })}
                style={[styles.rpe, styles.rpeButton]}>
                <T v="label" tone={s.rpe ? 'text' : 'muted'} numberOfLines={1}>RPE {s.rpe ?? '–'}</T>
              </Pressable>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: s.done }} aria-checked={s.done} accessibilityLabel={`Set ${i + 1} done`} hitSlop={2} onPress={() => tick(i, s)} style={[styles.tick, { backgroundColor: s.done ? t.tint : t.raised }]}>
                <Icon name="check" size={20} color={s.done ? t.accent : t.muted} />
              </Pressable>
            </View>
          </SwipeRow>
        ))}
      </SwipeList>
  );
}

function NumberField({ value, onCommit, label, decimal, suffix, wide }: { suffix: string; wide?: boolean; value: string; onCommit: (v: number) => void; label: string; decimal?: boolean }) {
  const t = useTheme();
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.cell, styles.box, wide && { flex: 1.35 }, { backgroundColor: t.inset, borderColor: focused ? t.accent : t.line }]}>
    <TextInput
      accessibilityLabel={label}
      value={focused ? text : value}
      onChangeText={(raw) => {
        const next = raw.replace(',', '.').replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '');
        setText(next);
        // Save on every keystroke, so ticking the set or closing the app never loses a number.
        const n = Number.parseFloat(next);
        if (Number.isFinite(n)) onCommit(n);
      }}
      onFocus={() => {
        setText(value);
        setFocused(true);
      }}
      onBlur={() => setFocused(false)}
      selectTextOnFocus
      inputMode={decimal ? 'decimal' : 'numeric'}
      returnKeyType="done"
      maxLength={6}
      style={[styles.input, { color: t.text }]}
    />
    <T v="small" tone="muted" numberOfLines={1} pointerEvents="none">{suffix}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  last: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  cell: { flex: 1, minWidth: 0 },
  box: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 11, borderWidth: 1, paddingRight: 10 },
  input: { flex: 1, minWidth: 0, height: 38, paddingLeft: 10, paddingVertical: 0, fontWeight: '600', fontSize: 18 },
  rpe: { minWidth: 44, textAlign: 'center' },
  rpeButton: { height: 44, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 48, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  small: { flex: 1, minHeight: 44, paddingHorizontal: 8 },
});
