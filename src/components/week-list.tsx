import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getExercise } from '@/data/exercises';
import { shortDate } from '@/lib/format';
import { useMenuSpace } from '@/lib/hooks';
import { WEEKDAYS } from '@/lib/options';
import { itemsOf, nameOf } from '@/lib/routine';
import { useTheme } from '@/lib/theme';
import type { WeekDay } from '@/lib/week';
import { Icon } from './icon';
import { Card, T } from './ui';

const REST_ROW = 58;
/** Where rows stop growing on tall screens, such as an iPad. */
const [TALLEST, TALLEST_EMPTY] = [150, 90];
const NAME_LINE = 18;
/** The page's own padding, title and gap above the list, and the day's name and padding inside a row. */
const AROUND = 100;
const IN_ROW = 36;

/** How many lines of exercise names each training day has room for, so all seven days stay on one screen. */
export function linesFor(room: number, training: number, fontScale = 1): number {
  const row = (room - AROUND - (7 - training) * REST_ROW) / Math.max(1, training);
  return Math.min(4, Math.max(1, Math.floor((row - IN_ROW * fontScale) / (NAME_LINE * fontScale))));
}

/** Monday to Sunday with the exercises for each day. The rows share the height of the page, so it needs `fill` on the Screen. */
export function WeekList({ week, onOpen, onStart }: { week: WeekDay[]; onOpen: (d: WeekDay) => void; onStart: (d: WeekDay) => void }) {
  const t = useTheme();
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
        const names = (d.workout ? itemsOf(d.workout) : d.items).flatMap((x) => getExercise(x.exerciseId)?.name ?? []).join(', ');
        const missed = d.past && !!d.routine && !d.workout;
        const done = !!d.workout;
        const state = `${shortDate(d.at)}${d.today ? ', today' : ''}, ${title}${done ? ', done' : missed ? ', not done' : ''}`;
        return (
          <View key={d.at} style={[styles.row, (training || !count) && { flexGrow: 1 }, { borderColor: t.line, borderTopWidth: i ? 1 : 0 }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={names ? `${state}. ${names}` : state} onPress={() => onOpen(d)} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}>
              <View style={[styles.date, { backgroundColor: done ? t.accent : 'rgba(255,255,255,0.05)', borderColor: d.today ? (done ? t.text : t.ink) : 'transparent' }]}>
                <T v="label" tone={done ? 'onAccent' : d.today ? 'text' : 'muted'} style={{ lineHeight: 14, fontWeight: '500' }}>{WEEKDAYS[d.weekday].slice(0, 3)}</T>
                <T v="number" tone={done ? 'onAccent' : d.today ? 'text' : 'muted'} style={{ fontSize: 17, lineHeight: 20 }}>{new Date(d.at).getDate()}</T>
              </View>
              <View style={{ flex: 1 }}>
                <T v="strong" tone={training ? 'text' : 'muted'} numberOfLines={1}>{title}</T>
                {training && <T v="small" numberOfLines={lines} style={{ lineHeight: NAME_LINE }}>{missed && <T v="small" tone="muted">Not done. </T>}{names || 'No exercises yet'}</T>}
              </View>
            </Pressable>
            {d.today && d.routine && !done && d.items.length > 0 ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Start ${title}`} onPress={() => onStart(d)} style={({ pressed }) => [styles.start, { backgroundColor: t.accent, opacity: pressed ? 0.8 : 1 }]}>
                <Icon name="play" size={20} color={t.onAccent} />
              </Pressable>
            ) : (
              <View pointerEvents="none" style={styles.end}>{training && <Icon name={done ? 'check' : 'chevron'} size={done ? 20 : 18} color={done ? t.ink : t.muted} />}</View>
            )}
          </View>
        );
      })}
    </Card>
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
