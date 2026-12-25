import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FilterBar } from '@/components/filter-bar';
import { Icon } from '@/components/icon';
import { CardText, LevelPill } from '@/components/routine-hero';
import { Sheet, SheetRow } from '@/components/sheet';
import { Button, Card, Screen, T } from '@/components/ui';
import { DAYS_A_WEEK, READY_WEEKS, type ReadyWeek } from '@/data/ready-weeks';
import { CATEGORIES, LEVELS, READY_ROUTINES, type Level, type ReadyRoutine } from '@/data/routines';
import { CARD_COLORS } from '@/lib/card-colors';
import { useLayout } from '@/lib/hooks';
import { plural } from '@/lib/format';
import { GOALS, goalOf } from '@/lib/options';
import { needsNothing, readyColor, weekColor, weekOfCopy } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { TRAINER_NAME } from '@/lib/trainer';
import { estimateMinutes, listed } from '@/lib/training';
import type { Goal } from '@/lib/types';

/** Ready-made routines by category, in colours that show the level. */
export default function Explore() {
  const t = useTheme();
  const edge = useLayout().two ? 28 : 20;
  const routines = useStore((s) => s.routines);
  const [level, setLevel] = useState<Level | null>(null);
  const [bare, setBare] = useState(false);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [asking, setAsking] = useState(false);
  const pick = (g: Goal | null) => {
    setGoal(g);
    setAsking(false);
  };
  const clear = () => {
    setLevel(null);
    setBare(false);
    setGoal(null);
  };
  const fits = (r: { level: Level; goal: Goal }) => (!level || r.level === level) && (!goal || r.goal === goal);
  const shown = READY_ROUTINES.filter((r) => fits(r) && (!bare || needsNothing(r)));
  const weeks = READY_WEEKS.filter((w) => fits(w) && (!bare || w.workouts.every(needsNothing)));
  const mine = new Set(routines.filter(listed).map((r) => weekOfCopy(r.readyId)?.id ?? r.readyId));
  return (
    <Screen>
      <FilterBar
        label="Goal, level and equipment"
        filters={[
          { key: 'goal', label: goal ? goalOf(goal).label : 'Goal', on: !!goal, menu: true, onPress: () => setAsking(true) },
          { key: 'all', label: 'All', on: !level && !bare && !goal, onPress: clear },
          ...LEVELS.map((l) => ({ key: l, label: l, on: level === l, onPress: () => setLevel(level === l ? null : l) })),
          { key: 'bare', label: 'No equipment', on: bare, onPress: () => setBare(!bare) },
        ]}
      />
      {goal && shown.length > 0 && (
        <View style={styles.count}>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="strong">{plural(shown.length + weeks.length, 'routine')}</T>
            <T v="small">{goalOf(goal).detail}</T>
          </View>
          <Button kind="quiet" label="Clear" onPress={() => setGoal(null)} style={{ minHeight: 44, paddingHorizontal: 16 }} />
        </View>
      )}
      {!shown.length && (
        <Card>
          <T v="heading" header>Nothing fits all of those</T>
          {goal === 'strength' && bare ? (
            <>
              <T>Getting stronger needs something heavy to lift. Without equipment, building muscle is the closest.</T>
              <Button label="Show Muscle instead" onPress={() => setGoal('muscle')} />
            </>
          ) : (
            <Button label="Clear filters" onPress={clear} />
          )}
        </Card>
      )}
      {!goal && <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/trainer', params: { way: 'say' } })} style={({ pressed }) => [styles.ask, { backgroundColor: t.accent, opacity: pressed ? 0.85 : 1 }]}>
        <View style={{ flex: 1, gap: 3 }}>
          <T v="heading" tone="onAccent">Can’t find one that fits?</T>
          <T tone="onAccent" style={{ fontSize: 14, lineHeight: 20 }}>Tell {TRAINER_NAME} your time, equipment and the muscles you want to train.</T>
        </View>
        <Icon name="spark" size={32} color={t.onAccent} />
      </Pressable>}
      {CATEGORIES.map((c) => {
        // Each level's four-day weeks follow its single routines.
        const cards = LEVELS.flatMap((l) => [...shown, ...weeks].filter((r) => r.category === c.id && r.level === l));
        return (
          cards.length > 0 && (
            <View key={c.id} style={{ marginTop: 10, gap: 12 }}>
              <View style={{ gap: 2 }}>
                <T v="heading" header>{c.title}</T>
                <T v="small" tone="muted">{c.note}</T>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -edge, flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingHorizontal: edge }}>
                {cards.map((r) => <ReadyCard key={r.id} card={r} mine={mine.has(r.id)} />)}
              </ScrollView>
            </View>
          )
        );
      })}
      <Sheet open={asking} onClose={() => setAsking(false)} title="What’s your goal?">
        <View>
          {GOALS.map((g, i) => <SheetRow key={g.value} first={i === 0} icon={g.icon} title={`${g.label}: ${g.aim.toLowerCase()}`} detail={g.detail} on={goal === g.value} onPress={() => pick(g.value)} />)}
        </View>
        <Button kind="quiet" label="Any goal" onPress={() => pick(null)} />
      </Sheet>
    </Screen>
  );
}

function ReadyCard({ card: r, mine }: { card: ReadyRoutine | ReadyWeek; mine: boolean }) {
  const week = 'workouts' in r ? r : null;
  const minutes = Math.max(...('workouts' in r ? r.workouts : [r]).map((x) => estimateMinutes(x.items, r.restSeconds)));
  const often = week ? `${DAYS_A_WEEK} days a week` : `${(r as ReadyRoutine).timesPerWeek} times a week`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${r.title}, ${r.level}, ${goalOf(r.goal).label}, ${minutes} minutes, ${often}${week ? `, ${week.workouts.length} different workouts` : ''}${mine ? ', in your routines' : ''}`}
      onPress={() => router.push({ pathname: '/ready/[id]', params: { id: r.id } })}
      style={({ pressed }) => [styles.card, { backgroundColor: CARD_COLORS['workouts' in r ? weekColor(r) : readyColor(r)].fill, opacity: pressed ? 0.8 : 1 }]}>
      <LevelPill label={r.level} icon={mine ? 'check' : undefined} />
      <CardText size={19} strong>{r.title}</CardText>
      <View style={{ flex: 1 }} />
      <CardText size={13} strong>{goalOf(r.goal).label}</CardText>
      <CardText size={13}>{`${week ? `${week.workouts.length} workouts\nUp to ` : ''}${minutes} min\n${often}`}</CardText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ask: { borderRadius: 26, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  card: { width: 158, minHeight: 164, borderRadius: 28, padding: 14, gap: 8 },
});
