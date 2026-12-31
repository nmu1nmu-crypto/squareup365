import { useState, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { Exercise } from '@/data/exercises';
import { ratingOf, effortsFor } from '@/lib/effort';
import { countUnit, fromUnit, shortRounds, weightNumber } from '@/lib/format';
import { MAX_SECONDS } from '@/lib/training';
import { spot } from '@/lib/practice';
import { useStore } from '@/lib/store';
import { offerUndo } from '@/lib/undo';
import type { Host } from '@/lib/page-scroll';
import { useTheme } from '@/lib/theme';
import type { SetEntry } from '@/lib/types';
import { Icon } from './icon';
import { Sheet } from './sheet';
import { SwipeList, SwipeRow } from './swipe-row';
import { Button, Card, Row, T } from './ui';

type Props = { workoutId: string | null; index: number; exercise: Exercise; sets: SetEntry[]; /** After ticking a set in the live workout. */ onDone?: () => void; /** The set being timed. */ timedId?: string };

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

/** Edits the sets of the live workout, or of a finished one when `workoutId` is set. */
export function SetRows({ workoutId, index, exercise, sets, onDone, timedId }: Props) {
  const t = useTheme();
  const { editSet, setRest } = useStore.getState();
  const unit = useStore((s) => s.profile?.unit ?? 'kg');
  // A finished workout still shows the ratings it has.
  const rates = useStore((s) => !s.profile?.hideEffort) || (workoutId !== null && sets.some((s) => s.rpe !== null));
  const [rating, setRating] = useState<number | null>(null);
  const weighted = exercise.load !== 'bodyweight';

  const tick = (i: number, s: SetEntry) => {
    editSet(workoutId, index, i, { done: !s.done });
    if (workoutId !== null) return;
    if (!s.done) {
      onDone?.();
      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else setRest(null);
  };

  const short = shortRounds(exercise, sets.length, Math.max(...sets.map((s) => s.reps)));
  // Beside a weight there's only room for the unit, so the card above says it's for each side.
  const count = countUnit(exercise, short) + (exercise.perSide && !weighted ? ' a side' : '');

  return (
    <>
      <SwipeList>
        {sets.map((s, i) => {
          const effort = ratingOf(exercise, s.rpe);
          const now = s.id === timedId && !s.done;
          const at = (id: 'weight' | 'reps') => (i === 0 && workoutId === null ? spot(id) : undefined);
          const from = { kg: !s.done && !!s.old?.kg, reps: !s.done && !!s.old?.reps };
          return (
          <SwipeRow compact key={s.id} actions={sets.length > 1 ? [{ icon: 'trash', label: 'Remove', danger: true, onPress: () => removeWithUndo(workoutId, index, sets, i) }] : []}>
            <View style={styles.line}>
              <View style={[styles.badge, s.done ? { backgroundColor: t.accent, borderColor: t.accent } : { borderColor: now ? t.accent : '#4A4F5A' }]}>
                <T v="label" tone={s.done ? 'onAccent' : 'body'} style={{ fontSize: 13 }}>{i + 1}</T>
              </View>
              {weighted && (
                <NumberField ref={at('weight')} now={now} old={from.kg} label={`Set ${i + 1} weight in ${unit}`} suffix={exercise.load === 'pair' ? `${unit} each` : unit} wide={exercise.load === 'pair'} decimal value={weightNumber(s.kg, unit)} onCommit={(v) => editSet(workoutId, index, i, { kg: Math.min(1000, fromUnit(v, unit)) })} />
              )}
              {exercise.timed === 'cardio' && !short ? (
                <NumberField ref={at('reps')} now={now} old={from.reps} label={`Set ${i + 1} minutes`} suffix={count} decimal value={String(Math.round(s.reps / 6) / 10)} onCommit={(v) => editSet(workoutId, index, i, { reps: Math.min(MAX_SECONDS.cardio, Math.round(v * 60)) })} />
              ) : exercise.timed ? (
                <NumberField ref={at('reps')} now={now} old={from.reps} label={`Set ${i + 1} seconds`} suffix={count} value={String(s.reps)} onCommit={(v) => editSet(workoutId, index, i, { reps: Math.min(MAX_SECONDS.hold, Math.round(v)) })} />
              ) : (
                <NumberField ref={at('reps')} now={now} old={from.reps} label={`Set ${i + 1} ${exercise.steps ? 'steps' : 'reps'}`} suffix={count} value={String(s.reps)} onCommit={(v) => editSet(workoutId, index, i, { reps: Math.min(200, Math.round(v)) })} />
              )}
              {rates && (
                <Pressable accessibilityRole="button" accessibilityLabel={`Set ${i + 1} effort, ${effort ? effort.title : 'not rated'}. Tap to rate`} onPress={() => setRating(i)} style={({ pressed }) => [styles.effort, { backgroundColor: effort ? t.tint : 'transparent', opacity: pressed ? 0.6 : 1 }]}>
                  <T v="label" tone={effort ? 'soft' : 'muted'} numberOfLines={1}>{effort?.short ?? 'Effort'}</T>
                </Pressable>
              )}
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: s.done }} aria-checked={s.done} accessibilityLabel={`Set ${i + 1} done`} hitSlop={2} onPress={() => tick(i, s)} style={[styles.tick, { backgroundColor: s.done ? t.tint : t.raised }]}>
                <Icon name="check" size={20} color={s.done ? t.accent : t.muted} />
              </Pressable>
            </View>
          </SwipeRow>
          );
        })}
      </SwipeList>
      <EffortSheet exercise={exercise} set={rating} rpe={rating === null ? null : (sets[rating]?.rpe ?? null)} onClose={() => setRating(null)} onPick={(rpe) => { editSet(workoutId, index, rating!, { rpe }); setRating(null); }} />
    </>
  );
}

/** Asks how hard a set was. Picking an answer saves it and closes. */
function EffortSheet({ exercise, set, rpe, onClose, onPick }: { exercise: Exercise; set: number | null; rpe: number | null; onClose: () => void; onPick: (rpe: number | null) => void }) {
  const t = useTheme();
  const now = ratingOf(exercise, rpe);
  const detail = exercise.timed ? 'How did it feel?' : exercise.steps ? 'How did those steps feel?' : 'How many more reps could you have done?';
  return (
    <Sheet open={set !== null} onClose={onClose} title={`How hard was set ${(set ?? 0) + 1}?`} detail={detail}>
      <View style={{ gap: 8 }}>
        {effortsFor(exercise).map((e) => (
          <Pressable key={e.rpe} accessibilityRole="button" accessibilityState={{ selected: e === now }} onPress={() => onPick(e.rpe)} style={({ pressed }) => [styles.choice, { backgroundColor: e === now ? t.tint : t.raised, opacity: pressed ? 0.7 : 1 }]}>
            <T v="strong" style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{e.title}</T>
            <T v="small">{e.hint}</T>
          </Pressable>
        ))}
        {now && <Button kind="quiet" label="Clear rating" onPress={() => onPick(null)} />}
      </View>
    </Sheet>
  );
}

/** `old` is a number still standing from last time, shown in grey until it's changed or the set is done. */
function NumberField({ ref, value, onCommit, label, decimal, suffix, wide, old, now }: { ref?: Ref<Host>; old: boolean; /** Part of the set being timed. */ now: boolean; suffix: string; wide?: boolean; value: string; onCommit: (v: number) => void; label: string; decimal?: boolean }) {
  const t = useTheme();
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  return (
    <View ref={ref} collapsable={false} style={[styles.cell, styles.box, wide && { flex: 1.35 }, { backgroundColor: t.inset, borderColor: focused ? t.accent : now ? t.outline : t.line }]}>
    <TextInput
      accessibilityLabel={old ? `${label}, same as last time` : label}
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
      style={[styles.input, { color: old && !focused ? t.muted : t.text }]}
    />
    <T v="small" tone="muted" numberOfLines={1} style={{ pointerEvents: 'none' }}>{suffix}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  badge: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  cell: { flex: 1, minWidth: 0 },
  box: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 11, borderWidth: 1, paddingRight: 10 },
  input: { flex: 1, minWidth: 0, height: 38, paddingLeft: 10, paddingVertical: 0, fontWeight: '600', fontSize: 18 },
  effort: { width: 54, height: 40, marginHorizontal: -3, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 },
  tick: { width: 48, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  small: { flex: 1, minHeight: 44, paddingHorizontal: 8 },
});
