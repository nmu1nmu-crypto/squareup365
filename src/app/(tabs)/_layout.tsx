import { BlurView } from 'expo-blur';
import { usePathname } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/icon';
import { Lifter } from '@/components/lifter';
import { useBigTimer } from '@/components/set-timer';
import { T } from '@/components/ui';
import { clock } from '@/lib/format';
import { MENU_HEIGHT, useAndroidKeyboard, useLayout, useMenuGap, useReducedMotion, useWorkoutNow } from '@/lib/hooks';
import { spot } from '@/lib/practice';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const TABS: { name: string; href: '/' | '/routines' | '/exercises' | '/history' | '/profile'; icon: IconName; label: string }[] = [
  { name: 'routines', href: '/routines', icon: 'list', label: 'Routines' },
  { name: 'exercises', href: '/exercises', icon: 'exercises', label: 'Exercises' },
  { name: 'index', href: '/', icon: 'today', label: 'Today' },
  { name: 'history', href: '/history', icon: 'history', label: 'History' },
  { name: 'profile', href: '/profile', icon: 'user', label: 'Profile' },
];
const EDGE = 4;

/**
 * Our own menu, because system tabs can't show the workout clock or keep the same look on every device. A see-through
 * bar over the page on phones, and a rail on the left when the window is wide enough for two columns.
 */
export default function TabLayout() {
  const t = useTheme();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const gap = useMenuGap();
  const { two } = useLayout();
  const big = useBigTimer();
  const typing = useAndroidKeyboard();
  const startedAt = useStore((s) => s.active ? s.active.startedAt + (s.active.pausedMs ?? 0) : undefined);
  const hidden = !two && (typing || (big && path === '/'));
  // A page opened on top of a tab has a path of its own, so the tab under it stays marked.
  const at = TABS.findIndex((tab) => tab.href === path);
  const [last, setLast] = useState(at < 0 ? 2 : at);
  if (at >= 0 && at !== last) setLast(at);
  const open = at < 0 ? last : at;

  return (
    <Tabs style={{ flex: 1, flexDirection: two ? 'row-reverse' : 'column', backgroundColor: t.bg }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <TabSlot style={{ flex: 1 }} />
      </View>
      <TabList asChild>
        <View
          // One plain object: the slot that joins these to its own styles can't take a list on the web.
          style={StyleSheet.flatten(
            two
              ? [styles.rail, { borderColor: t.line, width: 92 + insets.left, paddingLeft: insets.left, paddingTop: insets.top, paddingBottom: insets.bottom }]
              : [styles.bar, { bottom: gap }, hidden && { display: 'none' }],
          )}>
          {!two && <Glass at={open} />}
          {TABS.map((tab, i) => {
            const on = i === open;
            const color = on ? t.ink : t.text;
            const today = tab.name === 'index';
            return (
              <TabTrigger
                key={tab.name}
                name={tab.name}
                href={tab.href}
                accessibilityRole="tab"
                accessibilityLabel={today && startedAt ? 'Today, workout in progress' : tab.label}
                accessibilityState={{ selected: on }}
                aria-selected={on}
                style={{ ...styles.tab, ...(two ? { ...styles.railTab, ...(on && { backgroundColor: t.raised }) } : { flex: 1 }) }}>
                {(tab.name === 'routines' || tab.name === 'history') && <View ref={spot(tab.name)} collapsable={false} pointerEvents="none" style={StyleSheet.absoluteFill} />}
                <View style={styles.icon}>{today ? <Lifter size={29} color={color} /> : <Icon name={tab.icon} size={24} color={color} />}</View>
                {today && startedAt ? <Clock startedAt={startedAt} color={color} /> : <T v="label" numberOfLines={1} style={[styles.label, { color }]}>{tab.label}</T>}
              </TabTrigger>
            );
          })}
        </View>
      </TabList>
    </Tabs>
  );
}

/** How long the workout has been going. Tapping it goes back to the workout. */
function Clock({ startedAt, color }: { startedAt: number; color: string }) {
  const now = useWorkoutNow(250);
  return <T v="label" numberOfLines={1} style={[styles.label, { color, fontVariant: ['tabular-nums'] }]}>{clock(now - startedAt)}</T>;
}

/** The blurred bar, and the dark pill that slides to the open page. */
function Glass({ at }: { at: number }) {
  const [width, setWidth] = useState(0);
  const reduced = useReducedMotion();
  const [x] = useState(() => new Animated.Value(0));
  const placed = useRef(false);
  const one = width / TABS.length;
  useEffect(() => {
    if (!one) return;
    // It starts in place, and only slides once you change page.
    if (reduced || !placed.current) x.setValue(at * one);
    else Animated.timing(x, { toValue: at * one, duration: 320, easing: Easing.bezier(0.3, 1.3, 0.5, 1), useNativeDriver: Platform.OS !== 'web' }).start();
    placed.current = true;
  }, [at, one, reduced, x]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glass]}>
      {/* Android shows this without the blur, so its bar is a little more solid. */}
      {Platform.OS !== 'android' && <BlurView intensity={Platform.OS === 'web' ? 80 : 45} tint="dark" style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === 'android' ? 'rgba(48,51,58,0.92)' : 'rgba(70,74,84,0.42)' }]} />
      <View style={styles.track} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {one > 0 && <Animated.View style={[styles.pill, { width: one, transform: [{ translateX: x }] }]} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', width: '93%', maxWidth: 480, alignSelf: 'center', height: MENU_HEIGHT, borderRadius: MENU_HEIGHT / 2, padding: EDGE + 1, flexDirection: 'row', alignItems: 'center' },
  glass: { borderRadius: MENU_HEIGHT / 2, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', overflow: 'hidden' },
  track: { position: 'absolute', top: EDGE, bottom: EDGE, left: EDGE, right: EDGE },
  pill: { height: '100%', borderRadius: MENU_HEIGHT / 2 - EDGE, backgroundColor: 'rgba(5,6,8,0.66)' },
  rail: { flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 8, borderRightWidth: 1 },
  tab: { height: 58, minWidth: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 },
  railTab: { width: 76, height: 62, borderRadius: 22 },
  icon: { height: 28, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, lineHeight: 14 },
});
