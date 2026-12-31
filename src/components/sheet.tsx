import { useLayoutEffect, useRef, useState, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import { Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type GestureResponderEvent, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLayout } from '@/lib/hooks';
import { menuClosed, useTour } from '@/lib/practice';
import type { Host } from '@/lib/page-scroll';
import { useTheme } from '@/lib/theme';
import { TOUR_STEPS } from '@/lib/tour-steps';
import { Icon, type IconName } from './icon';
import { TourLayer } from './tour-layer';
import { IconButton, ScrollLock, T } from './ui';

/** How far down, or how fast (points a millisecond), the bar has to be slid for the sheet to close. */
const FAR = 90;
const FAST = 0.3;

/** Sits at the bottom on phones, and in the middle on wide windows. Sliding the bar or the title down closes it. `cross` adds an x that stays put while a long list scrolls, for one that can fill the screen and leave nothing beside it to tap. `footer` is for buttons that stay put under the list. */
export function Sheet({ open, onClose: close, title, detail, cross, footer, children }: PropsWithChildren<{ open: boolean; onClose: () => void; title: string; detail?: string; cross?: boolean; footer?: ReactNode }>) {
  const t = useTheme();
  const { two } = useLayout();
  const { height, fontScale } = useWindowDimensions();
  const [locked, lock] = useState(false);
  // The practice tour has steps about what is in a menu. Closing the menu, in any way, ends them.
  const toured = useTour((s) => open && typeof s.at === 'number' && !!TOUR_STEPS[s.at].sheet);
  const onClose = () => {
    close();
    if (toured) menuClosed();
  };
  const [y] = useState(() => new Animated.Value(0));
  const held = useRef({ from: 0, by: 0, at: 0, speed: 0 });
  // The title stays above the list, unless the window is so short that it would leave the list no room.
  const fixed = cross || height / fontScale >= 560;
  useLayoutEffect(() => {
    if (open) y.setValue(0);
  }, [open, y]);

  const grab = (e: GestureResponderEvent) => {
    held.current = { from: e.nativeEvent.pageY, by: 0, at: e.nativeEvent.timestamp, speed: 0 };
  };
  const slide = (e: GestureResponderEvent) => {
    const h = held.current;
    const by = Math.max(0, e.nativeEvent.pageY - h.from);
    const at = e.nativeEvent.timestamp;
    held.current = { ...h, by, at, speed: at > h.at ? (h.speed + (by - h.by) / (at - h.at)) / 2 : h.speed };
    y.setValue(by);
  };
  const back = () => Animated.spring(y, { toValue: 0, bounciness: 0, useNativeDriver: false }).start();
  const letGo = (e: GestureResponderEvent) => {
    const { by, at, speed } = held.current;
    // A finger that stopped before letting go is no longer flicking.
    const flicked = by >= 10 && speed >= FAST && e.nativeEvent.timestamp - at < 100;
    if (by < FAR && !flicked) return back();
    // It carries on down while the page fades back in.
    Animated.timing(y, { toValue: height, duration: 220, useNativeDriver: false }).start();
    onClose();
  };
  const heading = (
    <View style={{ gap: 2, flexShrink: 1 }}>
      <T v="heading" header>{title}</T>
      {detail && <T v="small">{detail}</T>}
    </View>
  );
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={[styles.fill, { justifyContent: two ? 'center' : 'flex-end' }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.65)' }]} />
        <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.safe}>
          {/* Scrolls when it can't fit, as on a phone held sideways or with large text. */}
          <Animated.View style={[styles.sheet, { backgroundColor: t.card, borderColor: t.line, transform: [{ translateY: y }] }]}>
            <View
              testID="sheet-handle"
              onStartShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={grab}
              onResponderMove={slide}
              onResponderRelease={letGo}
              onResponderTerminate={back}
              style={[styles.handle, !fixed && { paddingBottom: 7 }]}>
              <SlideBar />
              {fixed && (
                <View style={[styles.top, cross && { paddingRight: 12 }]}>
                  {heading}
                  {cross && <IconButton round icon="close" label="Close" onPress={onClose} />}
                </View>
              )}
            </View>
            <ScrollView bounces={false} scrollEnabled={!locked} style={styles.scroll} contentContainerStyle={styles.inside}>
              {!fixed && heading}
              <ScrollLock value={{ locked, lock }}>{children}</ScrollLock>
            </ScrollView>
            {footer && <View style={[styles.footer, { borderColor: t.line }]}>{footer}</View>}
          </Animated.View>
        </SafeAreaView>
        {toured && <TourLayer onDone={onClose} />}
      </View>
    </Modal>
  );
}

/** Marks the top of something that closes when it is slid down. */
export function SlideBar() {
  return <View style={[styles.bar, { backgroundColor: useTheme().muted }]} />;
}

/** One choice in a sheet. `on` marks the current one with a tick. */
export function SheetRow({ ref, icon, title, detail, on, onPress, first }: { ref?: Ref<Host>; icon: IconName; title: string; detail?: string; on?: boolean; onPress: () => void; first?: boolean }) {
  const t = useTheme();
  return (
    <Pressable ref={ref} accessibilityRole="button" accessibilityState={on === undefined ? undefined : { selected: on }} onPress={onPress} style={({ pressed }) => [styles.row, { borderColor: t.line, borderTopWidth: first ? 0 : 1, opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.icon, { backgroundColor: on ? t.accent : t.tint }]}>
        <Icon name={icon} size={22} color={on ? t.onAccent : t.ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="strong" style={{ fontSize: 16, lineHeight: 22 }}>{title}</T>
        {detail && <T v="small">{detail}</T>}
      </View>
      <Icon name={on ? 'check' : 'chevron'} size={18} color={on ? t.ink : t.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  safe: { width: '100%', maxWidth: 520, maxHeight: '100%', alignSelf: 'center', padding: 10 },
  sheet: { borderRadius: 32, borderWidth: 1, flexShrink: 1, overflow: 'hidden' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  handle: { paddingTop: 10, gap: 7, ...(Platform.OS === 'web' && { cursor: 'grab', touchAction: 'none', userSelect: 'none' }) } as ViewStyle,
  bar: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, opacity: 0.6 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 18, paddingBottom: 12 },
  inside: { paddingHorizontal: 18, paddingBottom: 16, gap: 12 },
  footer: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 16, gap: 8, borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 10 },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
