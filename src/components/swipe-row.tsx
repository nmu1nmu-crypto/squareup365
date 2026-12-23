import { useRef, type PropsWithChildren, type RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useTheme } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { T } from './ui';

export type SwipeAction = { icon: IconName; label: string; danger?: boolean; onPress: () => void };
const SLOT = 70;

/**
 * A row that slides left to show round buttons. They are out of reach of screen readers and keyboards, so the row must
 * offer the same choices another way. `openRef` is shared by the rows of a list, so that only one is open at a time.
 */
export function SwipeRow({ width, actions, openRef, children }: PropsWithChildren<{ width: number; actions: SwipeAction[]; openRef: RefObject<ScrollViewInstance | null> }>) {
  const t = useTheme();
  const row = useRef<ScrollViewInstance>(null);
  const room = actions.length * SLOT + 8;
  const close = () => row.current?.scrollTo({ x: 0 });
  return (
    <ScrollView
      ref={row}
      horizontal
      bounces={false}
      overScrollMode="never"
      directionalLockEnabled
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
          <Pressable key={a.label} tabIndex={-1} onPress={() => { close(); a.onPress(); }} style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}>
            <View style={[styles.circle, { backgroundColor: a.danger ? t.danger : t.raised }]}>
              <Icon name={a.icon} size={22} color={a.danger ? '#000' : t.text} />
            </View>
            <T v="small" tone="muted" style={{ fontSize: 12 }}>{a.label}</T>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  action: { width: SLOT, alignItems: 'center', gap: 4 },
  circle: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
