import { Keyboard, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useEffect, useState } from 'react';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { clock } from '@/lib/format';
import { useLayout, useNow } from '@/lib/hooks';
import { useStore, type TimerStyle } from '@/lib/store';
import { FONT, useTheme } from '@/lib/theme';
import { DashRing } from './charts';
import { Bar, Button, IconButton, T } from './ui';

/** Too short for a big timer: a phone on its side. */
const SHORT = 560;

/** True while the big timer is up on the workout screen. On phones the tab bar makes way for it. */
export function useBigTimer(): boolean {
  const { height } = useLayout();
  return useStore((s) => !!s.active && !s.timerSmall && (s.running !== null || s.restEndsAt !== null)) && height >= SHORT;
}

type Props = {
  /** Shown while a set is timed, such as "Set 2 of 3". */
  setLabel: string;
  startedAt: number;
  restSeconds: number;
  /** The main button. */
  action: string;
  onAction: () => void;
};

/** The timer under a live workout: a bar, or about 40% of the screen once a set starts. */
export function SetTimer(props: Props) {
  const big = useBigTimer();
  const typing = useAndroidKeyboard();
  return big && !typing ? <Big {...props} /> : <Small {...props} />;
}

/** What the timer reads right now. */
function useReading({ setLabel, startedAt, restSeconds }: Props) {
  const t = useTheme();
  const now = useNow(250);
  const { running, restStartedAt, restEndsAt, lastSetMs, timerShows } = useStore();
  const resting = restEndsAt !== null;
  const left = resting ? Math.max(0, Math.ceil((restEndsAt - now) / 1000) * 1000) : restSeconds * 1000;
  const ms = { set: running ? now - running.startedAt : (lastSetMs ?? 0), rest: left, total: now - startedAt };
  const phase = resting ? 'rest' : running ? 'set' : 'total';
  const shows = timerShows === 'auto' || phase === 'total' ? phase : timerShows;
  const lap = { set: 60_000, rest: resting ? Math.max(1, restEndsAt - (restStartedAt ?? now)) : restSeconds * 1000, total: 3_600_000 }[shows];
  return {
    resting,
    phase,
    ms,
    shows,
    time: clock(ms[shows]),
    fraction: shows === 'rest' ? Math.min(1, ms.rest / lap) : (Math.max(0, ms[shows]) % lap) / lap,
    label: shows === 'total' ? 'Total time' : shows === 'rest' ? (!resting ? 'Next rest' : left ? 'Rest' : 'Rest over') : resting ? 'Last set' : setLabel,
    color: resting ? t.rest : t.accent,
    onColor: resting ? t.onRest : t.onAccent,
  };
}

function Small(props: Props) {
  const t = useTheme();
  const r = useReading(props);
  const { height } = useWindowDimensions();
  const { setTimer } = useStore.getState();
  const going = useStore((s) => s.running !== null || s.restEndsAt !== null);
  return (
    <SafeAreaView edges={['left', 'right', 'bottom']}>
      <View style={[styles.small, { backgroundColor: t.card, borderColor: t.line }]}>
        <View style={{ flex: 1 }}>
          <T v="label" tone="body" numberOfLines={1}>{r.label}</T>
          <T v="title" numberOfLines={1} style={{ fontSize: 26, lineHeight: 31 }}>{r.time}</T>
        </View>
        {r.resting && <AddRest compact />}
        <Button label={props.action} onPress={props.onAction} color={r.color} onColor={r.onColor} style={{ minHeight: 48, flexShrink: 1 }} />
        {going && height >= SHORT && <IconButton icon="up" label="Show the full timer" onPress={() => setTimer({ timerSmall: false })} />}
      </View>
    </SafeAreaView>
  );
}

function AddRest({ compact }: { compact?: boolean }) {
  return (
    <Button
      kind="quiet"
      label="+30s"
      onPress={() => {
        const { restEndsAt, setRest } = useStore.getState();
        // After the rest has run out, this gives 30 seconds from now.
        setRest(Math.max(restEndsAt ?? 0, Date.now()) + 30_000);
      }}
      style={compact ? { minHeight: 48, paddingHorizontal: 12 } : { width: 92, minHeight: 54 }}
    />
  );
}

const STYLES: { value: TimerStyle; label: string }[] = [
  { value: 'ring', label: 'Ring' },
  { value: 'digits', label: 'Large numbers' },
  { value: 'squares', label: 'Squares' },
];

function Big(props: Props) {
  const t = useTheme();
  const r = useReading(props);
  const { height } = useWindowDimensions();
  const inset = useSafeAreaInsets().bottom;
  const style = useStore((s) => s.timerStyle);
  const { setTimer } = useStore.getState();
  const [width, setWidth] = useState(0);
  // Everything but the display takes 154 points, so this makes the panel 40% of the screen.
  const face = Math.min(260, Math.max(146, Math.round(height * 0.4 - inset - 154)));

  const times = [
    { key: 'set', label: 'Set' },
    { key: 'rest', label: 'Rest' },
    { key: 'total', label: 'Total' },
  ] as const;

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.big, { backgroundColor: t.card, borderColor: t.raised }]}>
      <View style={styles.inside}>
        <View style={styles.row}>
          <View accessibilityRole="radiogroup" accessibilityLabel="Time to show" style={[styles.times, { backgroundColor: t.raised }]}>
            {times.map((x) => {
              const on = r.shows === x.key;
              return (
                <Pressable key={x.key} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => setTimer({ timerShows: x.key === r.phase ? 'auto' : x.key })} style={[styles.time, on && { backgroundColor: t.text }]}>
                  <T v="label" numberOfLines={1} style={{ fontSize: 13, color: on ? t.card : t.body }}>
                    {x.label} {clock(r.ms[x.key])}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <IconButton icon="down" label="Shrink the timer" onPress={() => setTimer({ timerSmall: true })} />
        </View>
        <View style={[styles.row, { height: face, gap: 14 }]}>
          <View accessible accessibilityRole="timer" accessibilityLabel={`${r.label}, ${r.time}`} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flex: 1, height: face, justifyContent: 'center' }}>
            {width > 0 && <Face style={style} width={width} height={face} time={r.time} label={r.label} fraction={r.fraction} color={r.color} />}
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Timer display" style={{ height: face, maxHeight: 190, justifyContent: 'space-between' }}>
            {STYLES.map((o) => {
              const on = style === o.value;
              return (
                <Pressable key={o.value} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => setTimer({ timerStyle: o.value })} style={[styles.pick, { backgroundColor: on ? t.text : t.raised }]}>
                  <StyleIcon value={o.value} color={on ? t.card : t.body} />
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={styles.row}>
          {r.resting && <AddRest />}
          <Button label={props.action} onPress={props.onAction} color={r.color} onColor={r.onColor} style={{ flex: 1, minHeight: 54 }} />
        </View>
      </View>
    </SafeAreaView>
  );
}

function StyleIcon({ value, color }: { value: TimerStyle; color: string }) {
  if (value === 'digits') return <Text allowFontScaling={false} style={{ fontFamily: FONT.display, fontSize: 17, color }}>0:0</Text>;
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
      {value === 'ring' ? <Circle cx={12} cy={12} r={8.2} fill="none" stroke={color} strokeWidth={3} strokeDasharray="4.4 2" /> : <Path fill={color} d="M3 3h5v5H3zM9.5 3h5v5h-5zM16 3h5v5h-5zM3 9.5h5v5H3zM9.5 9.5h5v5h-5zM3 16h5v5H3z" />}
    </Svg>
  );
}

const COLUMNS = 15;
const ROWS = 4;

function Face({ style, width, height, time, label, fraction, color }: { style: TimerStyle; width: number; height: number; time: string; label: string; fraction: number; color: string }) {
  const t = useTheme();
  if (style === 'ring') {
    const size = Math.min(width, height);
    return (
      <View style={{ alignItems: 'center' }}>
        <DashRing size={size} fraction={fraction} color={color} track={t.raised}>
          <Digits time={time} size={fitDigits(time, size * 0.66, size * 0.28)} />
          <Caption>{label}</Caption>
        </DashRing>
      </View>
    );
  }
  if (style === 'digits') {
    return (
      <View style={{ gap: 6 }}>
        <Caption>{label}</Caption>
        <Digits time={time} size={fitDigits(time, width, height - 44)} />
        <Bar fraction={fraction} color={color} />
      </View>
    );
  }
  const gap = 4;
  const area = height - 58;
  const w = (width - gap * (COLUMNS - 1)) / COLUMNS;
  const h = (area - gap * (ROWS - 1)) / ROWS;
  const lit = Math.round(fraction * COLUMNS * ROWS);
  const cells = (from: number, to: number) => {
    const c = Math.min(4, w / 3, h / 3);
    return Array.from({ length: to - from }, (_, k) => {
      const x = ((from + k) % COLUMNS) * (w + gap);
      const y = Math.floor((from + k) / COLUMNS) * (h + gap);
      return `M${x + c} ${y}h${w - 2 * c}a${c} ${c} 0 0 1 ${c} ${c}v${h - 2 * c}a${c} ${c} 0 0 1 ${-c} ${c}h${2 * c - w}a${c} ${c} 0 0 1 ${-c} ${-c}v${2 * c - h}a${c} ${c} 0 0 1 ${c} ${-c}z`;
    }).join('');
  };
  return (
    <View style={{ height, justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <Digits time={time} size={fitDigits(time, width * 0.65, 46)} />
        <Caption>{label}</Caption>
      </View>
      <Svg width={width} height={area} aria-hidden>
        <Path d={cells(lit, COLUMNS * ROWS)} fill={t.raised} />
        <Path d={cells(0, lit)} fill={color} />
      </Svg>
    </View>
  );
}

const Caption = ({ children }: { children: string }) => <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.body, fontSize: 13, lineHeight: 18, color: useTheme().body }}>{children}</Text>;

const DIGIT = 0.62;
const COLON = 0.32;
const cell = (c: string) => (c === ':' ? COLON : DIGIT);
/** The biggest type that fits the width, no taller than `height`. */
const fitDigits = (time: string, width: number, height: number) => Math.floor(Math.min(height, width / [...time].reduce((n, c) => n + cell(c), 0)));

/** Each digit has its own fixed space, so the time doesn't shuffle about as it counts. */
function Digits({ time, size }: { time: string; size: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row' }}>
      {[...time].map((c, i) => (
        <Text key={i} allowFontScaling={false} style={{ width: size * cell(c), textAlign: 'center', fontFamily: FONT.display, fontSize: size, lineHeight: size * 1.06, color: t.text }}>
          {c}
        </Text>
      ))}
    </View>
  );
}

/** On Android the keyboard pushes the page up, which leaves no room for the big timer. */
function useAndroidKeyboard(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subs = [Keyboard.addListener('keyboardDidShow', () => setOpen(true)), Keyboard.addListener('keyboardDidHide', () => setOpen(false))];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return open;
}

const styles = StyleSheet.create({
  small: { width: '94%', maxWidth: 620, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 10, paddingLeft: 18, paddingRight: 11, minHeight: 72, borderRadius: 24, borderWidth: 1 },
  big: { borderTopLeftRadius: 32, borderTopRightRadius: 32, borderWidth: 1, borderBottomWidth: 0 },
  inside: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  times: { flex: 1, flexDirection: 'row', borderRadius: 16, padding: 2 },
  time: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  pick: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
