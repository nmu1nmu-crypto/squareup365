import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { getExercise } from '@/data/exercises';
import { usualDays, type ReadyWeek } from '@/data/ready-weeks';
import { readyLead } from '@/lib/lead';
import { WEEKDAYS } from '@/lib/options';
import { dayNames, infoOf, kitFor, nameOf, tipsFor, turnsOf, weekCopyId, weekOfCopy } from '@/lib/routine';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { estimateMinutes, listed } from '@/lib/training';
import { weekRoutines } from '@/lib/week';
import { DayPicker } from './choices';
import { Icon } from './icon';
import { ReadyItems, ReadyWords } from './ready-items';
import { RoutineHero, STAGE } from './routine-hero';
import { Sheet } from './sheet';
import { Button, Card, Columns, Screen, T } from './ui';

/** A card from Explore that holds several workouts: what is in each, and which days they go on. */
export function ReadyWeekPage({ week: w }: { week: ReadyWeek }) {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const active = useStore((s) => s.active);
  const mine = useStore((s) => s.routines.some((r) => listed(r) && weekOfCopy(r.readyId) === w));
  const [shut, setShut] = useState<number[]>(w.workouts.map((_, i) => i).slice(1));
  const [adding, setAdding] = useState(false);

  const all = w.workouts.flatMap((x) => x.items);
  const minutes = w.workouts.map((x) => estimateMinutes(x.items, w.restSeconds));
  const [least, most] = [Math.min(...minutes), Math.max(...minutes)];
  const missing = [...new Set(all.map((i) => getExercise(i.exerciseId)!))].filter((ex) => !fits(ex, profile));
  const daysFor = (n: number) => turnsOf(w, usualDays(w)).filter((d) => d.workout === n).map((d) => d.day);

  return (
    <Screen
      hero={{ color: STAGE, content: (
        <RoutineHero exerciseId={readyLead(w.id)} height={300} fallback="/ready">
          <ReadyWords card={w} facts={[[least === most ? most : `${least}–${most}`, 'minutes'], [usualDays(w).length, 'days a week'], [w.workouts.length, 'workouts']]} kit={kitFor(all)} />
        </RoutineHero>
      ) }}
      footer={mine ? <Button label="Open my routines" onPress={() => router.navigate('/routines')} /> : <Button icon="plus" label="Add this week" onPress={() => setAdding(true)} />}>
      <Columns>
        <View style={{ gap: 14 }}>
          {w.workouts.map((x, i) => {
            const open = !shut.includes(i);
            return (
              <Card key={x.title} style={{ gap: 6 }}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => setShut(open ? [...shut, i] : shut.filter((n) => n !== i))} style={styles.head}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="heading">{x.title}</T>
                    <T v="small" tone="soft">{`${dayNames(daysFor(i))}\n${infoOf(x.items, w.restSeconds)}`}</T>
                  </View>
                  <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}><Icon name="chevron" size={20} color={t.muted} /></View>
                </Pressable>
                {open && <ReadyItems items={x.items} />}
                {open && <Button kind="quiet" icon="play" label={active ? 'Workout in progress' : 'Try this one now'} disabled={!!active} onPress={() => { useStore.getState().start({ title: `${w.title}: ${x.title}`, items: x.items, restSeconds: w.restSeconds, routineId: weekCopyId(w, i) }); router.dismissTo('/'); }} />}
              </Card>
            );
          })}
        </View>
        <Card>
          <T v="heading" header>How to do it</T>
          {tipsFor({ ...w, items: all }, true).map((tip) => <T key={tip}>{tip}</T>)}
          {missing.length > 0 && <T v="small" tone="soft">Your equipment here doesn’t cover {missing.map((m) => m.name.toLowerCase()).join(', ')}. Add the week to swap {missing.length === 1 ? 'it' : 'them'}.</T>}
          <T v="small" tone="muted">Each workout is saved as its own routine, so you can change anything.</T>
        </Card>
      </Columns>
      <AddWeekSheet week={w} open={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}

/** Chooses the days, says what goes where, and what it takes the place of. */
function AddWeekSheet({ week: w, open, onClose }: { week: ReadyWeek; open: boolean; onClose: () => void }) {
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const count = usualDays(w).length;
  const [days, setDays] = useState(usualDays(w));
  const now = weekRoutines(profile, routines);
  const add = (on: number[] | null) => {
    useStore.getState().addWeek(w, on);
    onClose();
    router.navigate('/routines');
  };
  return (
    <Sheet open={open} onClose={onClose} title={`Pick your ${count === 6 ? 'six' : 'four'} days`}>
      <DayPicker value={days} max={count} onChange={setDays} />
      <View style={{ gap: 6 }}>
        {turnsOf(w, days).map((d) => (
          <View key={d.day} style={{ flexDirection: 'row', gap: 12 }}>
            <T v="strong" style={{ width: 104 }}>{WEEKDAYS[d.day]}</T>
            <T style={{ flex: 1 }}>{w.workouts[d.workout].title}</T>
          </View>
        ))}
        {days.length < count && <T tone="soft">Tap a day to add it. You need {count - days.length} more.</T>}
      </View>
      {now.length > 0 && <T v="small" tone="soft">This takes the place of your week now: {now.map(nameOf).join(', ')}. {now.length === 1 ? 'It stays' : 'They stay'} in your routines, without a day.</T>}
      <Button label="Make this my week" disabled={days.length !== count} onPress={() => add(days)} />
      <Button kind="quiet" label={`Just add the ${w.workouts.length} routines`} onPress={() => add(null)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
});
