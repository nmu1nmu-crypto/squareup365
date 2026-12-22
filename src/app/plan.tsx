import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Button, Card, Columns, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, BODY_PARTS, getExercise } from '@/data/exercises';
import { plural } from '@/lib/format';
import { DAYS, GOALS, PLACES } from '@/lib/options';
import { useStore } from '@/lib/store';
import { partLevels } from '@/lib/trainer';
import { buildPlan, estimateMinutes, planKey } from '@/lib/training';

/** Tries out a different week before you commit to it. */
export default function PlanScreen() {
  const profile = useStore((s) => s.profile)!;
  const current = useStore((s) => s.plan);
  const { createRoutine, setPlan, updateProfile } = useStore.getState();
  const [goal, setGoal] = useState(profile.goal);
  const [daysPerWeek, setDays] = useState(profile.daysPerWeek);
  const [place, setPlace] = useState(profile.place);
  const plan = useMemo(() => buildPlan({ ...profile, goal, daysPerWeek, place }), [profile, goal, daysPerWeek, place]);
  const all = plan.sessions.flatMap((s) => s.items);
  const levels = partLevels(all);
  const missing = BODY_PARTS.filter((p) => !all.some((i) => getExercise(i.exerciseId)!.bodyPart === p));
  const unchanged = current?.source === 'rules' && current.key === planKey({ ...profile, goal, daysPerWeek, place });

  return (
    <Screen
      footer={
        <Button
          label={unchanged ? 'This is your plan now' : 'Use this week'}
          disabled={unchanged}
          onPress={() => {
            updateProfile({ goal, daysPerWeek, place });
            setPlan(plan);
            router.dismissTo('/workout');
          }}
        />
      }>
      <Columns>
        <>
          <T v="strong">How many days?</T>
          <Segmented label="Days a week" options={DAYS} value={daysPerWeek} onChange={setDays} />
          <T v="strong">What for?</T>
          <Segmented label="Goal" options={GOALS.map((g) => ({ value: g.value, label: g.value[0].toUpperCase() + g.value.slice(1) }))} value={goal} onChange={setGoal} />
          <T v="strong">Where?</T>
          <Segmented label="Place" options={PLACES} value={place} onChange={setPlace} />
          <Card style={{ backgroundColor: '#000' }}>
            <BodyMap levels={levels} height={300} />
            <T v="small" tone="muted">{missing.length ? `Your equipment there leaves out ${missing.map((p) => BODY_PART_LABEL[p].toLowerCase()).join(', ')}.` : 'Every body part is trained at least once.'}</T>
          </Card>
          <Card style={{ paddingVertical: 6 }}>
            <LinkRow icon="exercises" title="Change your equipment" onPress={() => router.push('/equipment')} />
          </Card>
        </>
        <>
          {plan.sessions.map((s, i) => (
            <Card key={s.title}>
              <Row style={{ gap: 14 }}>
                <View style={styles.map}><BodyMap levels={partLevels(s.items)} height={92} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="small" tone="muted">Day {i + 1}</T>
                  <T v="heading">{s.title}</T>
                  <T v="small">{plural(s.items.length, 'exercise')} · about {estimateMinutes(s.items)} min</T>
                </View>
              </Row>
              <T v="small" tone="muted">{s.items.map((x) => getExercise(x.exerciseId)!.name).join(', ')}</T>
              <Button kind="quiet" icon="edit" label="Copy to my routines and edit" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: createRoutine({ title: s.title, items: s.items }) } })} />
            </Card>
          ))}
          <T v="small" tone="muted">Do them in order on any days that suit you. Missing a day never skips a workout.</T>
        </>
      </Columns>
    </Screen>
  );
}

const styles = StyleSheet.create({ map: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' } });
