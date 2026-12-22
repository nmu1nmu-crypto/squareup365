import { usePathname } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/icon';
import { Lifter } from '@/components/lifter';
import { useBigTimer } from '@/components/set-timer';
import { T } from '@/components/ui';
import { useAndroidKeyboard, useLayout } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';

const TABS: { name: string; href: '/' | '/exercises' | '/workout' | '/history' | '/profile'; icon: IconName; label: string }[] = [
  { name: 'index', href: '/', icon: 'today', label: 'Today' },
  { name: 'exercises', href: '/exercises', icon: 'exercises', label: 'Exercises' },
  { name: 'workout', href: '/workout', icon: 'workout', label: 'Workout' },
  { name: 'history', href: '/history', icon: 'history', label: 'History' },
  { name: 'profile', href: '/profile', icon: 'user', label: 'Profile' },
];

/**
 * Our own menu, because system tabs can't make Workout stand out in the middle. A bar at the bottom on
 * phones, and a rail on the left when the window is wide enough for two columns.
 */
export default function TabLayout() {
  const t = useTheme();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const { two } = useLayout();
  const big = useBigTimer();
  const typing = useAndroidKeyboard();
  const hidden = !two && (typing || (big && path === '/workout'));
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
              : [styles.bar, { backgroundColor: t.card, borderColor: t.raised, marginBottom: Math.max(14, insets.bottom - 10) }, hidden && { display: 'none' }],
          )}>
          {TABS.map((tab) => {
            const on = tab.href === path;
            const main = tab.name === 'workout';
            const color = main ? t.onAccent : on ? t.ink : t.body;
            return (
              <TabTrigger
                key={tab.name}
                name={tab.name}
                href={tab.href}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                aria-selected={on}
                style={{ ...styles.tab, ...(two ? styles.railTab : { flex: 1 }), ...(main && { ...styles.main, ...(two ? styles.railMain : { flex: undefined, width: 88 }), backgroundColor: t.accent, borderColor: on ? t.text : t.accent }) }}>
                {main ? <Lifter size={30} color={color} figure={color} /> : <Icon name={tab.icon} color={color} />}
                <T v="label" numberOfLines={1} style={{ fontSize: main ? 12 : 11, lineHeight: 14, color }}>{tab.label}</T>
              </TabTrigger>
            );
          })}
        </View>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { width: '93%', maxWidth: 480, alignSelf: 'center', marginTop: 8, height: 68, borderRadius: 34, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  rail: { flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 8, borderRightWidth: 1 },
  tab: { height: 54, minWidth: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 },
  railTab: { width: 76 },
  main: { height: 56, borderRadius: 28, borderWidth: 2, marginHorizontal: 2, gap: 0 },
  railMain: { width: 76, height: 64, borderRadius: 24, marginVertical: 4 },
});
