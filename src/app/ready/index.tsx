import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Icon } from '@/components/icon';
import { Button, Card, Columns, Screen, T } from '@/components/ui';
import { RoutineSheet, type RoutineChoice } from '@/components/week-sheets';
import { READY_ROUTINES, type ReadyGroup, type ReadyRoutine } from '@/data/routines';
import { useLayout } from '@/lib/hooks';
import { copyOf, infoOf, nameOf } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { partLevels } from '@/lib/trainer';
import { listed } from '@/lib/training';

const GROUPS: { value: ReadyGroup | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'full', label: 'Full body' },
  { value: 'upper', label: 'Upper' },
  { value: 'legs', label: 'Legs' },
  { value: 'core', label: 'Core' },
];

/** Ready-made routines to add to your list. */
export default function ReadyRoutines() {
  const { two, wide } = useLayout();
  // Two narrow columns, as on an open foldable, have no room for the figures.
  const stacked = two && !wide;
  const t = useTheme();
  const routines = useStore((s) => s.routines);
  const [group, setGroup] = useState<ReadyGroup | null>(null);
  const [added, setAdded] = useState<RoutineChoice | null>(null);
  const mine = (r: ReadyRoutine) => routines.find((x) => x.readyId === r.id && listed(x));
  const shown = READY_ROUTINES.filter((r) => !group || r.group === group);
  const fresh = shown.filter((r) => !mine(r));
  const have = shown.filter(mine);
  const row = (r: ReadyRoutine) => {
    const own = mine(r);
    return (
      <Card key={r.id} style={styles.routine}>
        <Pressable accessibilityRole="button" onPress={() => router.push(own ? { pathname: '/routine/[id]', params: { id: own.id } } : { pathname: '/ready/[id]', params: { id: r.id } })} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
          {!stacked && <BodyMap levels={partLevels(r.items)} height={76} />}
          <View style={{ flex: 1, gap: 1 }}>
            <T v="strong">{r.title}</T>
            <T v="small">{infoOf(r.items, r.restSeconds)}</T>
            <T v="small" tone="muted">{own ? `In your list${nameOf(own) === r.title ? '' : ` as ${nameOf(own)}`}` : r.level}</T>
          </View>
        </Pressable>
        {own ? <View style={styles.tick}><Icon name="check" size={22} color={t.ink} /></View> : <Button label="Add" onPress={() => setAdded({ id: useStore.getState().createRoutine(copyOf(r)), mode: 'added' })} style={styles.use} />}
      </Card>
    );
  };
  return (
    <Screen>
      <View accessibilityRole="radiogroup" accessibilityLabel="Kind of routine" style={styles.filters}>
        {GROUPS.map((g) => {
          const on = g.value === group;
          return (
            <Pressable key={g.label} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => setGroup(g.value)} style={[styles.filter, { backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.line }]}>
              <T v="label" tone={on ? 'onAccent' : 'body'} style={{ fontSize: 13 }}>{g.label}</T>
            </Pressable>
          );
        })}
      </View>
      <Columns>
        <>
          {fresh.map(row)}
          {!fresh.length && <T v="small">You’ve added all of these.</T>}
        </>
        {have.length > 0 && (
          <>
            <T v="heading" header>Already in your list</T>
            {have.map(row)}
          </>
        )}
      </Columns>
      <RoutineSheet choice={added} onClose={() => setAdded(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  tick: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  routine: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: '#000' },
  use: { minHeight: 44, borderRadius: 22, paddingVertical: 8 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 13, minHeight: 44, justifyContent: 'center' },
});
