import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { Poster } from '@/components/demo';
import { Dose } from '@/components/dose';
import { DragList } from '@/components/drag-list';
import { Icon } from '@/components/icon';
import { Sheet, SheetRow } from '@/components/sheet';
import { SwipeList, SwipeRow } from '@/components/swipe-row';
import { Button, Card, Columns, Field, IconButton, RoundButton, Row, Screen, Segmented, T } from '@/components/ui';
import { RoutineDays, RoutineSheet, type RoutineChoice } from '@/components/week-sheets';
import { getExercise } from '@/data/exercises';
import { splice } from '@/lib/list';
import { dose } from '@/lib/format';
import { REST_OPTIONS } from '@/lib/options';
import { copyAt, nameOf, sessionOf, sourceOf } from '@/lib/routine';
import { fits } from '@/lib/setup';
import { shareText } from '@/lib/share';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { partLevels } from '@/lib/trainer';
import { estimateMinutes, listed } from '@/lib/training';
import type { PlanItem } from '@/lib/types';
import { offerUndo } from '@/lib/undo';

/** Editor for one of your routines. Every change saves straight away. */
export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const routine = useStore((s) => s.routines.find((r) => r.id === id && listed(r)));
  const profile = useStore((s) => s.profile)!;
  const custom = useStore((s) => s.customExercises);
  const active = useStore((s) => s.active);
  const { updateRoutine, start } = useStore.getState();
  const [choice, setChoice] = useState<RoutineChoice | null>(null);
  // The exercise whose menu is open. `at` is kept while it fades out.
  const [changing, setChanging] = useState(false);
  const [at, setAt] = useState(0);
  const [copied, setCopied] = useState<string | null>(null);
  if (!routine) return <Redirect href="/routines" />;

  const { items } = routine;
  const save = (next: PlanItem[]) => updateRoutine(id, { items: next });
  const change = (index: number, c: Partial<PlanItem>) => save(items.map((x, i) => (i === index ? { ...x, ...c } : x)));
  const move = (from: number, to: number) => save(splice(splice(items, from, 1), to, 0, items[from]));
  const step = (by: number) => {
    move(at, at + by);
    setAt(at + by);
  };
  const remove = (index: number) => {
    const gone = items[index];
    save(splice(items, index, 1));
    offerUndo(`${getExercise(gone.exerciseId)?.name ?? 'Exercise'} removed`, () => {
      const now = useStore.getState().routines.find((r) => r.id === id);
      if (now) save(splice(now.items, index, 0, gone));
    });
  };
  const picked = getExercise(items[at]?.exerciseId ?? '');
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
          <Row>
            <Field label="Routine name" placeholder="Name this routine" value={routine.title} onChangeText={(v) => updateRoutine(id, { title: v })} maxLength={40} returnKeyType="done" style={{ flex: 1, minWidth: 0 }} />
            <RoundButton icon="more" label="Routine options" onPress={() => setChoice({ id, mode: 'menu' })} />
          </Row>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name={source.icon} size={15} color={t.muted} />
            <T v="small" tone="muted">{source.label}. Tap the name to change it.</T>
          </View>
          <Card>
            <T v="strong">Which days?</T>
            <RoutineDays routine={routine} />
          </Card>
          {!items.length && <Card><T>Add your first exercise, then set how many sets and reps you want. Weights are suggested for you when you start.</T></Card>}
          {items.length > 0 && (
            <Card style={{ paddingVertical: 4, paddingLeft: 6, paddingRight: 12 }}>
              <SwipeList>
                <DragList items={items} keyOf={(item, i) => `${item.exerciseId}-${copyAt(items, i)}`} onMove={move}>
                  {(item, i, handle) => {
                    const ex = getExercise(item.exerciseId);
                    if (!ex) return null;
                    const open = () => {
                      setAt(i);
                      setChanging(true);
                    };
                    return (
                      <SwipeRow actions={[{ icon: 'trash', label: 'Remove', danger: true, onPress: () => remove(i) }]}>
                        <View style={[styles.item, { borderColor: t.line, borderTopWidth: i ? 1 : 0 }]}>
                          {handle}
                          <Pressable accessibilityRole="button" accessibilityLabel={`${ex.name}, ${dose(ex, item.sets, item.reps)}. Change`} onPress={open} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
                            <View style={styles.thumb}><Poster exercise={ex} compact /></View>
                            <View style={{ flex: 1 }}>
                              <T v="strong">{ex.name}</T>
                              <T v="small" tone="muted">{dose(ex, item.sets, item.reps)}</T>
                              {!fits(ex, profile) && <T v="small" tone="soft">Needs equipment you don’t have here</T>}
                            </View>
                          </Pressable>
                          <IconButton icon="more" label={`Change ${ex.name}`} onPress={open} />
                        </View>
                      </SwipeRow>
                    );
                  }}
                </DragList>
              </SwipeList>
            </Card>
          )}
          {items.length > 1 && <T v="small" tone="muted">Drag the lines on the left to change the order.</T>}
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
        </>
      </Columns>
      <RoutineSheet editing choice={choice} onClose={() => setChoice(null)} />
      {/* Stays open while moving, so an exercise can go up several places. */}
      <Sheet open={changing} onClose={() => setChanging(false)} title={picked?.name ?? ''} detail={`Number ${at + 1} of ${items.length}`}>
        {picked && items[at] && <Dose exercise={picked} value={items[at]} onChange={(c) => change(at, c)} />}
        <View>
          <SheetRow first icon="swap" title="Swap for another exercise" onPress={() => { setChanging(false); router.push({ pathname: '/add-exercise', params: { routine: id, swap: items[at].exerciseId, copy: String(copyAt(items, at)) } }); }} />
          {at > 0 && <SheetRow icon="up" title="Move up" onPress={() => step(-1)} />}
          {at < items.length - 1 && <SheetRow icon="down" title="Move down" onPress={() => step(1)} />}
          <SheetRow icon="trash" title="Remove" onPress={() => { setChanging(false); remove(at); }} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 64, height: 46, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
});
