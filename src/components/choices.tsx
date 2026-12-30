import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MINUTES, WEEKDAYS } from '@/lib/options';
import { useTheme } from '@/lib/theme';
import type { Profile } from '@/lib/types';
import { Icon } from './icon';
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

/** Tap the days you can train. Suggested weeks take up to five, because the plans stop there. */
export function DayPicker({ value, onChange, max = 5 }: { value: number[]; onChange: (days: number[]) => void; max?: number }) {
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
            style={[styles.day, { backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.line, opacity: full ? 0.4 : 1 }]}>
            <T v="strong" tone={on ? 'onAccent' : 'body'}>{d[0]}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Tap the sessions a routine is in. The plus adds it as a new one at the end. `extra` is how many of those were added. */
export function SessionPicker({ sessions, value, extra, room, onChange }: { sessions: { slot: number; n: number }[]; value: number[]; extra: number; room: number; onChange: (value: number[], extra: number) => void }) {
  const t = useTheme();
  const tile = (key: string, label: string, on: boolean, text: string, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={[styles.day, styles.session, { backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.line }]}>
      <T v="strong" tone={on ? 'onAccent' : 'body'}>{text}</T>
    </Pressable>
  );
  return (
    <View accessibilityLabel="Sessions" style={{ flexDirection: 'row', gap: 6 }}>
      {sessions.map(({ slot, n }) => {
        const on = value.includes(slot);
        return tile(`s${slot}`, `Session ${n}`, on, String(n), () => onChange(on ? value.filter((x) => x !== slot) : [...value, slot].sort((a, b) => a - b), extra));
      })}
      {Array.from({ length: extra }, (_, i) => tile(`new${i}`, `New session ${sessions.length + i + 1}`, true, String(sessions.length + i + 1), () => onChange(value, extra - 1)))}
      {extra < room && (
        <Pressable accessibilityRole="button" accessibilityLabel="Add as a new session" onPress={() => onChange(value, extra + 1)} style={[styles.day, styles.session, { backgroundColor: 'transparent', borderColor: t.line, borderStyle: 'dashed' }]}>
          <Icon name="plus" size={20} color={t.ink} />
        </Pressable>
      )}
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
  session: { maxWidth: 72 },
  day: { flex: 1, minHeight: 52, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  time: { flexGrow: 1, flexBasis: '46%', borderWidth: 2, borderRadius: 20, overflow: 'hidden', padding: 14, gap: 2 },
});
