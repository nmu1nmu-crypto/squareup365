import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { DayPicker, isPlannable, TimePicker, type Days } from '@/components/choices';
import { Button, Card, Columns, LinkRow, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, BODY_PARTS, getExercise } from '@/data/exercises';
import { plural } from '@/lib/format';
import { useBySession } from '@/lib/hooks';
import { GOALS, goalOf, PLACES, WEEKDAYS } from '@/lib/options';
import { SPREAD, weekdaysOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { partLevels } from '@/lib/trainer';
import { buildPlan, estimateMinutes } from '@/lib/training';

const COUNTS = ([2, 3, 4, 5] as const).map((n) => ({ value: n as Days, label: String(n) }));

/** Tries out a different week before you commit to it. */
export default function PlanScreen() {
  const profile = useStore((s) => s.profile)!;
  const bySession = useBySession();
  const { planWeek, updateProfile } = useStore.getState();
  const [goal, setGoal] = useState(profile.goal);
  const [weekdays, setWeekdays] = useState(weekdaysOf(profile) ?? SPREAD[profile.daysPerWeek]);
  const [minutes, setMinutes] = useState(profile.minutes);
  // One day isn't a plan, so the week below keeps its shape until there are two.
  const ready = isPlannable(weekdays);
  const daysPerWeek = ready ? (weekdays.length as Days) : 2;
  const [place, setPlace] = useState(profile.place);
  const plan = useMemo(() => buildPlan({ ...profile, goal, daysPerWeek, place, minutes }), [profile, goal, daysPerWeek, place, minutes]);
  const all = plan.sessions.flatMap((s) => s.items);
  const levels = partLevels(all);
  const missing = BODY_PARTS.filter((p) => !all.some((i) => getExercise(i.exerciseId)!.bodyPart === p));

  return (
    <Screen
      footer={
        <Button
          label={!ready ? 'Pick at least 2 days' : bySession ? 'Use these sessions' : 'Use this week'}
          disabled={!ready}
          onPress={() => {
            updateProfile({ goal, minutes, place });
            planWeek(plan.sessions, weekdays, 'setup');
            router.dismissTo('/routines');
          }}
        />
      }>
      {bySession && <Stack.Screen options={{ title: 'Plan your sessions' }} />}
      <Columns>
        <>
          <T v="strong">{bySession ? 'How many sessions?' : 'Which days?'}</T>
          {bySession ? <Segmented label="Sessions" options={COUNTS} value={daysPerWeek} onChange={(n) => setWeekdays(SPREAD[n])} /> : <DayPicker value={weekdays} onChange={setWeekdays} />}
          <T v="strong">How long each time?</T>
          <TimePicker value={minutes} onChange={setMinutes} />
          <T v="strong">What for?</T>
          <Segmented tight label="Goal" options={GOALS} value={goal} onChange={setGoal} />
          <T v="small">{goal === 'hiit' ? 'Weights first, then short intervals. Your heart gets fitter and you keep your strength.' : goalOf(goal).detail}</T>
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
                  <T v="small" tone="muted">{bySession ? `Session ${i + 1}` : (WEEKDAYS[weekdays[i]] ?? `Day ${i + 1}`)}</T>
                  <T v="heading">{s.title}</T>
                  <T v="small">{plural(s.items.length, 'exercise')} · about {estimateMinutes(s.items, s.restSeconds)} min</T>
                </View>
              </Row>
              <T v="small" tone="muted">{s.items.map((x) => getExercise(x.exerciseId)!.name).join(', ')}</T>
            </Card>
          ))}
          <T v="small" tone="muted">{bySession ? 'These take the place of your sessions now,' : 'This fills My week with new routines,'} and you can edit any of them. Routines you made or changed stay in your list.</T>
        </>
      </Columns>
    </Screen>
  );
}

const styles = StyleSheet.create({ map: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' } });
