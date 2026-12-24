import * as Haptics from 'expo-haptics';
import { use, useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { useTheme } from '@/lib/theme';
import { Icon } from './icon';
import { ScrollLock } from './ui';

/** `size` is the height of the row being held, which is how far the others move. */
type Drag = { from: number; to: number; size: number };

/**
 * Rows that can be put in another order by dragging their handle. The handle is out of reach of screen readers, so the
 * page must offer moving another way. The page stays still while a row is dragged.
 */
export function DragList<X>({ items, keyOf, onMove, children }: { items: X[]; keyOf: (item: X, index: number) => string; onMove: (from: number, to: number) => void; children: (item: X, index: number, handle: ReactNode) => ReactNode }) {
  const t = useTheme();
  const { lock } = use(ScrollLock);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [y] = useState(() => new Animated.Value(0));
  const heights = useRef<number[]>([]);
  const start = useRef(0);
  // Kept beside the state, because several moves can arrive before the next draw.
  const now = useRef<Drag | null>(null);

  const change = (next: Drag | null) => {
    now.current = next;
    setDrag(next);
  };
  const grab = (index: number, pageY: number) => {
    start.current = pageY;
    y.setValue(0);
    lock(true);
    change({ from: index, to: index, size: heights.current[index] });
    buzz();
  };
  const move = (pageY: number) => {
    const d = now.current;
    if (!d) return;
    const h = heights.current.slice(0, items.length);
    const top = (i: number) => h.slice(0, i).reduce((a, b) => a + b, 0);
    const above = top(d.from);
    const by = Math.max(-above, Math.min(top(h.length) - above - h[d.from], pageY - start.current));
    y.setValue(by);
    // It takes the place of a row once it covers half of it.
    let to = d.from;
    while (to < h.length - 1 && above + h[d.from] + by > top(to + 1) + h[to + 1] / 2) to++;
    while (to > 0 && to <= d.from && above + by < top(to - 1) + h[to - 1] / 2) to--;
    if (to === d.to) return;
    change({ ...d, to });
    buzz();
  };
  const drop = (keep: boolean) => {
    const d = now.current;
    lock(false);
    change(null);
    if (keep && d && d.from !== d.to) onMove(d.from, d.to);
  };

  return (
    <View>
      {items.map((item, i) => {
        const shift = !drag || i === drag.from ? 0 : i > drag.from && i <= drag.to ? -drag.size : i < drag.from && i >= drag.to ? drag.size : 0;
        const handle = (
          <View
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID={`drag-${i}`}
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(e) => grab(i, e.nativeEvent.pageY)}
            onResponderMove={(e) => move(e.nativeEvent.pageY)}
            onResponderRelease={() => drop(true)}
            onResponderTerminate={() => drop(false)}
            style={styles.handle}>
            <Icon name="grip" size={20} color={drag?.from === i ? t.accent : t.muted} />
          </View>
        );
        return (
          <Slot key={keyOf(item, i)} dragging={!!drag} held={drag?.from === i ? y : null} shift={shift} onLayout={(e) => { heights.current[i] = e.nativeEvent.layout.height; }}>
            {children(item, i, handle)}
          </Slot>
        );
      })}
    </View>
  );
}

const buzz = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

/** A row, which slides out of the way of the one being held. */
function Slot({ dragging, held, shift, onLayout, children }: PropsWithChildren<{ dragging: boolean; held: Animated.Value | null; shift: number; onLayout: (e: LayoutChangeEvent) => void }>) {
  const t = useTheme();
  const [slide] = useState(() => new Animated.Value(0));
  useEffect(() => {
    // Once dropped, the rows are already in their new order, so nothing should move.
    if (!dragging) return slide.setValue(0);
    const move = Animated.timing(slide, { toValue: shift, duration: 140, useNativeDriver: false });
    move.start();
    return () => move.stop();
  }, [dragging, shift, slide]);
  return (
    <Animated.View onLayout={onLayout} style={[dragging && { transform: [{ translateY: held ?? slide }] }, held && [styles.held, { backgroundColor: t.raised }]]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  handle: { width: 40, alignSelf: 'stretch', minHeight: 48, alignItems: 'center', justifyContent: 'center', ...(Platform.OS === 'web' && { cursor: 'grab', touchAction: 'none', userSelect: 'none' }) } as ViewStyle,
  held: { zIndex: 1, borderRadius: 14, boxShadow: '0 8px 24px rgba(0,0,0,0.6)' },
});
