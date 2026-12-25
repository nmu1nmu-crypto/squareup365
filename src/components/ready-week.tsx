import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { getExercise } from '@/data/exercises';
import { DAYS_A_WEEK, USUAL_DAYS, type ReadyWeek } from '@/data/ready-weeks';
import { LEVEL_FOR } from '@/data/routines';
import { CARD_COLORS } from '@/lib/card-colors';
import { goalOf, WEEKDAYS } from '@/lib/options';
import { dayNames, infoOf, kitFor, nameOf, tipsFor, turnsOf, weekColor, weekCopyId, weekOfCopy } from '@/lib/routine';
import { fits } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { estimateMinutes, listed } from '@/lib/training';
import { weekRoutines } from '@/lib/week';
import { DayPicker } from './choices';
import { Icon } from './icon';
import { ReadyItems } from './ready-items';
import { CardText, HeroFact, LevelPill, RoutineHero } from './routine-hero';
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

  const goal = goalOf(w.goal);
  const all = w.workouts.flatMap((x) => x.items);
  const minutes = w.workouts.map((x) => estimateMinutes(x.items, w.restSeconds));
  const [least, most] = [Math.min(...minutes), Math.max(...minutes)];
  const missing = [...new Set(all.map((i) => getExercise(i.exerciseId)!))].filter((ex) => !fits(ex, profile));
  const daysFor = (n: number) => turnsOf(w, USUAL_DAYS).filter((d) => d.workout === n).map((d) => d.day);

  return (
    <Screen
      hero={{ color: CARD_COLORS[weekColor(w)].fill, content: (
        <RoutineHero color={weekColor(w)} fallback="/ready">
          <CardText size={32} strong>{w.title}</CardText>
          <View style={styles.level}>
            <LevelPill label={w.level} />
            <CardText size={14}>{LEVEL_FOR[w.level]}</CardText>
          </View>
          <CardText size={16}>{w.note}</CardText>
          <View style={{ gap: 8 }}>
            <HeroFact icon={goal.icon}>{goal.label}: {goal.aim.toLowerCase()}</HeroFact>
            <HeroFact icon="calendar">{DAYS_A_WEEK} days a week, {w.workouts.length} different workouts</HeroFact>
            <HeroFact icon="workout">About {least === most ? most : `${least} to ${most}`} minutes each</HeroFact>
            <HeroFact icon="exercises">{kitFor(all).join(', ') || 'No equipment'}</HeroFact>
          </View>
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

/** Chooses the four days, says what goes where, and what it takes the place of. */
function AddWeekSheet({ week: w, open, onClose }: { week: ReadyWeek; open: boolean; onClose: () => void }) {
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const [days, setDays] = useState(USUAL_DAYS);
  const now = weekRoutines(profile, routines);
  const add = (on: number[] | null) => {
    useStore.getState().addWeek(w, on);
    onClose();
    router.navigate('/routines');
  };
  return (
    <Sheet open={open} onClose={onClose} title="Pick your four days">
      <DayPicker value={days} max={DAYS_A_WEEK} onChange={setDays} />
      <View style={{ gap: 6 }}>
        {turnsOf(w, days).map((d) => (
          <View key={d.day} style={{ flexDirection: 'row', gap: 12 }}>
            <T v="strong" style={{ width: 104 }}>{WEEKDAYS[d.day]}</T>
            <T style={{ flex: 1 }}>{w.workouts[d.workout].title}</T>
          </View>
        ))}
        {days.length < DAYS_A_WEEK && <T tone="soft">Tap a day to add it. You need {DAYS_A_WEEK - days.length} more.</T>}
      </View>
      {now.length > 0 && <T v="small" tone="soft">This takes the place of your week now: {now.map(nameOf).join(', ')}. {now.length === 1 ? 'It stays' : 'They stay'} in your routines, without a day.</T>}
      <Button label="Make this my week" disabled={days.length !== DAYS_A_WEEK} onPress={() => add(days)} />
      <Button kind="quiet" label={`Just add the ${w.workouts.length} routines`} onPress={() => add(null)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  level: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
});
