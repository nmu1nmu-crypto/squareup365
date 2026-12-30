import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { keepGoal } from '@/lib/ask';
import type { AimKind } from '@/lib/ask-types';
import { daysAWeek, isMyWeek, longest, simplest, weekFor, type GoalWeek } from '@/lib/goal-match';
import { useBySession } from '@/lib/hooks';
import { readyLead } from '@/lib/lead';
import { WEEKDAYS } from '@/lib/options';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { Figure } from './figure';
import { Icon } from './icon';
import { WeekSheet } from './ready-week';
import { Button, Card, T } from './ui';

/** The best week for a goal and one simpler choice, picked on the phone. Using or opening one saves the goal, so it can be checked later. */
export function GoalFinds({ kind }: { kind: AimKind }) {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const week = weekFor(kind, profile);
  const bySession = useBySession();
  const one = simplest(kind, profile, week);
  const open = (id: string) => {
    keepGoal(kind);
    router.push({ pathname: '/ready/[id]', params: { id } });
  };
  return (
    <>
      <T v="heading" header>{week ? (bySession ? 'Best sessions for you' : 'Best week for you') : one ? 'A good fit for you' : 'Nothing fits yet'}</T>
      <T v="small">{week || one ? `Matched to your goal, level, ${bySession ? 'number of sessions' : 'days'} and equipment. No AI, and nothing leaves your phone.` : 'Nothing suits both your equipment and the movements you leave out. Change either one, or look through every routine.'}</T>
      {week && <Week kind={kind} week={week} onOpen={open} />}
      {one && (
        <>
          {week && <T v="heading" header>{'workouts' in one ? bySession ? 'Or a ready-made set' : 'Or a ready-made week' : 'Or keep to one routine'}</T>}
          <Pressable accessibilityRole="button" onPress={() => open(one.id)} style={({ pressed }) => [styles.row, { backgroundColor: t.card, borderColor: t.line, opacity: pressed ? 0.8 : 1 }]}>
            <View style={[styles.thumb, { backgroundColor: t.inset }]}><Figure exerciseId={readyLead(one.id)} width={84} height={84} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="strong" style={{ fontSize: 17 }}>{one.title}</T>
              <T v="small" tone="soft">{one.level ?? 'All levels'}, {daysAWeek(one)} {!bySession ? 'days a week' : 'workouts' in one ? 'sessions' : 'times a week'}, {longest(one)} min</T>
              <T v="small" tone="muted">{one.note}</T>
            </View>
          </Pressable>
        </>
      )}
      {!week && !one && <Button kind="quiet" icon="exercises" label="Change your equipment" onPress={() => router.push('/equipment')} />}
      <Button kind="quiet" icon="explore" label="See all routines" onPress={() => router.push('/ready')} />
    </>
  );
}

function Week({ kind, week, onOpen }: { kind: AimKind; week: GoalWeek; onOpen: (id: string) => void }) {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const [adding, setAdding] = useState(false);
  const bySession = useBySession();
  const mine = isMyWeek(week, profile, routines);
  const copies = week.days.map((d) => d.copy);
  // Only these goals lean on cardio.
  const walk = ['fat', 'weight', 'fitness'].includes(kind) && week.cardio < 150;
  return (
    <Card tinted>
      <T v="strong" style={{ fontSize: 17 }}>{bySession ? week.title.replace(/\bday(s?)\b/g, 'session$1') : week.title}</T>
      <T>{week.why}</T>
      <View>
        {week.days.map((d, i) => (
          <Pressable key={d.day} accessibilityRole="button" accessibilityLabel={`${bySession ? `Session ${i + 1}` : WEEKDAYS[d.day]}, ${d.copy.title}, ${d.minutes} minutes`} onPress={() => onOpen(d.copy.readyId.split(':')[0])} style={({ pressed }) => [styles.day, { opacity: pressed ? 0.7 : 1 }]}>
            <T v="strong" tone="accent" style={{ width: bySession ? 20 : 40 }}>{bySession ? i + 1 : WEEKDAYS[d.day].slice(0, 3)}</T>
            <T v="strong" style={{ flex: 1 }}>{d.copy.title}</T>
            <T v="small" tone="muted">{d.minutes} min</T>
            <Icon name="chevron" size={16} color={t.muted} />
          </Pressable>
        ))}
      </View>
      {walk && <T v="small" tone="soft">{week.cardio ? `That’s about ${week.cardio} minutes of cardio. ` : ''}Add brisk walks and build up to 150 active minutes a week. A walk, run or ride outside can replace any cardio {bySession ? 'session' : 'day'}.</T>}
      {mine ? <Button kind="quiet" icon="check" label={bySession ? 'These are your sessions' : 'This is your week'} onPress={() => router.navigate('/routines')} /> : <Button icon="plus" label={bySession ? 'Use these sessions' : 'Use this week'} onPress={() => setAdding(true)} />}
      <WeekSheet
        key={week.days.map((d) => d.day).join()}
        usual={week.days.map((d) => d.day)}
        titles={copies.map((c) => c.title)}
        routines={new Set(copies.map((c) => c.readyId)).size}
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={(on) => {
          keepGoal(kind);
          useStore.getState().addGoalWeek(copies, on);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 24, borderWidth: 1, padding: 10 },
  thumb: { width: 84, height: 84, borderRadius: 18, overflow: 'hidden' },
  day: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
});
