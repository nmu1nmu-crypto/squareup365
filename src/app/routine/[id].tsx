import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Button, Card, Columns, Confirm, Field, IconButton, Row, Screen, Segmented, Stepper, T } from '@/components/ui';
import { getExercise } from '@/data/exercises';
import { REST_OPTIONS } from '@/lib/options';
import { fits } from '@/lib/setup';
import { shareText } from '@/lib/share';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { partLevels } from '@/lib/trainer';
import { estimateMinutes } from '@/lib/training';
import type { PlanItem } from '@/lib/types';

/** Editor for one of your routines. Every change saves straight away. */
export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const routine = useStore((s) => s.routines.find((r) => r.id === id && !r.deletedAt));
  const profile = useStore((s) => s.profile)!;
  const custom = useStore((s) => s.customExercises);
  const active = useStore((s) => s.active);
  const { updateRoutine, deleteRoutine, start } = useStore.getState();
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  if (!routine) return <Redirect href="/workout" />;

  const { items } = routine;
  const save = (next: PlanItem[]) => updateRoutine(id, { items: next });
  const change = (index: number, c: Partial<PlanItem>) => save(items.map((x, i) => (i === index ? { ...x, ...c } : x)));
  const move = (index: number, by: number) => {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    save(next);
  };
  const title = routine.title.trim() || 'My routine';
  const share = async () => {
    const message = shareText({ ...routine, title }, custom);
    try {
      await Share.share({ message });
    } catch {
      // Some browsers have no share sheet. Closing it also lands here on the web.
      setCopied(message);
    }
  };

  return (
    <Screen
      footer={
        <Row>
          <Button kind="quiet" icon="share" label="Share" disabled={!items.length} onPress={() => void share()} style={{ flex: 1 }} />
          <Button icon="play" label={active ? 'Workout in progress' : 'Start'} disabled={!items.length || !!active} style={{ flex: 2 }} onPress={() => { start({ title, items, restSeconds: routine.restSeconds, routineId: id }); router.dismissTo('/workout'); }} />
        </Row>
      }>
      <Stack.Screen options={{ title: 'Routine' }} />
      <Columns lead>
        <>
          <Field label="Routine name" placeholder="Name this routine" value={routine.title} onChangeText={(v) => updateRoutine(id, { title: v })} maxLength={40} returnKeyType="done" />
          {!items.length && <Card><T>Add your first exercise, then set how many sets and reps you want. Weights are suggested for you when you start.</T></Card>}
          {items.map((item, i) => {
            const ex = getExercise(item.exerciseId);
            if (!ex) return null;
            return (
              <Card key={`${item.exerciseId}-${i}`} style={{ padding: 14 }}>
                <Row style={{ alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <T v="strong">{ex.name}</T>
                    {!fits(ex, profile) && <T v="small" tone="soft">Needs equipment you don’t have here.</T>}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {i > 0 && <IconButton icon="up" label={`Move ${ex.name} up`} onPress={() => move(i, -1)} />}
                    {i < items.length - 1 && <IconButton icon="down" label={`Move ${ex.name} down`} onPress={() => move(i, 1)} />}
                    <IconButton icon="close" label={`Remove ${ex.name}`} onPress={() => save(items.filter((_, x) => x !== i))} />
                  </View>
                </Row>
                <View style={styles.numbers}>
                  <View style={styles.number}><T v="small" tone="muted">Sets</T><Stepper label={`${ex.name} sets`} value={item.sets} min={1} max={10} onChange={(sets) => change(i, { sets })} /></View>
                  <View style={styles.number}><T v="small" tone="muted">{ex.timed === 'cardio' ? 'Minutes' : ex.timed ? 'Seconds' : 'Reps'}{ex.perSide ? ' a side' : ''}</T>
                    {ex.timed === 'cardio' ? (
                      <Stepper label={`${ex.name} minutes`} value={Math.max(1, Math.round(item.reps / 60))} min={1} max={120} onChange={(m) => change(i, { reps: m * 60 })} />
                    ) : ex.timed ? (
                      <Stepper label={`${ex.name} seconds`} value={item.reps} min={5} max={300} step={5} onChange={(reps) => change(i, { reps })} />
                    ) : (
                      <Stepper label={`${ex.name} reps`} value={item.reps} min={1} max={50} onChange={(reps) => change(i, { reps })} />
                    )}
                  </View>
                </View>
              </Card>
            );
          })}
          <Button kind={items.length ? 'quiet' : 'primary'} icon="plus" label="Add exercise" onPress={() => router.push({ pathname: '/add-exercise', params: { routine: id } })} />
        </>
        <>
          <Card>
            <Row>
              <T v="strong">Rest between sets</T>
              {items.length > 0 && <T v="small" tone="muted">about {estimateMinutes(items, routine.restSeconds)} min</T>}
            </Row>
            <Segmented label="Rest" options={REST_OPTIONS.some((o) => o.value === routine.restSeconds) ? REST_OPTIONS : [...REST_OPTIONS, { value: routine.restSeconds, label: `${routine.restSeconds}s` }].sort((a, b) => a.value - b.value)} value={routine.restSeconds} onChange={(restSeconds) => updateRoutine(id, { restSeconds })} />
          </Card>
          {items.length > 0 && (
            <Card style={{ backgroundColor: '#000' }}>
              <BodyMap levels={partLevels(items)} height={260} />
            </Card>
          )}
          {copied && (
            <Card>
              <T v="small">Copy this and send it to a friend.</T>
              <Field label="Shared routine text" value={copied} multiline selectTextOnFocus editable style={{ color: t.body, fontSize: 13 }} />
            </Card>
          )}
          <Button kind="danger" icon="trash" label="Delete routine" onPress={() => setDeleting(true)} />
        </>
      </Columns>
      <Confirm open={deleting} onClose={() => setDeleting(false)} onConfirm={() => { deleteRoutine(id); router.dismissTo('/workout'); }} title="Delete this routine?" message="Workouts you already did with it stay in your history." action="Delete" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  number: { flexGrow: 1, gap: 6, alignItems: 'flex-start' },
});
