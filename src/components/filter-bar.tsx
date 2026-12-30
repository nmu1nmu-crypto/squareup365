import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, type ScrollViewInstance } from 'react-native';
import { useLayout } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { T } from './ui';

export type Filter = { key: string; label: string; on: boolean; icon?: IconName; /** Opens a list of choices, so it ends with a small arrow. */ menu?: boolean; onPress: () => void };

/** One line of filters that slides sideways, out to the edges of the page. Brings the first chosen one into view when it opens, and again when the choice starts anew. */
export function FilterBar({ filters, label }: { filters: Filter[]; label: string }) {
  const t = useTheme();
  const { two } = useLayout();
  const bar = useRef<ScrollViewInstance>(null);
  const places = useRef(new Map<string, number>());
  const chosen = filters.find((f) => f.on && f.key !== 'kit')?.key;
  const show = (key: string | undefined) => {
    const x = places.current.get(key ?? '');
    // Leaves some of the filter before it showing, as a hint that there are more. The first ones already fit.
    if (x !== undefined) bar.current?.scrollTo({ x: x < 200 ? 0 : x - 70 });
  };
  useEffect(() => show(chosen), [chosen]);
  const edge = two ? 28 : 20;
  return (
    <ScrollView ref={bar} horizontal accessibilityLabel={label} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -edge, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: edge }}>
      {filters.map((f) => {
        const color = f.on ? t.onAccent : t.body;
        return (
          <Pressable
            key={f.key}
            accessibilityRole="button"
            accessibilityState={{ selected: f.on }}
            onLayout={(e) => {
              places.current.set(f.key, e.nativeEvent.layout.x);
              if (f.key === chosen) show(f.key);
            }}
            onPress={f.onPress}
            style={[styles.filter, { backgroundColor: f.on ? t.accent : t.card, borderColor: f.on ? t.accent : t.line }]}>
            {f.icon && <Icon name={f.icon} size={16} color={color} />}
            <T v="label" style={{ fontSize: 13, color }}>{f.label}</T>
            {f.menu && <Icon name="down" size={14} color={color} />}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  filter: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, minHeight: 44 },
});
