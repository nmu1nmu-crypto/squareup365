import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { getExercise } from '@/data/exercises';
import { usualDays, type ReadyWeek } from '@/data/ready-weeks';
import { readyLead } from '@/lib/lead';
import { useBySession } from '@/lib/hooks';
import { WEEKDAYS } from '@/lib/options';
import { cardsOf, copiesOf, dayNames, infoOf, kitFor, nameOf, sessionNames, tipsFor, turnsOf, weekCopyId, weekTitle } from '@/lib/routine';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { estimateMinutes, listed } from '@/lib/training';
import { weekRoutines } from '@/lib/week';
import { DayPicker } from './choices';
import { Icon } from './icon';
import { ReadyItems, ReadyWords } from './ready-items';
import { RoutineBar, RoutineHero, STAGE } from './routine-hero';
import { Sheet } from './sheet';
import { Button, Card, Columns, Screen, T } from './ui';

/** A card from Explore that holds several workouts: what is in each, and which days they go on. */
export function ReadyWeekPage({ week: w }: { week: ReadyWeek }) {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const active = useStore((s) => s.active);
  const mine = useStore((s) => cardsOf(s.routines.filter(listed).map((r) => r.readyId)).has(w.id));
  const [shut, setShut] = useState<number[]>(w.workouts.map((_, i) => i).slice(1));
  const [adding, setAdding] = useState(false);
  const bySession = useBySession();

  const all = w.workouts.flatMap((x) => x.items);
  const minutes = w.workouts.map((x) => estimateMinutes(x.items, w.restSeconds));
  const [least, most] = [Math.min(...minutes), Math.max(...minutes)];
  const missing = [...new Set(all.map((i) => getExercise(i.exerciseId)!))].filter((ex) => !fits(ex, profile));
  const turns = turnsOf(w, usualDays(w));
  const whenFor = (n: number) => (bySession ? sessionNames(turns.flatMap((d, i) => (d.workout === n ? [i + 1] : []))) : dayNames(turns.filter((d) => d.workout === n).map((d) => d.day)));

  return (
    <Screen
      hero={{ color: STAGE, bar: <RoutineBar fallback="/ready" />, content: (
        <RoutineHero exerciseId={readyLead(w.id)} height={300}>
          <ReadyWords card={w} facts={[[least === most ? most : `${least}–${most}`, 'minutes'], [usualDays(w).length, bySession ? 'sessions' : 'days a week'], [w.workouts.length, 'workouts']]} kit={kitFor(all)} />
        </RoutineHero>
      ) }}
      footer={mine ? <Button label="Open my routines" onPress={() => router.navigate('/routines')} /> : <Button icon="plus" label={bySession ? 'Add these sessions' : 'Add this week'} onPress={() => setAdding(true)} />}>
      <Columns>
        <View style={{ gap: 14 }}>
          {w.workouts.map((x, i) => {
            const open = !shut.includes(i);
            return (
              <Card key={x.title} style={{ gap: 6 }}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => setShut(open ? [...shut, i] : shut.filter((n) => n !== i))} style={styles.head}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="heading">{x.title}</T>
                    <T v="small" tone="soft">{`${whenFor(i)}\n${infoOf(x.items, w.restSeconds)}`}</T>
                  </View>
                  <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}><Icon name="chevron" size={20} color={t.muted} /></View>
                </Pressable>
                {open && <ReadyItems items={x.items} />}
                {open && <Button kind="quiet" icon="play" label={active ? 'Workout in progress' : 'Try this one now'} disabled={!!active} onPress={() => { useStore.getState().start({ title: weekTitle(w, i), items: x.items, restSeconds: w.restSeconds, routineId: weekCopyId(w, i) }); router.dismissTo('/'); }} />}
              </Card>
            );
          })}
        </View>
        <Card>
          <T v="heading" header>How to do it</T>
          {tipsFor({ ...w, items: all }, w).map((tip) => <T key={tip}>{tip}</T>)}
          {missing.length > 0 && <T v="small" tone="soft">Your equipment here doesn’t cover {missing.map((m) => m.name.toLowerCase()).join(', ')}. Add {bySession ? 'the sessions' : 'the week'} to swap {missing.length === 1 ? 'it' : 'them'}.</T>}
          <T v="small" tone="muted">Each workout is saved as its own routine, so you can change anything.</T>
        </Card>
      </Columns>
      <AddWeekSheet week={w} open={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}

function AddWeekSheet({ week: w, open, onClose }: { week: ReadyWeek; open: boolean; onClose: () => void }) {
  return <WeekSheet usual={usualDays(w)} titles={usualDays(w).map((_, i) => w.workouts[i % w.workouts.length].title)} routines={w.workouts.length} open={open} onClose={onClose} onAdd={(on) => (w.days === 2 ? useStore.getState().addGoalWeek(copiesOf(w), on) : useStore.getState().addWeek(w, on))} />;
}

const COUNT = ['No', 'one', 'two', 'three', 'four', 'five', 'six'];

/** Chooses the days, says what goes where, and what it takes the place of. `titles` has one for each day. */
export function WeekSheet({ usual, titles, routines: made, open, onClose, onAdd }: { usual: number[]; titles: string[]; routines: number; open: boolean; onClose: () => void; onAdd: (days: number[] | null) => void }) {
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const count = usual.length;
  const [days, setDays] = useState(usual);
  const now = weekRoutines(profile, routines);
  const bySession = useBySession();
  const add = (on: number[] | null) => {
    onAdd(on);
    onClose();
    router.navigate('/routines');
  };
  return (
    <Sheet open={open} onClose={onClose} title={bySession ? (count === 1 ? 'Your new session' : `Your ${COUNT[count]} new sessions`) : count === 1 ? 'Pick your day' : `Pick your ${COUNT[count]} days`} detail={bySession ? 'Do them in this order, on any day.' : undefined}>
      {!bySession && <DayPicker value={days} max={count} onChange={setDays} />}
      <View style={{ gap: 6 }}>
        {days.map((day, i) => (
          <View key={day} style={{ flexDirection: 'row', gap: 12 }}>
            <T v="strong" style={{ width: 104 }}>{bySession ? `Session ${i + 1}` : WEEKDAYS[day]}</T>
            <T style={{ flex: 1 }}>{titles[i]}</T>
          </View>
        ))}
        {days.length < count && <T tone="soft">Tap a day to add it. You need {count - days.length} more.</T>}
      </View>
      {now.length > 0 && <T v="small" tone="soft">This takes the place of your {bySession ? 'sessions' : 'week'} now: {now.map(nameOf).join(', ')}. {now.length === 1 ? 'It stays' : 'They stay'} in your routines, without a {bySession ? 'session' : 'day'}.</T>}
      <Button label={bySession ? (count === 1 ? 'Make this my session' : 'Make these my sessions') : 'Make this my week'} disabled={days.length !== count} onPress={() => add(days)} />
      <Button kind="quiet" label={made === 1 ? 'Just add the routine' : `Just add the ${made} routines`} onPress={() => add(null)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
});
