import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getExercise } from '@/data/exercises';
import { shortDate } from '@/lib/format';
import { useMenuSpace } from '@/lib/hooks';
import { WEEKDAYS } from '@/lib/options';
import { itemsOf, nameOf } from '@/lib/routine';
import { useTheme } from '@/lib/theme';
import type { SessionDay, WeekDay } from '@/lib/week';
import { Icon } from './icon';
import { Card, T } from './ui';

const REST_ROW = 58;
/** Where rows stop growing on tall screens, such as an iPad. */
const [TALLEST, TALLEST_EMPTY] = [150, 90];
const NAME_LINE = 18;
/** The page's own padding, title and gap above the list, and the day's name and padding inside a row. */
const AROUND = 100;
const IN_ROW = 36;

/** How many lines of exercise names each training day has room for, so the whole list stays on one screen. `other` is what the rest days take. */
export function linesFor(room: number, training: number, fontScale = 1, other = (7 - training) * REST_ROW): number {
  const row = (room - AROUND - other) / Math.max(1, training);
  return Math.min(4, Math.max(1, Math.floor((row - IN_ROW * fontScale) / (NAME_LINE * fontScale))));
}

const namesOf = (d: Pick<WeekDay, 'workout' | 'items'>) => (d.workout ? itemsOf(d.workout) : d.items).flatMap((x) => getExercise(x.exerciseId)?.name ?? []).join(', ');

/** Monday to Sunday with the exercises for each day. The rows share the height of the page, so it needs `fill` on the Screen. */
export function WeekList({ week, onOpen, onStart }: { week: WeekDay[]; onOpen: (d: WeekDay) => void; onStart: (d: WeekDay) => void }) {
  const { height, fontScale } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const count = week.filter((d) => d.workout || d.routine).length;
  const lines = linesFor(height - top - useMenuSpace(), count, fontScale);
  const most = count ? count * TALLEST + (7 - count) * REST_ROW : 7 * TALLEST_EMPTY;
  return (
    <Card style={[styles.list, { maxHeight: most * Math.max(1, fontScale) + 2 }]}>
      {week.map((d, i) => {
        const training = !!(d.workout || d.routine);
        const title = d.workout ? d.workout.title.trim() || 'Workout' : d.routine ? nameOf(d.routine) : d.past ? 'No workout' : 'Rest day';
        const missed = d.past && !!d.routine && !d.workout;
        return (
          <ListRow
            key={d.at} first={!i} grow={training || !count} training={training} title={title} names={namesOf(d)} lines={lines} missed={missed} done={!!d.workout} on={d.today}
            label={`${shortDate(d.at)}${d.today ? ', today' : ''}`} over={WEEKDAYS[d.weekday].slice(0, 3)} number={new Date(d.at).getDate()}
            onOpen={() => onOpen(d)} onStart={d.today && d.routine && !d.workout && d.items.length ? () => onStart(d) : undefined}
          />
        );
      })}
    </Card>
  );
}

/** Every session in order, in the same rows as the week. `below` is the height of what comes under the list. */
export function SessionList({ sessions, next, below, onOpen, onStart }: { sessions: SessionDay[]; next: SessionDay | null; below: number; onOpen: (d: SessionDay) => void; onStart: (d: SessionDay) => void }) {
  const { height, fontScale } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const lines = linesFor(height - top - useMenuSpace(), sessions.length, fontScale, below);
  return (
    <Card style={[styles.list, { maxHeight: sessions.length * TALLEST * Math.max(1, fontScale) + 2 }]}>
      {sessions.map((d, i) => (
        <ListRow
          key={d.at} first={!i} grow training title={nameOf(d.routine)} names={namesOf(d)} lines={lines} done={!!d.workout} on={d === next}
          label={`Session ${d.n}${d === next ? ', next' : ''}`} number={d.n}
          onOpen={() => onOpen(d)} onStart={d === next && d.items.length ? () => onStart(d) : undefined}
        />
      ))}
    </Card>
  );
}

type RowProps = { first: boolean; grow: boolean; training: boolean; title: string; names: string; lines: number; missed?: boolean; done: boolean; on: boolean; label: string; over?: string; number: number; onOpen: () => void; onStart?: () => void };

function ListRow({ first, grow, training, title, names, lines, missed, done, on, label, over, number, onOpen, onStart }: RowProps) {
  const t = useTheme();
  const state = `${label}, ${title}${done ? ', done' : missed ? ', not done' : ''}`;
  const tone = done ? 'onAccent' : on ? 'text' : 'muted';
  return (
    <View style={[styles.row, grow && { flexGrow: 1 }, { borderColor: t.line, borderTopWidth: first ? 0 : 1 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={names ? `${state}. ${names}` : state} onPress={onOpen} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
        <View style={[styles.date, { backgroundColor: done ? t.accent : 'rgba(255,255,255,0.05)', borderColor: on ? (done ? t.text : t.ink) : 'transparent' }]}>
          {over && <T v="label" tone={tone} style={{ lineHeight: 14, fontWeight: '500' }}>{over}</T>}
          <T v="number" tone={tone} style={{ fontSize: over ? 17 : 20, lineHeight: over ? 20 : 24 }}>{number}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="strong" tone={training ? 'text' : 'muted'} numberOfLines={1}>{title}</T>
          {training && <T v="small" numberOfLines={lines} style={{ lineHeight: NAME_LINE }}>{missed && <T v="small" tone="muted">Not done. </T>}{names || 'No exercises yet'}</T>}
        </View>
      </Pressable>
      {onStart ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Start ${title}`} onPress={onStart} style={({ pressed }) => [styles.start, { backgroundColor: t.accent, opacity: pressed ? 0.8 : 1 }]}>
          <Icon name="play" size={20} color={t.onAccent} />
        </Pressable>
      ) : (
        <View pointerEvents="none" style={styles.end}>{training && <Icon name={done ? 'check' : 'chevron'} size={done ? 20 : 18} color={done ? t.ink : t.muted} />}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, gap: 0, paddingVertical: 0, paddingLeft: 12, paddingRight: 6 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: REST_ROW },
  open: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  date: { width: 48, minHeight: 48, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  start: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  end: { width: 44, alignItems: 'center' },
});
