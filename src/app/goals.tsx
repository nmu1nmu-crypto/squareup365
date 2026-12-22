import { StyleSheet, View } from 'react-native';
import { Ring } from '@/components/charts';
import { Icon } from '@/components/icon';
import { Bar, Card, Columns, Row, Screen, Stepper, T } from '@/components/ui';
import { shortDate, volume } from '@/lib/format';
import { awards, goalProgress } from '@/lib/progress';
import { goalsOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { weekStreak } from '@/lib/training';
import type { Goals } from '@/lib/types';

const RANGES: { key: keyof Goals; label: string; max: number }[] = [
  { key: 'week', label: 'Workouts a week', max: 14 },
  { key: 'month', label: 'Workouts a month', max: 60 },
  { key: 'year', label: 'Workouts a year', max: 365 },
];

export default function GoalsScreen() {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const workouts = useStore((s) => s.workouts);
  const goals = goalsOf(profile);
  const list = awards(workouts, goals.week);
  const earned = list.filter((a) => a.earnedAt).sort((a, b) => b.earnedAt! - a.earnedAt!);
  const ahead = list.filter((a) => !a.earnedAt);
  const streak = weekStreak(workouts);

  return (
    <Screen>
      <Columns>
        <>
          <Card>
            <T v="heading" header>Your goals</T>
            <Row style={{ justifyContent: 'space-around' }}>
              {goalProgress(workouts, profile).map((g) => <Ring key={g.key} done={g.done} target={g.target} label={g.label} />)}
            </Row>
            {RANGES.map((r) => (
              <Row key={r.key}>
                <T style={{ flex: 1 }}>{r.label}</T>
                <Stepper label={r.label.toLowerCase()} value={goals[r.key]} min={1} max={r.max} step={r.key === 'year' ? 5 : 1} onChange={(v) => useStore.getState().updateProfile({ goals: { ...goals, [r.key]: v } })} />
              </Row>
            ))}
          </Card>
          <Card tinted>
            <T v="strong">{streak ? `${streak} ${streak === 1 ? 'week' : 'weeks'} in a row` : 'No streak yet'}</T>
            <T v="small">One workout a week keeps your streak going, so rest days never break it.</T>
          </Card>
        </>
        <>
          <T v="heading" header>Awards</T>
          {earned.length === 0 && <T>Finish your first workout to earn one.</T>}
          {earned.map((a) => (
            <Card key={a.id} tinted style={styles.award}>
              <Icon name="trophy" size={24} color={t.accent} />
              <View style={{ flex: 1 }}>
                <T v="strong">{a.title}</T>
                <T v="small">{a.detail}. Earned {shortDate(a.earnedAt!)}.</T>
              </View>
            </Card>
          ))}
          {ahead.length > 0 && <T v="strong">Still to come</T>}
          {ahead.map((a) => (
            <Card key={a.id} style={styles.award}>
              <Icon name="trophy" size={24} color={t.muted} />
              <View style={{ flex: 1, gap: 6 }}>
                <Row>
                  <T v="strong" style={{ flex: 1 }}>{a.title}</T>
                  <T v="small" tone="muted">{a.id.startsWith('v') ? volume(a.done, profile.unit) : `${a.done} of ${a.target}`}</T>
                </Row>
                <T v="small" tone="muted">{a.id.startsWith('v') ? `Lift ${volume(a.target, profile.unit)} in total` : a.detail}</T>
                <Bar fraction={a.done / a.target} height={5} />
              </View>
            </Card>
          ))}
        </>
      </Columns>
    </Screen>
  );
}

const styles = StyleSheet.create({ award: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 } });
