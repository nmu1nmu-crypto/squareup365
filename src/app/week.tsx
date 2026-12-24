import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Button, Card, Columns, IconButton, Row, Screen, T } from '@/components/ui';
import { BODY_PART_LABEL, getExercise } from '@/data/exercises';
import { bestLabel, plural, shortDate, volume } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { addWeeks, weekSummary } from '@/lib/progress';
import { goalsOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { weekStart } from '@/lib/training';

export default function Week() {
  const { ago } = useLocalSearchParams<{ ago?: string }>();
  const profile = useStore((s) => s.profile)!;
  const workouts = useStore((s) => s.workouts);
  const [back, setBack] = useState(Number(ago) || 0);
  const now = useNow(60_000);
  const s = weekSummary(workouts, addWeeks(weekStart(now).getTime(), -back));
  const goal = goalsOf(profile).week;
  const change = s.previousVolume > 0 && back > 0 ? Math.round((s.volume / s.previousVolume - 1) * 100) : null;
  const dates = `${shortDate(s.from)} to ${shortDate(s.to)}`;
  const names = (list: typeof s.missed) => list.map((p) => BODY_PART_LABEL[p].toLowerCase()).join(', ');
  const headline = s.count >= goal ? 'Weekly goal met' : back === 0 ? `${plural(goal - s.count, 'workout')} to go` : `${s.count} of ${goal} workouts`;

  return (
    <Screen>
      <Row>
        <View style={{ flex: 1 }}>
          <T v="small" tone="muted">{dates}</T>
          <T v="title" header>{back === 0 ? 'This week' : back === 1 ? 'Last week' : `${back} weeks ago`}</T>
        </View>
        <IconButton icon="back" label="Week before" onPress={() => setBack(back + 1)} />
        {back > 0 && <IconButton icon="chevron" label="Week after" onPress={() => setBack(back - 1)} />}
      </Row>
      <Columns>
        <>
          <Card tinted>
            <T v="heading">{headline}</T>
            <T>{s.count === 0 ? 'No workouts logged.' : `${plural(s.count, 'workout')}, ${plural(s.minutes, 'minute')} and ${plural(s.sets, 'set')}.`}</T>
          </Card>
          <Row style={{ alignItems: 'stretch' }}>
            <Card style={{ flex: 1, gap: 4 }}>
              <T v="small" tone="muted">Volume lifted</T>
              <T v="number">{volume(s.volume, profile.unit)}</T>
              {change !== null && <T v="small" tone="soft">{change >= 0 ? '+' : ''}{change}% on the week before</T>}
            </Card>
            <Card style={{ flex: 1, gap: 4 }}>
              <T v="small" tone="muted">Personal bests</T>
              <T v="number">{s.bests.length}</T>
            </Card>
          </Row>
          {s.bests.length > 0 && (
            <Card>
              <T v="strong">New bests</T>
              {s.bests.map((b, i) => (
                <Row key={i}>
                  <T style={{ flex: 1 }}>{getExercise(b.exerciseId)?.name}</T>
                  <T v="strong">{bestLabel(b, profile.unit)}</T>
                </Row>
              ))}
            </Card>
          )}
        </>
        <>
          <Card style={{ backgroundColor: '#000' }}>
            <BodyMap levels={Object.fromEntries(s.trained.map((p) => [p, 1]))} height={300} />
          </Card>
          {s.count > 0 && <T v="small">{s.missed.length ? `Not trained as the main muscle: ${names(s.missed)}.` : 'You trained every body part.'}</T>}
          {s.count > 0 && (
            <Button
              kind="quiet"
              icon="share"
              label="Share this week"
              onPress={() => void Share.share({ message: `My training week, ${dates}: ${plural(s.count, 'workout')}, ${plural(s.sets, 'set')}, ${volume(s.volume, profile.unit)} lifted${s.bests.length ? ` and ${plural(s.bests.length, 'personal best')}` : ''}. Logged with squareUpGym.` }).catch(() => undefined)}
            />
          )}
        </>
      </Columns>
    </Screen>
  );
}
