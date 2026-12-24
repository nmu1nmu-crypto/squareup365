import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CARD_FAINT, CARD_INK, ON_CARD_PILL } from '@/lib/card-colors';
import { MINUTES, WEEKDAYS } from '@/lib/options';
import { useTheme } from '@/lib/theme';
import type { Profile } from '@/lib/types';
import { T } from './ui';

/** One answer on a card of its own. Put several in a radiogroup. */
export function Choice({ on, onPress, title, detail, art, top, note }: { on: boolean; onPress: () => void; title: string; detail: string; art?: (on: boolean) => ReactNode; top?: ReactNode; note?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={[styles.card, { backgroundColor: t.card, borderColor: on ? t.accent : t.line }]}>
      {on && <View style={[StyleSheet.absoluteFill, { backgroundColor: t.tint }]} />}
      {top}
      <View style={styles.words}>
        {art && <View style={[styles.art, { backgroundColor: on ? t.accent : t.raised }]}>{art(on)}</View>}
        <View style={{ flex: 1, gap: 2 }}>
          <T v="strong" style={{ fontSize: 16 }}>{title}</T>
          <T v="small" style={{ fontSize: 14, lineHeight: 20 }}>{detail}</T>
          {note && <View style={[styles.note, { backgroundColor: t.tint }]}><T v="label" tone="soft">{note}</T></View>}
        </View>
      </View>
    </Pressable>
  );
}

export type Days = Profile['daysPerWeek'];
export const isPlannable = (days: number[]): boolean => days.length >= 2 && days.length <= 5;

/** Tap the days you can train. Suggested weeks take up to five, because the plans stop there. `onCard` suits a coloured routine card. */
export function DayPicker({ value, onChange, max = 5, onCard }: { value: number[]; onChange: (days: number[]) => void; max?: number; onCard?: boolean }) {
  const t = useTheme();
  return (
    <View accessibilityLabel="Days of the week" style={{ flexDirection: 'row', gap: 6 }}>
      {WEEKDAYS.map((d, i) => {
        const on = value.includes(i);
        const full = !on && value.length >= max;
        return (
          <Pressable
            key={d}
            accessibilityRole="checkbox"
            accessibilityLabel={d}
            accessibilityState={{ checked: on, disabled: full }}
            aria-checked={on}
            disabled={full}
            onPress={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort((a, b) => a - b))}
            style={[styles.day, { backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.line, opacity: full ? 0.4 : 1 }, onCard && { backgroundColor: on ? CARD_INK : CARD_FAINT, borderWidth: 0, borderRadius: 26 }]}>
            <T v="strong" tone={on ? 'onAccent' : 'body'} style={onCard && { color: on ? ON_CARD_PILL : CARD_INK }}>{d[0]}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** How long a session may take. */
export function TimePicker({ value, onChange }: { value: number | undefined; onChange: (minutes: number) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Session length" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {MINUTES.map((m) => {
        const on = m.value === value;
        return (
          <Pressable key={m.value} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(m.value)} style={[styles.time, { backgroundColor: t.card, borderColor: on ? t.accent : t.line }]}>
            {on && <View style={[StyleSheet.absoluteFill, { backgroundColor: t.tint }]} />}
            <T v="strong" style={{ fontSize: 16 }}>{m.label}</T>
            <T v="small">Up to {m.value} minutes</T>
            <View aria-hidden style={{ flexDirection: 'row', gap: 4, marginTop: 8 }}>
              {[15, 30, 45, 60].map((q) => (
                <View key={q} style={{ flex: 1, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: t.raised }}>
                  <View style={{ height: 6, borderRadius: 3, width: `${(Math.min(15, Math.max(0, m.value - q + 15)) / 15) * 100}%`, backgroundColor: on ? t.accent : t.muted }} />
                </View>
              ))}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: 22, overflow: 'hidden' },
  words: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  art: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  note: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginTop: 4 },
  day: { flex: 1, minHeight: 52, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  time: { flexGrow: 1, flexBasis: '46%', borderWidth: 2, borderRadius: 20, overflow: 'hidden', padding: 14, gap: 2 },
});
