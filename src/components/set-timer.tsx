import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useState } from 'react';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { clock } from '@/lib/format';
import { useAndroidKeyboard, useLayout, useMenuSpace, useWorkoutNow } from '@/lib/hooks';
import { spot } from '@/lib/practice';
import { useStore, type TimerStyle } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { DashRing } from './charts';
import { Icon } from './icon';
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
  /** What to lift in that set, such as "30 kg × 10". Only the bar shows it. */
  load?: string;
  /** Seconds to aim for, when the set is a hold or cardio. */
  target?: number;
  startedAt: number;
  restSeconds: number;
  /** The main button. */
  action: string;
  onAction: () => void;
};

/** The timer under a live workout: a bar, or about 40% of the screen during a set or rest when someone opens it up. */
export function SetTimer(props: Props) {
  const big = useBigTimer();
  const typing = useAndroidKeyboard();
  return big && !typing ? <Big {...props} /> : <Small {...props} />;
}

/** What the timer reads right now. */
function useReading({ setLabel, target, startedAt, restSeconds }: Props) {
  const t = useTheme();
  const now = useWorkoutNow(250);
  const { running, restStartedAt, restEndsAt, pausedAt, lastSetMs, timerShows } = useStore();
  const resting = restEndsAt !== null;
  const left = resting ? Math.max(0, Math.ceil((restEndsAt - now) / 1000) * 1000) : restSeconds * 1000;
  const ms = { set: running ? now - running.startedAt : (lastSetMs ?? 0), rest: left, total: now - startedAt };
  const phase = resting ? 'rest' : running ? 'set' : 'total';
  const shows = timerShows === 'auto' || phase === 'total' ? phase : timerShows;
  const lap = { set: target ? target * 1000 : 60_000, rest: resting ? Math.max(1, restEndsAt - (restStartedAt ?? now)) : restSeconds * 1000, total: 3_600_000 }[shows];
  return {
    resting,
    paused: pausedAt !== null,
    phase,
    ms,
    shows,
    time: clock(ms[shows]),
    fraction: shows === 'rest' ? Math.min(1, ms.rest / lap) : shows === 'set' && target ? Math.min(1, ms.set / lap) : (Math.max(0, ms[shows]) % lap) / lap,
    label: pausedAt !== null ? 'Paused' : shows === 'total' ? 'Total time' : shows === 'rest' ? (!resting ? 'Next rest' : left ? 'Rest' : 'Rest over') : resting ? 'Last set' : setLabel,
    color: resting ? t.rest : t.accent,
    onColor: resting ? t.onRest : t.onAccent,
  };
}

function Small(props: Props) {
  const t = useTheme();
  const r = useReading(props);
  const { width, height, fontScale } = useWindowDimensions();
  // The rest buttons get their own row when they would squeeze out the time: small phones, large text or a long main button.
  const stacked = r.resting && (width < 380 || fontScale > 1.15 || props.action.length > 12);
  const { setTimer } = useStore.getState();
  // It sits above the menu, which steps aside while the Android keyboard is open.
  const typing = useAndroidKeyboard();
  const menu = useMenuSpace();
  const above = typing ? 0 : menu;
  const going = r.phase !== 'total';
  const grows = going && height >= SHORT;
  const label = r.shows === 'set' && !r.resting && !r.paused && props.load ? `${r.label} · ${props.load}` : r.label;
  return (
    <SafeAreaView edges={above ? ['left', 'right'] : ['left', 'right', 'bottom']} style={{ paddingBottom: above }}>
      <View style={[styles.small, { backgroundColor: t.card, borderColor: t.line }]}>
        {going && <View pointerEvents="none" style={styles.progress}><Bar fraction={r.fraction} color={r.color} height={3} /></View>}
        <View style={styles.smallRow}>
          <Pressable ref={spot('reading')} accessibilityRole={grows ? 'button' : 'timer'} accessibilityLabel={`${label}, ${r.time}${grows ? '. Show the full timer' : ''}`} disabled={!grows} onPress={() => setTimer({ timerSmall: false })} style={({ pressed }) => [styles.reading, { opacity: pressed ? 0.6 : 1 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <T v="label" tone="body" numberOfLines={1} style={[{ flexShrink: 1 }, r.resting && { color: r.color }]}>{label}</T>
              {grows && <Icon name="up" size={14} color={r.resting ? r.color : t.body} />}
            </View>
            <T v="title" numberOfLines={1} style={{ fontSize: 24, lineHeight: 28 }}>{r.time}</T>
          </Pressable>
          {r.resting && !stacked && <RestSteps size="compact" />}
          <PauseButton paused={r.paused} color={r.color} onColor={r.onColor} size={48} />
          <Button ref={spot('action')} kind={r.paused ? 'quiet' : 'primary'} label={props.action} onPress={props.onAction} color={r.color} onColor={r.onColor} style={{ minHeight: 48, flexShrink: 1 }} />
        </View>
        {stacked && <RestSteps size="row" />}
      </View>
    </SafeAreaView>
  );
}

/** Stops every clock of the workout, and while it's paused, sets them going again. Then it is the bright button. */
function PauseButton({ paused, color, onColor, size }: { paused: boolean; color: string; onColor: string; size: number }) {
  const t = useTheme();
  const { pause, resume } = useStore.getState();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={paused ? 'Resume workout' : 'Pause workout'}
      onPress={() => {
        if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        if (paused) resume();
        else pause();
      }}
      style={({ pressed }) => [styles.pause, { width: size, height: size, backgroundColor: paused ? color : t.raised, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={paused ? 'play' : 'pause'} size={22} color={paused ? onColor : t.text} />
    </Pressable>
  );
}

/** Seconds the rest changes by with each tap. */
const REST_STEP = 10;

/** Takes time off this rest, or adds to it. The voice, the alerts and the next set follow the new end. */
function RestSteps({ size }: { size: 'full' | 'slim' | 'compact' | 'row' }) {
  const shape = { full: { width: 68, minHeight: 54 }, slim: { width: 50, minHeight: 54 }, compact: { minWidth: 46, minHeight: 48 }, row: { flex: 1, minHeight: 44, paddingVertical: 8 } }[size];
  return (
    <View style={{ flexDirection: 'row', gap: size === 'compact' ? 6 : 8 }}>
      {[-REST_STEP, REST_STEP].map((step) => (
        <Button
          key={step}
          ref={step > 0 ? spot('plus10') : undefined}
          kind="quiet"
          label={`${step < 0 ? '−' : '+'}${REST_STEP}${size === 'compact' || size === 'slim' ? '' : 's'}`}
          spoken={`${step < 0 ? 'Take off' : 'Add'} ${REST_STEP} seconds of rest`}
          onPress={() => useStore.getState().adjustRest(step)}
          style={[{ paddingHorizontal: 6 }, shape]}
        />
      ))}
    </View>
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
          {/* Slimmer beside a long main button, so its words stay on one line. */}
          {r.resting && <RestSteps size={props.action.length > 12 ? 'slim' : 'full'} />}
          <PauseButton paused={r.paused} color={r.color} onColor={r.onColor} size={54} />
          <Button kind={r.paused ? 'quiet' : 'primary'} label={props.action} onPress={props.onAction} color={r.color} onColor={r.onColor} style={{ flex: 1, minHeight: 54 }} />
        </View>
      </View>
    </SafeAreaView>
  );
}

function StyleIcon({ value, color }: { value: TimerStyle; color: string }) {
  if (value === 'digits') return <Text allowFontScaling={false} style={{ fontWeight: '600', fontSize: 17, color }}>0:0</Text>;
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

const Caption = ({ children }: { children: string }) => <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 13, lineHeight: 18, color: useTheme().body }}>{children}</Text>;

const DIGIT = 0.66;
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
        <Text key={i} allowFontScaling={false} style={{ width: size * cell(c), textAlign: 'center', fontWeight: '600', fontSize: size, lineHeight: size * 1.06, color: t.text }}>
          {c}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  small: { width: '94%', maxWidth: 620, alignSelf: 'center', justifyContent: 'center', gap: 8, marginVertical: 6, paddingLeft: 18, paddingRight: 7, paddingVertical: 5, minHeight: 60, borderRadius: 20, borderWidth: 1 },
  reading: { flex: 1, minHeight: 48, justifyContent: 'center' },
  pause: { borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  progress: { position: 'absolute', top: -1, left: 20, right: 20 },
  smallRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  big: { borderTopLeftRadius: 32, borderTopRightRadius: 32, borderWidth: 1, borderBottomWidth: 0 },
  inside: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  times: { flex: 1, flexDirection: 'row', borderRadius: 16, padding: 2 },
  time: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  pick: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
