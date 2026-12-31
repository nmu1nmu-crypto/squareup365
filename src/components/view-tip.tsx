import { usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { Host } from '@/lib/page-scroll';
import { spotAt, useTour } from '@/lib/practice';
import { useStore } from '@/lib/store';
import { coverAround, grow, placeBubble, type Box } from '@/lib/tour-layout';
import { arrowAt, EDGE, INK, LOOK_MS, measure, Pulse, rounded, styles } from './tour-layer';
import { T } from './ui';

/** Today gets this long to settle before something points at it. */
const SETTLES_IN = 900;
const TITLE = 'Switch between days and sessions';
const seen = () => useStore.setState({ viewTipSeen: true });

/** Shown once on Today, to new people and to those who had the app already. It looks like a step of the practice tour, and waits until that is over. */
export function ViewTip() {
  const due = useStore((s) => !s.viewTipSeen && !s.active);
  const touring = useTour((s) => s.at !== null);
  const path = usePathname();
  const ready = due && !touring && path === '/';
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => setSettled(true), SETTLES_IN);
    return () => {
      clearTimeout(id);
      setSettled(false);
    };
  }, [ready]);
  return ready && settled && <Tip />;
}

function Tip() {
  const bySession = useStore((s) => !!s.profile?.bySession);
  const text = bySession
    ? 'Tap here to plan by days of the week instead, or to see all your sessions. Your routines stay the same.'
    : 'Don’t train on fixed days? Tap here to plan by session, and do the next one whenever it suits you. Your routines stay the same.';
  const insets = useSafeAreaInsets();
  const root = useRef<Host>(null);
  const [page, setPage] = useState<{ w: number; h: number; button: Box } | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  // Keeps up with a window that is turned, folded or resized.
  useEffect(() => {
    let stopped = false;
    let last = '';
    const look = async () => {
      const view = spotAt('view');
      if (!root.current || !view) return;
      const [me, b] = await Promise.all([root.current, view].map(measure));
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
  }, []);
  useEffect(() => AccessibilityInfo.announceForAccessibility(`${TITLE}. ${text}`), [text]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      seen();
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
            testID="view-tip"
            onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
            style={[styles.bubble, { paddingTop: 18, width: Math.min(360, room!.w), left: at?.x ?? 0, top: at?.y ?? 0, opacity: at ? 1 : 0 }]}>
            {at?.side && <View style={[styles.arrow, arrowAt(at.side, page.button, at, size!)]} />}
            <T v="heading" header style={{ color: INK }}>{TITLE}</T>
            <T style={styles.text}>{text}</T>
            <Pressable accessibilityRole="button" onPress={seen} style={({ pressed }) => [styles.next, { opacity: pressed ? 0.8 : 1 }]}>
              <T v="strong" style={{ color: '#F4F5F7', fontSize: 16 }}>Got it</T>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}
