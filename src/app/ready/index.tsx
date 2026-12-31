import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Figure } from '@/components/figure';
import { Icon } from '@/components/icon';
import { LevelBars, STAGE } from '@/components/routine-hero';
import { Sheet, SheetRow } from '@/components/sheet';
import { Button, Card, IconButton, RoundButton, Row, Screen, Switchy, T } from '@/components/ui';
import { usualDays } from '@/data/ready-weeks';
import { CATEGORIES, LEVELS, type Category, type Level } from '@/data/routines';
import { ON_EXPLORE, type ReadyCard } from '@/lib/explore';
import { useBySession, useLayout } from '@/lib/hooks';
import { readyLead } from '@/lib/lead';
import { GOALS, goalOf } from '@/lib/options';
import { aimOf, cardsOf, needsNothing } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { Tint, useTheme } from '@/lib/theme';
import { readyTint } from '@/lib/tint';
import { estimateMinutes, listed } from '@/lib/training';
import type { Goal } from '@/lib/types';

const bareOf = (r: ReadyCard) => ('workouts' in r ? r.workouts.every(needsNothing) : needsNothing(r));
/** True for a kind with no levels, like Mobility. */
const suitsAll = (id: Category) => !ON_EXPLORE.some((r) => r.level && r.category === id);
const GAP = 12;

/** Ready-made routines, one big poster at a time. The name at the top changes the kind of workout. */
export default function Explore() {
  const t = useTheme();
  const { two, width } = useLayout();
  const edge = two ? 28 : 20;
  const routines = useStore((s) => s.routines);
  const [kind, setKind] = useState<Category>(CATEGORIES[0].id);
  const [level, setLevel] = useState<Level | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [bare, setBare] = useState(false);
  const [sheet, setSheet] = useState<'kind' | 'filter' | null>(null);
  const [stage, setStage] = useState(0);

  const close = () => setSheet(null);
  const clear = () => {
    setLevel(null);
    setGoal(null);
    setBare(false);
  };
  const fitting = ON_EXPLORE.filter((r) => (!level || !r.level || r.level === level) && (!goal || r.goal === goal) && (!bare || bareOf(r)));
  const of = (id: Category) => fitting.filter((r) => r.category === id);
  const cards = of(kind);
  /** The kind with the most that fit, for when this one has none. The ones without a goal fit any level, so they only come up when nothing else does. */
  const other = cards.length ? undefined : [...CATEGORIES].filter((c) => of(c.id).length).sort((a, b) => Number(suitsAll(a.id)) - Number(suitsAll(b.id)) || of(b.id).length - of(a.id).length)[0];
  const mine = cardsOf(routines.filter(listed).map((r) => r.readyId));
  const filters = [goal && goalOf(goal).label, bare && 'No equipment'].filter(Boolean).join(', ');
  const across = two ? 340 : Math.min(380, width - edge * 2 - 16);

  return (
    <Screen
      fill
      header={
        <View style={styles.bar}>
          {/* A page opened from a link has nothing behind it. */}
          <IconButton round icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/routines'))} />
          <T v="strong" header style={styles.title}>Explore</T>
          <View style={styles.bar} />
        </View>
      }>
      <View style={{ gap: 2 }}>
        <Row>
          <Pressable accessibilityRole="button" accessibilityLabel={`${CATEGORIES.find((k) => k.id === kind)!.title}, ${cards.length} to choose from. Change the kind of workout`} onPress={() => setSheet('kind')} style={({ pressed }) => [styles.kind, { opacity: pressed ? 0.7 : 1 }]}>
            <T v="title" style={[styles.big, { flexShrink: 1 }]}>{CATEGORIES.find((k) => k.id === kind)!.title}</T>
            <Icon name="down" size={26} color={t.ink} />
          </Pressable>
          <RoundButton icon="filter" label={filters ? `Goal and equipment: ${filters}` : 'Goal and equipment'} primary={!!filters} onPress={() => setSheet('filter')} />
        </Row>
        {/* Nothing to choose from when every card in this kind suits everyone. */}
        {suitsAll(kind) ? <View style={styles.level}><T tone="muted">For all levels</T></View> : <View accessibilityRole="radiogroup" accessibilityLabel="Level" style={styles.levels}>
          {[null, ...LEVELS].map((l) => (
            <Pressable key={l ?? 'all'} accessibilityRole="radio" accessibilityState={{ checked: level === l }} aria-checked={level === l} hitSlop={{ left: 8, right: 8 }} onPress={() => setLevel(l)} style={styles.level}>
              <T v="strong" tone={level === l ? 'accent' : 'muted'}>{l ?? 'All'}</T>
            </Pressable>
          ))}
        </View>}
        {!!filters && (
          <Row>
            <T tone="soft" style={{ flex: 1 }}>{filters}</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Clear goal and equipment" onPress={() => { setGoal(null); setBare(false); }} style={styles.level}><T v="strong">Clear</T></Pressable>
          </Row>
        )}
      </View>

      {cards.length ? (
        // A new list starts from its first poster again.
        <FlatList
          key={[kind, level, goal, bare].join()}
          horizontal
          data={[...cards, null]}
          keyExtractor={(r) => r?.id ?? 'ask'}
          renderItem={({ item: r }) =>
            r ? (
              <Tint.Provider value={readyTint(r.id)}>
                <Poster card={r} width={across} stage={stage} onStage={setStage} mine={mine.has(r.id)} />
              </Tint.Provider>
            ) : (
              <Ask width={across} />
            )
          }
          snapToInterval={across + GAP}
          decelerationRate="fast"
          disableIntervalMomentum
          initialNumToRender={2}
          windowSize={5}
          showsHorizontalScrollIndicator={false}
          style={[styles.deck, { marginHorizontal: -edge }]}
          contentContainerStyle={{ gap: GAP, paddingHorizontal: edge }}
        />
      ) : (
        <Card>
          <T v="heading" header>Nothing fits all of that here</T>
          {goal === 'strength' && bare ? (
            <>
              <T>Getting stronger needs something heavy to lift. Without equipment, building muscle is the closest.</T>
              <Button label="Show Muscle instead" onPress={() => setGoal('muscle')} />
            </>
          ) : (
            other && <Button label={`See ${of(other.id).length} in ${other.title}`} onPress={() => setKind(other.id)} />
          )}
          <Button kind="quiet" label="Clear filters" onPress={clear} />
        </Card>
      )}

      <Sheet open={sheet === 'kind'} onClose={close} cross title="What do you want to do?">
        <View>
          {CATEGORIES.map((k, i) => {
            const n = of(k.id).length;
            const on = k.id === kind;
            return (
              <Pressable key={k.title} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${k.title}, ${n}`} onPress={() => { setKind(k.id); close(); }} style={({ pressed }) => [styles.row, { borderColor: t.line, borderTopWidth: i ? 1 : 0, opacity: pressed ? 0.7 : 1 }]}>
                <T v="strong" tone={on ? 'accent' : n ? 'text' : 'muted'} style={{ flex: 1, fontSize: 18, lineHeight: 24 }}>{k.title}</T>
                <T tone="muted" style={{ fontVariant: ['tabular-nums'] }}>{n}</T>
              </Pressable>
            );
          })}
        </View>
      </Sheet>
      <Sheet open={sheet === 'filter'} onClose={close} title="Goal and equipment">
        <Row style={{ minHeight: 48 }}>
          <T v="strong" style={{ flex: 1, fontSize: 16 }}>No equipment</T>
          <Switchy label="No equipment" value={bare} onChange={setBare} />
        </Row>
        <View>
          {GOALS.map((g) => <SheetRow key={g.value} icon={g.icon} title={`${g.label}: ${g.aim.toLowerCase()}`} detail={g.detail} on={goal === g.value} onPress={() => setGoal(goal === g.value ? null : g.value)} />)}
        </View>
        <Button label={cards.length ? `Show ${cards.length}` : 'Done'} onPress={close} />
      </Sheet>
    </Screen>
  );
}

/** The figure on black, over a block of the routine's own colour with the name and the numbers. */
function Poster({ card: r, width, stage, onStage, mine }: { card: ReadyCard; width: number; stage: number; onStage: (height: number) => void; mine: boolean }) {
  const t = useTheme();
  const week = 'workouts' in r ? r : null;
  const bySession = useBySession();
  const minutes = Math.max(...('workouts' in r ? r.workouts : [r]).map((x) => estimateMinutes(x.items, r.restSeconds)));
  const days = 'workouts' in r ? usualDays(r).length : r.timesPerWeek;
  const aim = aimOf({ goal: r.goal, items: 'workouts' in r ? r.workouts.flatMap((w) => w.items) : r.items });
  const facts: [number, string][] = [[minutes, week ? 'minutes or less' : 'minutes'], [days, !bySession ? 'days a week' : week ? 'sessions' : 'times a week'], ...(week ? [[week.workouts.length, 'workouts'] as [number, string]] : [])];
  // Every poster is the same height, so the first one to be measured speaks for all of them.
  const height = Math.min(stage || width * 0.8, width * 0.95);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${r.title}, ${r.level ?? 'All levels'}, ${aim ? `${aim}, ` : ''}${facts.map((f) => f.join(' ')).join(', ')}${mine ? ', in your routines' : ''}`}
      onPress={() => router.push({ pathname: '/ready/[id]', params: { id: r.id } })}
      style={({ pressed }) => [styles.poster, { width, backgroundColor: t.accent, borderColor: t.line, opacity: pressed ? 0.85 : 1 }]}>
      <View onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (h !== stage) onStage(h); }} style={styles.stage}>
        <Figure exerciseId={readyLead(r.id)} width={width - 2} height={height} />
        {mine && (
          <View style={[styles.mine, { backgroundColor: t.raised }]}>
            <Icon name="check" size={14} color={t.text} />
            <T v="label">In your routines</T>
          </View>
        )}
      </View>
      <View style={styles.words}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          {r.level && <LevelBars level={r.level} color={t.onAccent} off={`${t.onAccent}47`} />}
          <T v="strong" tone="onAccent">{r.level ?? 'All levels'}{aim ? `, ${aim}` : ''}</T>
        </View>
        {/* Room for two lines, so the numbers line up from poster to poster. */}
        <View style={{ minHeight: 88 }}><T tone="onAccent" numberOfLines={3} style={[styles.name, r.title.length > 18 && { fontSize: 32, lineHeight: 38 }]}>{r.title.replace('-', '\u2011')}</T></View>
        <View style={{ flexDirection: 'row', gap: 20 }}>
          {facts.map(([n, label]) => (
            <View key={label}>
              <T v="number" tone="onAccent">{n}</T>
              <T v="small" tone="onAccent">{label}</T>
            </View>
          ))}
        </View>
      </View>
    </Pressable>
  );
}

/** The last poster, for when none of them were right. */
function Ask({ width }: { width: number }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/trainer')} style={({ pressed }) => [styles.poster, styles.ask, { width, backgroundColor: t.card, borderColor: t.line, opacity: pressed ? 0.85 : 1 }]}>
      <Icon name="spark" size={44} color={t.ink} />
      <T v="title" style={styles.big}>Can’t find one that fits?</T>
      <T style={{ fontSize: 16, lineHeight: 23 }}>Build a workout from your time, equipment and the muscles you want to train.</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', minWidth: 46 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, lineHeight: 22 },
  kind: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  big: { fontSize: 32, lineHeight: 37, fontWeight: '700', letterSpacing: -0.8 },
  levels: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  level: { minHeight: 44, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  deck: { flexGrow: 1, minHeight: 420, maxHeight: 640 },
  poster: { borderRadius: 34, borderWidth: 1, overflow: 'hidden' },
  stage: { flex: 1, minHeight: 190, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: STAGE, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  mine: { position: 'absolute', left: 16, top: 16, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  words: { padding: 22, paddingTop: 18, gap: 12 },
  name: { fontSize: 38, lineHeight: 44, fontWeight: '800', letterSpacing: -1.3 },
  ask: { justifyContent: 'center', padding: 28, gap: 16 },
});
