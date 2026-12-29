import { router } from 'expo-router';
import { View } from 'react-native';
import { getExercise } from '@/data/exercises';
import type { ReadyWeek } from '@/data/ready-weeks';
import { LEVEL_FOR, type ReadyRoutine } from '@/data/routines';
import { dose } from '@/lib/format';
import { aimOf } from '@/lib/routine';
import { useTheme } from '@/lib/theme';
import type { PlanItem } from '@/lib/types';
import { Figure } from './figure';
import { Facts, LevelBars } from './routine-hero';
import { Joined } from './superset';
import { LinkRow, T } from './ui';

/** What something on Explore is, under its figure. */
export function ReadyWords({ card, facts, kit }: { card: ReadyRoutine | ReadyWeek; facts: [string | number, string][]; kit: string[] }) {
  const t = useTheme();
  const care = 'care' in card ? card.care : undefined;
  const aim = aimOf({ goal: card.goal, items: 'workouts' in card ? card.workouts.flatMap((w) => w.items) : card.items });
  return (
    <>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          {card.level && <LevelBars level={card.level} color={t.ink} off={t.raised} />}
          <T v="strong" tone="accent" style={{ flex: 1 }}>{card.level ?? 'All levels'}{aim ? `, ${aim}` : ''}</T>
        </View>
        <T v="title" header style={{ fontSize: 34, lineHeight: 38, fontWeight: '700', letterSpacing: -0.8 }}>{card.title}</T>
        <T style={{ fontSize: 16, lineHeight: 23 }}>{card.note}</T>
      </View>
      <Facts facts={facts} />
      <View style={{ gap: 4 }}>
        <T><T v="strong">You need: </T>{care?.need ?? (kit.length ? kit.join(', ') : 'nothing but some floor')}</T>
        <T><T v="strong">Best for: </T>{care?.best ?? (card.level ? LEVEL_FOR[card.level].toLowerCase() : 'everyone')}</T>
      </View>
    </>
  );
}

/** The exercises of something on Explore. Each opens its own page. */
export function ReadyItems({ items }: { items: PlanItem[] }) {
  return items.map((i, n) => {
    const ex = getExercise(i.exerciseId)!;
    return (
      <Joined key={i.exerciseId} list={items} index={n}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ borderRadius: 14, overflow: 'hidden' }}><Figure exerciseId={ex.id} width={72} height={64} /></View>
        <View style={{ flex: 1 }}>
          <LinkRow title={ex.name} detail={`${dose(ex, i.sets, i.reps)}${ex.perSide ? ' a side' : ''}`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: i.exerciseId } })} />
        </View>
      </View>
      </Joined>
    );
  });
}
