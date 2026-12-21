import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { Exercise } from '@/data/exercises';
import { fromUnit, weightNumber } from '@/lib/format';
import { REST_SECONDS, useStore } from '@/lib/store';
import { FONT, useTheme } from '@/lib/theme';
import type { SetEntry } from '@/lib/types';
import { Icon } from './icon';
import { Button, Card, Row, T } from './ui';

/** Edits the sets of the live workout, or of a finished one when `workoutId` is set. */
export function SetTable({ workoutId, index, exercise, sets }: { workoutId: string | null; index: number; exercise: Exercise; sets: SetEntry[] }) {
  const t = useTheme();
  const { editSet, addSet, removeSet, setRest } = useStore.getState();
  const unit = useStore((s) => s.profile?.unit ?? 'kg');
  const weighted = exercise.load !== 'bodyweight';

  const tick = (i: number, s: SetEntry) => {
    editSet(workoutId, index, i, { done: !s.done });
    if (workoutId !== null) return;
    if (!s.done) {
      setRest(Date.now() + REST_SECONDS * 1000);
      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else setRest(null);
  };

  return (
    <Card style={{ padding: 12, gap: 0 }}>
      <View style={styles.line}>
        <T v="label" tone="muted" style={styles.badgeCol}>Set</T>
        {weighted && <T v="label" tone="muted" style={styles.cell}>{unit}{exercise.load === 'pair' ? ' each' : ''}</T>}
        <T v="label" tone="muted" style={styles.cell}>Reps{exercise.perSide ? ' a side' : ''}</T>
        <T v="label" tone="muted" style={styles.rpe}>RPE</T>
        <View style={styles.tick} />
      </View>
      {sets.map((s, i) => (
        <View key={s.id} style={[styles.line, styles.setLine, { borderColor: t.line }]}>
          <View style={styles.badgeCol}>
            <View style={[styles.badge, s.done ? { backgroundColor: t.accent, borderColor: t.accent } : { borderColor: '#3A3E47' }]}>
              <T v="strong" tone={s.done ? 'onAccent' : 'body'}>{i + 1}</T>
            </View>
          </View>
          {weighted && (
            <NumberField label={`Set ${i + 1} weight in ${unit}`} decimal value={weightNumber(s.kg, unit)} onCommit={(v) => editSet(workoutId, index, i, { kg: Math.min(1000, fromUnit(v, unit)) })} />
          )}
          <NumberField label={`Set ${i + 1} reps`} value={String(s.reps)} onCommit={(v) => editSet(workoutId, index, i, { reps: Math.min(200, Math.round(v)) })} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Set ${i + 1} effort, ${s.rpe ? `RPE ${s.rpe}` : 'not rated'}. Tap to change`}
            onPress={() => editSet(workoutId, index, i, { rpe: s.rpe === null ? 7 : s.rpe >= 10 ? null : s.rpe + 1 })}
            style={[styles.rpe, styles.rpeButton]}>
            <T v="strong" tone={s.rpe ? 'text' : 'muted'}>{s.rpe ?? '–'}</T>
          </Pressable>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: s.done }} aria-checked={s.done} accessibilityLabel={`Set ${i + 1} done`} onPress={() => tick(i, s)} style={[styles.tick, { backgroundColor: s.done ? t.tint : t.raised }]}>
            <Icon name="check" size={20} color={s.done ? t.accent : t.muted} />
          </Pressable>
        </View>
      ))}
      <Row style={{ marginTop: 10 }}>
        <Button kind="quiet" icon="minus" label="Remove set" disabled={sets.length < 2} onPress={() => removeSet(workoutId, index)} style={styles.small} />
        <Button kind="quiet" icon="plus" label="Add set" onPress={() => addSet(workoutId, index)} style={styles.small} />
      </Row>
    </Card>
  );
}

function NumberField({ value, onCommit, label, decimal }: { value: string; onCommit: (v: number) => void; label: string; decimal?: boolean }) {
  const t = useTheme();
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(value);
  }, [value, focused]);
  return (
    <TextInput
      accessibilityLabel={label}
      value={text}
      onChangeText={(raw) => {
        const next = raw.replace(',', '.').replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '');
        setText(next);
        // Save on every keystroke, so ticking the set or closing the app never loses a number.
        const n = Number.parseFloat(next);
        if (Number.isFinite(n)) onCommit(n);
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      selectTextOnFocus
      inputMode={decimal ? 'decimal' : 'numeric'}
      returnKeyType="done"
      maxLength={6}
      style={[styles.cell, styles.input, { color: t.text, backgroundColor: t.inset, borderColor: focused ? t.accent : t.line }]}
    />
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  setLine: { borderTopWidth: 1 },
  badgeCol: { width: 36 },
  badge: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  cell: { flex: 1, minWidth: 0 },
  input: { height: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontFamily: FONT.displayMedium, fontSize: 20 },
  rpe: { width: 40, textAlign: 'center' },
  rpeButton: { height: 46, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 50, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  small: { flex: 1, minHeight: 44, paddingHorizontal: 8 },
});
