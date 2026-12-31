import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useMenuSpace, useReducedMotion } from '@/lib/hooks';
import { type Host, pageScroll } from '@/lib/page-scroll';
import { nextStep, spotAt, stopTour, talk, useTour } from '@/lib/practice';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { coverAround, grow, joinTouching, placeBubble, type Box } from '@/lib/tour-layout';
import { placeOf, TOUR_STEPS, type SpotId } from '@/lib/tour-steps';
import { Bar, T } from './ui';

/** How often it looks where things are, so it keeps up with a page that moves, grows or is folded. */
export const LOOK_MS = 100;
/** If the thing to tap can't be found for this long, the bubble gets a button, so nobody is stuck. */
const LOST_MS = 2000;
/** Space around what is lit. */
export const EDGE = 4;
export const INK = '#14161B';
const PAPER = '#F4F5F7';
/** Round things keep their shape. */
const RADIUS: Partial<Record<SpotId, number>> = { new: 28, routines: 24, history: 24 };

type Seen = { w: number; h: number; at: Partial<Record<SpotId, Box>> };

export const measure = (view: Host) => new Promise<Box>((done) => view.measureInWindow((x, y, w, h) => done({ x, y, w, h })));

/**
 * One step: the page goes dark but for what matters, and a bubble says what to do. Taps only get through to what is lit
 * for them. In a step about a menu it's drawn inside that menu, which would cover it otherwise, and `onDone` closes the menu.
 */
export function TourLayer({ onDone }: { onDone?: () => void }) {
  const t = useTheme();
  const at = useTour((s) => s.at) as number;
  // The step this was made for: the next one gets its own.
  const [step] = useState(() => TOUR_STEPS[at]);
  // The words follow a weight or reps that are changed while it's open.
  useStore((s) => s.active);
  const about = talk();
  const title = step.title(about);
  const text = step.text(about);
  const [place] = useState(() => placeOf(at));
  const insets = useSafeAreaInsets();
  const menu = useMenuSpace();
  const root = useRef<Host>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  const [lost, setLost] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const ids = [...(step.tap ? [step.tap] : []), ...(step.lit ?? [])];
    let stopped = false;
    let looking = false;
    let moved = 0;
    let missing = 0;
    let last = '';
    if (!step.sheet) pageScroll.by?.('top');
    const look = async () => {
      if (looking || !root.current) return;
      looking = true;
      const views = ids.flatMap((id) => (spotAt(id) ? [[id, spotAt(id)!] as const] : []));
      const [me, ...boxes] = await Promise.all([root.current, ...views.map(([, v]) => v)].map(measure));
      looking = false;
      if (stopped || !me.w) return;
      const found: Seen['at'] = {};
      views.forEach(([id], i) => {
        const { x, y, w, h } = boxes[i];
        if (w && h) found[id] = { x: Math.round(x - me.x), y: Math.round(y - me.y), w: Math.round(w), h: Math.round(h) };
      });
      // On a short window the steps run on behind the timer.
      const timer = found.steps && spotAt('reading') && (await measure(spotAt('reading')!)).y - me.y - 16;
      if (stopped) return;
      if (timer) found.steps = { ...found.steps!, h: Math.max(0, Math.min(found.steps!.h, timer - found.steps!.y)) };
      missing = step.tap && !found[step.tap] ? missing + 1 : 0;
      if (missing * LOOK_MS >= LOST_MS) setLost(true);
      const start = found.start;
      const under = start ? start.y + start.h + 16 - (me.h - menu) : 0;
      // On a short window the button is further down the page.
      if (under > 0 && moved < 3) {
        moved++;
        pageScroll.by?.(under);
        return;
      }
      const next: Seen = { w: me.w, h: me.h, at: found };
      if (JSON.stringify(next) === last) return;
      last = JSON.stringify(next);
      setSeen(next);
    };
    void look();
    const timer = setInterval(() => void look(), LOOK_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [step, menu]);

  // Once, as the step opens.
  useEffect(() => AccessibilityInfo.announceForAccessibility(`${step.title(talk())}. ${step.text(talk())}`), [step]);
  useEffect(() => {
    if (step.sheet) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      stopTour();
      return true;
    });
    return () => back.remove();
  }, [step]);

  const box = (id: SpotId) => seen?.at[id] && grow(seen.at[id], EDGE);
  const boxes = (ids: SpotId[] = []) => ids.flatMap((id) => (seen?.at[id]?.h ? box(id)! : []));
  const tap = (step.tap && box(step.tap)) || null;
  const lit = joinTouching(boxes(step.lit).filter((b) => b !== tap));
  const holes = tap ? joinTouching([tap, ...lit]) : lit;
  const free = [...(tap ? [tap] : []), ...boxes(step.usable)];
  const radius = (step.tap && RADIUS[step.tap]) || 16;
  // With nothing to light up yet it waits, so the bubble doesn't jump.
  const known = !!seen && (!step.tap || !!tap || lost);
  const wide = seen ? Math.min(seen.h < 500 ? 300 : 380, seen.w - insets.left - insets.right - 24) : 0;
  const spotFor = known && size ? placeBubble(size, holes, tap && holes.includes(tap) ? tap : null, { x: insets.left + 12, y: insets.top + 8, w: seen.w - insets.left - insets.right - 24, h: seen.h - insets.top - insets.bottom - 16 - (holes.length ? 0 : menu) }) : null;
  const target = spotFor?.side ? (tap ?? holes[0]) : null;
  const button = step.next ?? (lost ? 'Next' : null);
  const end = () => {
    stopTour();
    onDone?.();
  };

  return (
    <View ref={root} collapsable={false} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {seen && (
        <Svg width={seen.w} height={seen.h} pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
          <Path d={`M0 0H${seen.w}V${seen.h}H0Z${holes.map((b) => rounded(b, b === tap ? radius : 16)).join('')}`} fillRule="evenodd" fill="#000" fillOpacity={0.72} />
          {holes.filter((b) => b !== tap).map((b, i) => <Path key={i} d={rounded(b, 16)} fill="none" stroke={PAPER} strokeOpacity={0.55} strokeWidth={2} />)}
        </Svg>
      )}
      {/* Before it knows where things are, nothing can be tapped. */}
      {(seen ? coverAround(free, seen.w, seen.h) : []).map((b, i) => (
        <Pressable key={i} accessible={false} importantForAccessibility="no" tabIndex={-1} testID="tour-cover" onPress={Keyboard.dismiss} style={[styles.cover, { left: b.x, top: b.y, width: b.w, height: b.h }]} />
      ))}
      {tap && <Pulse box={tap} radius={radius} />}
      {known && (
        <View
          testID="tour-bubble"
          onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
          style={[styles.bubble, { width: wide, left: spotFor?.x ?? 0, top: spotFor?.y ?? 0, opacity: spotFor ? 1 : 0 }]}>
          {spotFor?.side && target && <View style={[styles.arrow, arrowAt(spotFor.side, target, spotFor, size!)]} />}
          <View style={styles.top}>
            <T v="small" style={styles.part}>{place.label}</T>
            <Pressable accessibilityRole="button" onPress={end} style={({ pressed }) => [styles.end, { opacity: pressed ? 0.6 : 1 }]}>
              <T v="strong" style={{ color: INK }}>End tour</T>
            </Pressable>
          </View>
          <T v="heading" header style={{ color: INK }}>{title}</T>
          <T style={styles.text}>{text}</T>
          {button && (
            <Pressable accessibilityRole="button" onPress={onDone ?? nextStep} style={({ pressed }) => [styles.next, { opacity: pressed ? 0.8 : 1 }]}>
              <T v="strong" style={{ color: PAPER, fontSize: 16 }}>{button}</T>
            </Pressable>
          )}
          <View style={{ marginTop: 14 }} aria-hidden importantForAccessibility="no-hide-descendants"><Bar fraction={place.fraction} color={t.accent} track="#D5D8DE" height={4} /></View>
        </View>
      )}
    </View>
  );
}

export const rounded = ({ x, y, w, h }: Box, radius: number) => {
  const r = Math.min(radius, w / 2, h / 2);
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
};

/** The bubble's corner that points at what to tap. */
export function arrowAt(side: 'above' | 'below' | 'left' | 'right', b: Box, at: { x: number; y: number }, size: { w: number; h: number }) {
  const along = (n: number, max: number) => Math.min(max - 40, Math.max(24, n)) - 8;
  if (side === 'below') return { top: -6, left: along(b.x + b.w / 2 - at.x, size.w) };
  if (side === 'above') return { bottom: -6, left: along(b.x + b.w / 2 - at.x, size.w) };
  if (side === 'right') return { left: -6, top: along(b.y + b.h / 2 - at.y, size.h) };
  return { right: -6, top: along(b.y + b.h / 2 - at.y, size.h) };
}

/** A white line around what to tap, which breathes unless the phone is set to reduce motion. */
export function Pulse({ box, radius }: { box: Box; radius: number }) {
  const still = useReducedMotion();
  const [glow] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (still) return glow.setValue(1);
    const native = Platform.OS !== 'web';
    const loop = Animated.loop(Animated.sequence([Animated.timing(glow, { toValue: 0.35, duration: 700, useNativeDriver: native }), Animated.timing(glow, { toValue: 1, duration: 700, useNativeDriver: native })]));
    loop.start();
    return () => loop.stop();
  }, [still, glow]);
  return <Animated.View pointerEvents="none" style={[styles.pulse, { left: box.x - 1, top: box.y - 1, width: box.w + 2, height: box.h + 2, borderRadius: Math.min(radius + 1, box.h / 2 + 1), opacity: glow }]} />;
}

/** Shared with the tip on Today, so the two look alike. */
export const styles = StyleSheet.create({
  cover: { position: 'absolute', ...(Platform.OS === 'web' && { cursor: 'auto' }) },
  pulse: { position: 'absolute', borderWidth: 3, borderColor: PAPER },
  bubble: { position: 'absolute', borderRadius: 24, backgroundColor: PAPER, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 18 },
  arrow: { position: 'absolute', width: 16, height: 16, borderRadius: 3, backgroundColor: PAPER, transform: [{ rotate: '45deg' }] },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  part: { flexShrink: 1, fontWeight: '600', color: '#A3361B' },
  end: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  text: { marginTop: 4, color: '#3A3F4A', fontSize: 16, lineHeight: 23 },
  next: { marginTop: 14, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: INK },
});
