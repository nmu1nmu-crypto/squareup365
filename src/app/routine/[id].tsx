import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Dose } from '@/components/dose';
import { Icon } from '@/components/icon';
import { Button, Card, Columns, Confirm, Field, IconButton, Row, Screen, Segmented, T } from '@/components/ui';
import { RoutineDays } from '@/components/week-sheets';
import { getExercise } from '@/data/exercises';
import { REST_OPTIONS } from '@/lib/options';
import { nameOf, sessionOf, sourceOf } from '@/lib/routine';
import { fits } from '@/lib/setup';
import { shareText } from '@/lib/share';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { partLevels } from '@/lib/trainer';
import { estimateMinutes, listed } from '@/lib/training';
import type { PlanItem } from '@/lib/types';

/** Editor for one of your routines. Every change saves straight away. */
export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const routine = useStore((s) => s.routines.find((r) => r.id === id && listed(r)));
  const profile = useStore((s) => s.profile)!;
  const custom = useStore((s) => s.customExercises);
  const active = useStore((s) => s.active);
  const { updateRoutine, deleteRoutine, archiveRoutine, start } = useStore.getState();
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  if (!routine) return <Redirect href="/routines" />;

  const { items } = routine;
  const save = (next: PlanItem[]) => updateRoutine(id, { items: next });
  const change = (index: number, c: Partial<PlanItem>) => save(items.map((x, i) => (i === index ? { ...x, ...c } : x)));
  const move = (index: number, by: number) => {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    save(next);
  };
  const title = nameOf(routine);
  const source = sourceOf(routine);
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
          <Button icon="play" label={active ? 'Workout in progress' : 'Start'} disabled={!items.length || !!active} style={{ flex: 2 }} onPress={() => { start(sessionOf(routine)); router.dismissTo('/'); }} />
        </Row>
      }>
      <Stack.Screen options={{ title: 'Routine' }} />
      <Columns lead>
        <>
          <Field label="Routine name" placeholder="Name this routine" value={routine.title} onChangeText={(v) => updateRoutine(id, { title: v })} maxLength={40} returnKeyType="done" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name={source.icon} size={15} color={t.muted} />
            <T v="small" tone="muted">{source.label}. Tap the name to change it.</T>
          </View>
          <Card>
            <T v="strong">Which days?</T>
            <RoutineDays routine={routine} />
          </Card>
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
                <Dose exercise={ex} value={item} onChange={(c) => change(i, c)} />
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
          <Button kind="quiet" icon="archive" label="Archive routine" onPress={() => { archiveRoutine(id); router.dismissTo('/routines'); }} />
          <T v="small" tone="muted">Archiving hides it. You can bring it back from the Routines page at any time.</T>
          <Button kind="danger" icon="trash" label="Delete routine" onPress={() => setDeleting(true)} />
        </>
      </Columns>
      <Confirm open={deleting} onClose={() => setDeleting(false)} onConfirm={() => { deleteRoutine(id); router.dismissTo('/routines'); }} title="Delete this routine?" message="It’s taken out of your week too. Workouts you already did with it stay in your history." action="Delete" />
    </Screen>
  );
}
