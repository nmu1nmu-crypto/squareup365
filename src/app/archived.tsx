import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, IconButton, Screen, T } from '@/components/ui';
import { RoutineSheet, type RoutineChoice } from '@/components/week-sheets';
import { useBySession } from '@/lib/hooks';
import { dayNames, infoOf, nameOf } from '@/lib/routine';
import { useStore } from '@/lib/store';

/** Routines that were put away, to bring back or delete for good. */
export default function Archived() {
  const routines = useStore((s) => s.routines);
  const bySession = useBySession();
  const [deleting, setDeleting] = useState<RoutineChoice | null>(null);
  const shown = routines.filter((r) => r.archived && !r.deletedAt).sort((a, b) => b.archived!.at - a.archived!.at);
  return (
    <Screen>
      <T>{shown.length ? `Bring one back and it returns to ${bySession ? 'your sessions, if its place is' : 'its old days, if they’re'} still free.` : 'Nothing archived. Routines you archive wait here until you want them back.'}</T>
      {shown.map((r) => (
        <Card key={r.id} style={styles.row}>
          <View style={{ flex: 1, gap: 1 }}>
            <T v="strong">{nameOf(r)}</T>
            <T v="small">{infoOf(r.items, r.restSeconds)}</T>
            {r.archived!.days.length > 0 && <T v="small" tone="muted">{bySession ? 'Was one of your sessions' : `Was on ${dayNames(r.archived!.days)}`}</T>}
          </View>
          <Button kind="quiet" label="Restore" onPress={() => useStore.getState().restoreRoutine(r.id)} style={styles.restore} />
          <IconButton icon="trash" label={`Delete ${nameOf(r)}`} onPress={() => setDeleting({ id: r.id, mode: 'delete' })} />
        </Card>
      ))}
      <RoutineSheet choice={deleting} onClose={() => setDeleting(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  restore: { minHeight: 44, borderRadius: 22, paddingVertical: 8 },
});
