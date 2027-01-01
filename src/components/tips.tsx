import { usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { Host } from '@/lib/page-scroll';
import { spotAt, useTour } from '@/lib/practice';
import { useStore } from '@/lib/store';
import { coverAround, grow, placeBubble, type Box } from '@/lib/tour-layout';
import type { SpotId } from '@/lib/tour-steps';
import { arrowAt, EDGE, INK, LOOK_MS, measure, Pulse, rounded, styles } from './tour-layer';
import { T } from './ui';

/** A page gets this long to settle before something points at it. */
const SETTLES_IN = 900;
type Act = { label: string; onPress: () => void };

/** True once `ready` has lasted long enough for the page to be still. */
function useSettled(ready: boolean): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => setSettled(true), SETTLES_IN);
    return () => {
      clearTimeout(id);
      setSettled(false);
    };
  }, [ready]);
  return ready && settled;
}

/** Tips that are each shown once, to new people and to those who had the app already. They look like steps of the practice tour, and wait until that is over. */
export function Tips() {
  const touring = useTour((s) => s.at !== null);
  const free = usePathname() === '/' && !touring;
  const view = useStore((s) => !s.viewTipSeen && !s.active);
  // Only before the first set, so it never gets in the way of one. Someone who just trains already knows.
  const train = useStore((s) => !s.trainTipSeen && !s.profile?.justTrain && !s.running && s.restEndsAt === null && !!s.active?.exercises.length && !s.active.exercises.some((e) => e.sets.some((x) => x.done)));
  const showView = useSettled(free && view);
  const showTrain = useSettled(free && train);
  return showView ? <ViewTip /> : showTrain ? <TrainTip /> : null;
}

/** On Today: the button that goes from days to sessions. */
function ViewTip() {
  const bySession = useStore((s) => !!s.profile?.bySession);
  const text = bySession
    ? 'Tap here to plan by days of the week instead, or to see all your sessions. Your routines stay the same.'
    : 'Don’t train on fixed days? Tap here to plan by session, and do the next one whenever it suits you. Your routines stay the same.';
  const seen = () => useStore.setState({ viewTipSeen: true });
  return <Tip id="view" title="Switch between days and sessions" text={text} onClose={seen} acts={[{ label: 'Got it', onPress: seen }]} />;
}

/** On the first workout: tick off sets, or just train. */
function TrainTip() {
  const pick = (justTrain: boolean) => () => {
    useStore.setState({ trainTipSeen: true });
    // Tracking is what they have already, so there is nothing to save.
    if (justTrain) useStore.getState().updateProfile({ justTrain });
  };
  return (
    <Tip
      id="options"
      title="How do you want to train?"
      text="Track your sets with weights, reps and rest. Or just train, with one clock and no sets to tick. You can switch any time from this menu."
      onClose={pick(false)}
      acts={[{ label: 'Track my sets', onPress: pick(false) }, { label: 'Just train', onPress: pick(true) }]}
    />
  );
}

/** Darkens the page but for one button, with a bubble that points at it. `onClose` is for Android's back button. */
function Tip({ id, title, text, acts, onClose }: { id: SpotId; title: string; text: string; acts: Act[]; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const root = useRef<Host>(null);
  const [page, setPage] = useState<{ w: number; h: number; button: Box } | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  // Keeps up with a window that is turned, folded or resized.
  useEffect(() => {
    let stopped = false;
    let last = '';
    const look = async () => {
      const target = spotAt(id);
      if (!root.current || !target) return;
      const [me, b] = await Promise.all([root.current, target].map(measure));
      if (stopped || !me.w || !b.w) return;
      const next = { w: me.w, h: me.h, button: grow({ x: Math.round(b.x - me.x), y: Math.round(b.y - me.y), w: Math.round(b.w), h: Math.round(b.h) }, EDGE) };
      if (JSON.stringify(next) === last) return;
      last = JSON.stringify(next);
      setPage(next);
    };
    void look();
    const timer = setInterval(() => void look(), LOOK_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [id]);
  useEffect(() => AccessibilityInfo.announceForAccessibility(`${title}. ${text}`), [title, text]);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close.current();
      return true;
    });
    return () => back.remove();
  }, []);

  const room = page && { x: insets.left + 12, y: insets.top + 8, w: page.w - insets.left - insets.right - 24, h: page.h - insets.top - insets.bottom - 16 };
  const at = page && size && placeBubble(size, [page.button], page.button, room!);
  return (
    <View ref={root} collapsable={false} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {page && (
        <>
          <Svg width={page.w} height={page.h} pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
            <Path d={`M0 0H${page.w}V${page.h}H0Z${rounded(page.button, 28)}`} fillRule="evenodd" fill="#000" fillOpacity={0.72} />
          </Svg>
          {/* The button itself can be tapped. Opening its menu ends this too. */}
          {coverAround([page.button], page.w, page.h).map((b, i) => (
            <Pressable key={i} accessible={false} importantForAccessibility="no" tabIndex={-1} style={[styles.cover, { left: b.x, top: b.y, width: b.w, height: b.h }]} />
          ))}
          <Pulse box={page.button} radius={28} />
          <View
            testID={`${id}-tip`}
            onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
            style={[styles.bubble, { paddingTop: 18, width: Math.min(360, room!.w), left: at?.x ?? 0, top: at?.y ?? 0, opacity: at ? 1 : 0 }]}>
            {at?.side && <View style={[styles.arrow, arrowAt(at.side, page.button, at, size!)]} />}
            <T v="heading" header style={{ color: INK }}>{title}</T>
            <T style={styles.text}>{text}</T>
            {acts.map(({ label, onPress }, i) => (
              <Pressable key={label} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.next, i > 0 && { marginTop: 8 }, { opacity: pressed ? 0.8 : 1 }]}>
                <T v="strong" style={{ color: '#F4F5F7', fontSize: 16 }}>{label}</T>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}
