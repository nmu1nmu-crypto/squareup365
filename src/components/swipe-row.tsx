import { createContext, use, useRef, useState, type PropsWithChildren, type RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { ScrollLock, T } from './ui';

export type SwipeAction = { icon: IconName; label: string; danger?: boolean; onPress: () => void };
const SLOT = 70;
const List = createContext<{ width: number; openRef: RefObject<ScrollViewInstance | null> } | null>(null);

/** Holds rows that can be swiped, and keeps only one of them open at a time. */
export function SwipeList({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const openRef = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={style}>
      <List value={{ width, openRef }}>{children}</List>
    </View>
  );
}

/**
 * A row in a SwipeList that slides left to show round buttons. They are out of reach of screen readers and keyboards, so
 * the page must offer the same choices another way. `compact` drops the words under the buttons, so they fit short rows.
 */
export function SwipeRow({ actions, children, compact }: PropsWithChildren<{ actions: SwipeAction[]; compact?: boolean }>) {
  const t = useTheme();
  const row = useRef<ScrollViewInstance>(null);
  const { width, openRef } = use(List)!;
  const { locked } = use(ScrollLock);
  if (!width || !actions.length) return <View>{children}</View>;
  const room = actions.length * SLOT + 8;
  return (
    <ScrollView
      ref={row}
      horizontal
      scrollEnabled={!locked}
      bounces={false}
      overScrollMode="never"
      directionalLockEnabled
      // Otherwise the first tap on a row only closes the keyboard.
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToOffsets={[0, room]}
      onScrollBeginDrag={() => {
        if (openRef.current !== row.current) openRef.current?.scrollTo({ x: 0 });
        openRef.current = row.current;
      }}>
      <View style={{ width }}>{children}</View>
      <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[styles.actions, { width: room }]}>
        {actions.map((a) => (
          <Pressable key={a.label} tabIndex={-1} onPress={() => { row.current?.scrollTo({ x: 0 }); a.onPress(); }} style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}>
            <View style={[styles.circle, compact && styles.short, { backgroundColor: a.danger ? t.danger : t.raised }]}>
              <Icon name={a.icon} size={compact ? 18 : 20} color={a.danger ? '#000' : t.text} />
            </View>
            {!compact && <T v="small" tone="muted" style={{ fontSize: 12, lineHeight: 15 }}>{a.label}</T>}
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  action: { width: SLOT, alignItems: 'center', gap: 2 },
  circle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  short: { width: 36, height: 36 },
});
