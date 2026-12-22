import { Image } from 'expo-image';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import { DashRing } from '@/components/charts';
import { T } from '@/components/ui';
import { BODY_LAYERS } from '@/data/body.generated';
import type { BodyPart } from '@/data/exercises';
import { clock as asClock } from '@/lib/format';
import { useTheme } from '@/lib/theme';

/** Scenes are drawn in a square this wide, then scaled to the room there is. */
export const SCENE = 390;
export const SCENE_MS = 8000;
export const INTRO_MS = 3000;
const native = Platform.OS !== 'web';

/** Seconds since the scene appeared. With `still` it sits at the end, so everything is in its final place. */
function useClock(ms: number, still: boolean): Animated.Value {
  const [value] = useState(() => new Animated.Value(still ? ms / 1000 : 0));
  useEffect(() => {
    value.setValue(still ? ms / 1000 : 0);
    if (still) return;
    const run = Animated.timing(value, { toValue: ms / 1000, duration: ms, easing: Easing.linear, useNativeDriver: native });
    run.start();
    return () => run.stop();
  }, [value, ms, still]);
  return value;
}

const track = (v: Animated.Value, times: number[], values: number[] | string[], easing?: (n: number) => number) => v.interpolate({ inputRange: times, outputRange: values as number[], extrapolate: 'clamp', easing });
const settle = Easing.out(Easing.cubic);

/** Slides its children in once. */
export function Enter({ children, from = 'below', delay = 0, still }: PropsWithChildren<{ from?: 'below' | 'right'; delay?: number; still: boolean }>) {
  const v = useClock(600 + delay, still);
  const times = [delay / 1000, delay / 1000 + 0.55];
  const move = track(v, times, from === 'below' ? [18, 0] : [60, 0], settle);
  return <Animated.View style={{ opacity: track(v, times, [0, 1]), transform: [from === 'below' ? { translateY: move } : { translateX: move }] }}>{children}</Animated.View>;
}

/** The logo comes together, then lifts its barbell once. */
export function LiftingLogo({ size, still }: { size: number; still: boolean }) {
  const t = useTheme();
  const v = useClock(2600, still);
  const u = size / 100;
  const layer = (child: React.ReactNode) => <Svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible' }}>{child}</Svg>;
  return (
    <View style={{ width: size, height: size }} aria-hidden>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size * 0.23, borderWidth: 2, borderColor: t.accent, opacity: track(v, [1.3, 1.5, 2.5], [0, 0.8, 0]), transform: [{ scale: track(v, [1.3, 2.5], [0.3, 1.25], settle) }] }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: track(v, [0, 0.3], [0, 1]), transform: [{ translateY: track(v, [0, 0.6], [26 * u, 0], settle) }] }]}>
        {layer(<Path d="M36 34v31a14 14 0 0 0 28 0V34" fill="none" stroke={t.text} strokeWidth={9.5} strokeLinecap="round" />)}
      </Animated.View>
      {/* Turns about the middle of the head, which sits just below the middle of the logo. */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: track(v, [0.5, 0.6], [0, 1]), transform: [{ translateY: u }, { scale: track(v, [0.5, 0.8, 0.95], [0, 1.18, 1]) }, { rotate: track(v, [0.5, 0.9], ['-90deg', '0deg']) }] }]}>
        {layer(<Rect x={43} y={43} width={14} height={14} rx={3.4} fill={t.accent} />)}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: track(v, [0.85, 1.05], [0, 1]), transform: [{ translateY: track(v, [0.85, 1.25, 1.5, 1.95, 2.15, 2.45], [-40 * u, 5 * u, 4 * u, -8 * u, -8 * u, 0]) }] }]}>
        {layer(
          <>
            <Rect x={12} y={30.5} width={76} height={7} rx={3.5} fill={t.accent} />
            <Rect x={19} y={20.5} width={9} height={27} rx={3.8} fill={t.accent} />
            <Rect x={72} y={20.5} width={9} height={27} rx={3.8} fill={t.accent} />
          </>,
        )}
      </Animated.View>
    </View>
  );
}

const FIGURES = { male: require('../../assets/welcome/male.webp'), female: require('../../assets/welcome/female.webp') };
/** When each muscle lights up and goes out, and where its label points, in the scene square. */
type Call = { part: BodyPart; label: string; times: [number, number, number, number]; side: 'left' | 'right'; x: number; y: number; line: number };
const OUT = SCENE_MS / 1000 + 1;
const CALLS: Record<'male' | 'female', Call[]> = {
  male: [
    { part: 'shoulders', label: 'Shoulders', times: [0.4, 0.8, 3.3, 3.7], side: 'left', x: 143, y: 94, line: 16 },
    { part: 'chest', label: 'Chest', times: [1.2, 1.6, 3.3, 3.7], side: 'right', x: 214, y: 102, line: 62 },
    { part: 'biceps', label: 'Biceps', times: [2, 2.4, 3.3, 3.7], side: 'left', x: 140, y: 126, line: 20 },
  ],
  female: [
    { part: 'shoulders', label: 'Shoulders', times: [4.5, 4.9, OUT, OUT + 1], side: 'right', x: 238, y: 96, line: 22 },
    { part: 'core', label: 'Core', times: [5.2, 5.6, OUT, OUT + 1], side: 'left', x: 188, y: 144, line: 70 },
    { part: 'quads', label: 'Quads', times: [5.9, 6.3, OUT, OUT + 1], side: 'right', x: 218, y: 224, line: 56 },
  ],
};

function Figure({ v, body }: { v: Animated.Value; body: 'male' | 'female' }) {
  const layers = BODY_LAYERS[body][useTheme().name];
  // One turns away edge-on as the other turns in, so it reads as a single turn.
  const turn = body === 'male' ? track(v, [0, 1.8, 3.6, 4], ['-14deg', '12deg', '-6deg', '90deg']) : track(v, [4, 4.5, 6.2, 8], ['-90deg', '0deg', '12deg', '-8deg']);
  const shown = body === 'male' ? [1, 0] : [0, 1];
  return (
    <Animated.View style={[styles.figure, { opacity: track(v, [3.99, 4.01], shown), transform: [{ perspective: 900 }, { rotateY: turn }] }]}>
      <Image source={FIGURES[body]} contentFit="fill" style={StyleSheet.absoluteFill} accessible={false} />
      {CALLS[body].map((c) => (
        <Animated.View key={c.part} style={[StyleSheet.absoluteFill, { overflow: 'hidden', opacity: track(v, c.times, [0, 1, 1, 0]) }]}>
          {/* Front and back share one picture, and the front is its left half. */}
          <Image source={layers[c.part]} contentFit="fill" style={{ width: '200%', height: '100%' }} accessible={false} />
        </Animated.View>
      ))}
    </Animated.View>
  );
}

/** Two figures take turns while the muscles being worked light up. */
export function MusclesScene({ still }: { still: boolean }) {
  const t = useTheme();
  const v = useClock(SCENE_MS, still);
  return (
    <View style={styles.scene} accessible accessibilityRole="image" accessibilityLabel="Figures with the muscles they are training lit up">
      <Svg width={SCENE} height={SCENE} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="floor" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={t.accent} stopOpacity={0.42} />
            <Stop offset="1" stopColor={t.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={195} cy={362} rx={120} ry={26} fill="url(#floor)" />
      </Svg>
      <Figure v={v} body="male" />
      <Figure v={v} body="female" />
      {[...CALLS.male, ...CALLS.female].map((c, i) => {
        const dot = <View style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: t.accent }} />;
        const line = <View style={{ width: c.line, height: 1, backgroundColor: t.accent }} />;
        const label = <T v="strong" style={{ fontSize: 14, lineHeight: 18 }}>{c.label}</T>;
        const left = c.side === 'left';
        return (
          <Animated.View key={i} style={[styles.call, { top: c.y - 9, opacity: track(v, c.times, [0, 1, 1, 0]) }, left ? { right: SCENE - 3 - c.x } : { left: c.x - 3 }]}>
            {left ? <>{label}{line}{dot}</> : <>{dot}{line}{label}</>}
          </Animated.View>
        );
      })}
    </View>
  );
}

const REST = 90;
const TICKS = 40;

/** A rest runs down, speeded up, until it says go. */
export function TimerScene({ still }: { still: boolean }) {
  const t = useTheme();
  const v = useClock(SCENE_MS, still);
  const [left, setLeft] = useState(REST);
  useEffect(() => {
    if (still) return;
    const from = Date.now();
    const id = setInterval(() => setLeft(Math.max(0, Math.round(REST * (1 - Math.max(0, (Date.now() - from) / 1000 - 0.6) / 5.2)))), 100);
    return () => clearInterval(id);
  }, [still]);
  const go = left === 0;
  const color = go ? t.accent : t.rest;
  const times = [0, 2, 4, 6, 8];
  const tilt = [{ perspective: 800 }, { rotateX: track(v, times, ['14deg', '9deg', '14deg', '9deg', '14deg']) }, { rotateY: track(v, times, ['-22deg', '0deg', '22deg', '0deg', '-22deg'], Easing.inOut(Easing.sin)) }];
  return (
    <View style={[styles.scene, styles.middle]} accessible accessibilityRole="image" accessibilityLabel="A rest timer counting down">
      <Svg width={SCENE} height={SCENE} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="face" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={go ? 0.4 : 0.22} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={195} cy={195} rx={165} ry={165} fill="url(#face)" />
      </Svg>
      <Animated.View style={{ transform: tilt }}>
        <DashRing size={276} fraction={go ? 1 : left / REST} dashes={TICKS} stroke={14} color={color} track={t.raised} />
      </Animated.View>
      {/* The numbers move a little further than the ring, so they seem to float in front of it. */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.middle, { transform: [{ translateX: track(v, times, [-16, 0, 16, 0, -16], Easing.inOut(Easing.sin)) }, ...tilt] }]}>
        <T v="hero" style={{ fontSize: 76, lineHeight: 82, letterSpacing: -2, fontVariant: ['tabular-nums'] }}>{go ? 'Go' : asClock(left * 1000)}</T>
        <T v="strong" style={{ fontSize: 17, color: go ? t.ink : t.rest }}>{go ? 'Next set' : 'Rest'}</T>
      </Animated.View>
    </View>
  );
}

type Point = [number, number];
const COLS = 7, ROWS = 6, STEP = 41, TILE = 35;
const TURN = (-16 * Math.PI) / 180, LEAN = (54 * Math.PI) / 180, EYE = 1000;

/** Where a point on the tilted floor, or above it, lands in the scene. */
function project(x: number, y: number, z: number): Point {
  const cx = x - (COLS * STEP) / 2, cy = y - (ROWS * STEP) / 2;
  const x1 = cx * Math.cos(TURN) - cy * Math.sin(TURN), y1 = cx * Math.sin(TURN) + cy * Math.cos(TURN);
  const scale = EYE / (EYE - (y1 * Math.sin(LEAN) + z * Math.cos(LEAN)));
  return [SCENE / 2 + x1 * scale, 225 + (y1 * Math.cos(LEAN) - z * Math.sin(LEAN)) * scale];
}
const corners = (col: number, row: number, z: number): Point[] => {
  // Drawn smaller by the rounded outline added around each shape.
  const a = 4, b = TILE - 4;
  return [[a, a], [b, a], [b, b], [a, b]].map(([x, y]) => project(col * STEP + x, row * STEP + y, z));
};
/** The outline around a set of points. */
function hull(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const c of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(c);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}
const text = (points: Point[]) => points.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');

const BEST = 13;
const FLOOR = Array.from({ length: COLS * ROWS }, (_, i) => text(corners(i % COLS, Math.floor(i / COLS), 0)));
/** Sessions as blocks that get taller to the right. Listed in the order they land. */
const BLOCKS = [0, 9, 15, 3, 24, 18, 32, 26, 12, 34, 27, 19, 5, 20, 41, 33, BEST]
  .sort((a, b) => (a === BEST ? 1 : b === BEST ? -1 : (a % COLS) - (b % COLS)))
  .map((tile, order) => {
    const col = tile % COLS, row = Math.floor(tile / COLS), best = tile === BEST;
    const top = corners(col, row, best ? 104 : 14 + col * 9);
    const all = hull([...corners(col, row, 0), ...top]);
    const left = Math.min(...all.map((p) => p[0])) - 5, up = Math.min(...all.map((p) => p[1])) - 5;
    const move = (p: Point): Point => [p[0] - left, p[1] - up];
    return {
      tile, best, left, up, at: best ? 4.6 : 0.5 + order * 0.22, depth: project(col * STEP, row * STEP, 0)[1],
      width: Math.max(...all.map((p) => p[0])) - left + 5, height: Math.max(...all.map((p) => p[1])) - up + 5,
      side: text(all.map(move)), top: text(top.map(move)),
    };
  })
  // Nearer blocks are drawn later, over the ones behind.
  .sort((a, b) => a.depth - b.depth);

const dim = (hex: string) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.46).toString(16).padStart(2, '0')).join('')}`;

/** Blocks land on a floor of squares, a little taller each time. The last is a personal best. */
export function GrowScene({ still }: { still: boolean }) {
  const t = useTheme();
  const v = useClock(SCENE_MS, still);
  const gold = t.name === 'gold' ? t.rest : '#FFC857';
  return (
    <View style={styles.scene} accessible accessibilityRole="image" accessibilityLabel="Blocks rising a little higher with each session">
      <Svg width={SCENE} height={SCENE} style={StyleSheet.absoluteFill}>
        {FLOOR.map((points, i) => <Polygon key={i} points={points} fill="#101318" stroke="#1C2027" strokeWidth={6} strokeLinejoin="round" />)}
      </Svg>
      {BLOCKS.map((b) => {
        const color = b.best ? gold : t.accent;
        return (
          <Animated.View key={b.tile} style={{ position: 'absolute', left: b.left, top: b.up, opacity: track(v, [b.at, b.at + 0.25], [0, 1]), transform: [{ translateY: track(v, [b.at, b.at + 0.35, b.at + 0.55], [-46, 3, 0]) }] }}>
            <Svg width={b.width} height={b.height}>
              <Polygon points={b.side} fill={dim(color)} stroke={dim(color)} strokeWidth={6} strokeLinejoin="round" />
              <Polygon points={b.top} fill={color} stroke={color} strokeWidth={6} strokeLinejoin="round" />
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** A dot going back and forth along a line, for the Apple Health step. */
export function Flow({ color, back, still }: { color: string; back?: boolean; still: boolean }) {
  const t = useTheme();
  const [v] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    v.setValue(still ? 0.5 : 0);
    if (still) return;
    const run = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1800, delay: back ? 500 : 0, easing: Easing.inOut(Easing.quad), useNativeDriver: native }));
    run.start();
    return () => run.stop();
  }, [v, still, back]);
  return (
    <View style={{ width: 70, height: 12, justifyContent: 'center' }}>
      <View style={{ height: 1, backgroundColor: t.muted, opacity: 0.4 }} />
      <Animated.View style={{ position: 'absolute', width: 11, height: 11, borderRadius: 3, backgroundColor: color, opacity: track(v, [0, 0.15, 0.85, 1], [0, 1, 1, 0]), transform: [{ translateX: track(v, [0, 1], back ? [59, 0] : [0, 59]) }] }} />
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: SCENE, height: SCENE },
  middle: { alignItems: 'center', justifyContent: 'center' },
  figure: { position: 'absolute', left: 106, top: 4, width: 178, height: 380 },
  call: { position: 'absolute', height: 18, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
