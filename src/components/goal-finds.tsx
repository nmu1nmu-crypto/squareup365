import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { keepGoal } from '@/lib/ask';
import type { AimKind } from '@/lib/ask-types';
import { daysAWeek, routinesFor } from '@/lib/goal-match';
import { readyLead } from '@/lib/lead';
import { weekOfCopy } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { listed } from '@/lib/training';
import { Figure } from './figure';
import { Button, T } from './ui';

/** Ready-made routines for a goal, picked on the phone. Opening one saves the goal, so it can be checked later. */
export function GoalFinds({ kind }: { kind: AimKind }) {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const found = routinesFor(kind, profile).slice(0, 4);
  const mine = new Set(routines.filter(listed).map((r) => weekOfCopy(r.readyId)?.id ?? r.readyId));
  return (
    <>
      <T v="heading" header>{found.length ? 'Good fits for you' : 'Nothing fits your equipment'}</T>
      <T v="small">{found.length ? 'Matched to your goal, level, days and equipment. No AI, and nothing leaves your phone.' : 'Add what you can train with, or look through every routine.'}</T>
      {found.map((r, i) => (
        <Pressable
          key={r.id}
          accessibilityRole="button"
          onPress={() => {
            keepGoal(kind);
            router.push({ pathname: '/ready/[id]', params: { id: r.id } });
          }}
          style={({ pressed }) => [styles.row, { backgroundColor: t.card, borderColor: i ? t.line : t.accent, opacity: pressed ? 0.8 : 1 }]}>
          <View style={[styles.thumb, { backgroundColor: t.inset }]}><Figure exerciseId={readyLead(r.id)} width={84} height={84} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            {(mine.has(r.id) || !i) && <T v="label" tone="accent">{mine.has(r.id) ? 'In your routines' : 'Best fit'}</T>}
            <T v="strong" style={{ fontSize: 17 }}>{r.title}</T>
            <T v="small" tone="soft">{r.level ?? 'All levels'}, {daysAWeek(r)} days a week</T>
            <T v="small" tone="muted">{r.note}</T>
          </View>
        </Pressable>
      ))}
      {!found.length && <Button kind="quiet" icon="exercises" label="Change your equipment" onPress={() => router.push('/equipment')} />}
      <Button kind="quiet" icon="explore" label="See all routines" onPress={() => router.push('/ready')} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 24, borderWidth: 1, padding: 10 },
  thumb: { width: 84, height: 84, borderRadius: 18, overflow: 'hidden' },
});
