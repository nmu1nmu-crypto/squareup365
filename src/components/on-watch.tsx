import { StyleSheet, View } from 'react-native';
import { Bar, Button, Card, Row, T } from '@/components/ui';
import { getExercise } from '@/data/exercises';
import { clock, plural } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';
import { phoneInstead } from '@/lib/watch';
import type { WatchLive } from '@/lib/watch-plan';

const timeOf = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** The workout going on the watch, set by set. It can only be looked at here, so the two can never disagree. */
export function OnWatch({ live }: { live: WatchLive }) {
  const now = useNow();
  const t = useTheme();
  const rows = live.rows.map((r) => ({ ...r, name: getExercise(r.exerciseId)?.name ?? 'Exercise' }));
  const here = live.at === null ? undefined : rows[live.at];
  const done = rows.reduce((n, r) => n + r.done, 0);
  const all = rows.reduce((n, r) => n + r.of, 0);
  const ticked = rows.filter((r) => r.done === r.of).length;
  const doing = live.pausedAt !== null ? 'Paused' : !here || here.done >= here.of ? null : `${live.resting ? 'Resting, next ' : ''}${here.name}, set ${here.done + 1} of ${here.of}`;
  return (
    <Card style={styles.card}>
      <View style={{ gap: 4 }}>
        <T v="strong" tone="accent" style={{ fontSize: 13 }}>On your watch now</T>
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}><T v="title" header>{live.title.trim() || 'Workout'}</T></View>
          {rows.length > 0 && <T v="title" tone={live.pausedAt === null ? undefined : 'muted'} style={{ fontVariant: ['tabular-nums'] }}>{clock((live.pausedAt ?? now) - live.startedAt - live.pausedMs)}</T>}
        </Row>
        {rows.length === 0 && <T>Started {timeOf(live.startedAt)}. Your sets appear here when you finish.</T>}
        {doing && <T>{doing}</T>}
      </View>
      {rows.length > 0 && (
        <>
          <Bar fraction={live.just ? ticked / rows.length : done / all} />
          <T v="small">{live.just ? `${ticked} of ${plural(rows.length, 'exercise')} done` : `${done} of ${plural(all, 'set')} done`}</T>
          <View>
            {rows.map((r, i) => (
              <View key={i} accessible accessibilityLabel={live.just ? `${r.name}, ${r.done === r.of ? 'done' : 'not done'}` : `${r.name}, ${r.done} of ${r.of} sets done`} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
                <View style={{ flex: 1 }}><T v={i === live.at ? 'strong' : 'body'} tone={r.done === r.of ? 'muted' : undefined}>{r.name}</T></View>
                <T v={i === live.at ? 'strong' : 'body'} tone={r.done === r.of || i === live.at ? 'accent' : 'muted'} style={{ fontVariant: ['tabular-nums'] }}>{live.just ? (r.done === r.of ? 'Done' : '') : `${r.done}/${r.of}`}</T>
              </View>
            ))}
          </View>
        </>
      )}
      <T v="small">{live.workout ? 'Carries on here from where you are, and ends it on the watch.' : 'Watch lost or flat? You can start on the phone instead.'}</T>
      <Button kind="quiet" label="Use the phone instead" onPress={() => phoneInstead(live)} style={{ borderRadius: 26 }} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#000', borderRadius: 26, padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
