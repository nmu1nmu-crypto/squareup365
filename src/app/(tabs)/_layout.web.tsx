import { usePathname } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '@/components/icon';
import { useBigTimer } from '@/components/set-timer';
import { T } from '@/components/ui';
import { useLayout } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';

const TABS: { name: string; href: '/' | '/exercises' | '/workout' | '/stats'; icon: IconName; label: string }[] = [
  { name: 'index', href: '/', icon: 'today', label: 'Today' },
  { name: 'exercises', href: '/exercises', icon: 'exercises', label: 'Exercises' },
  { name: 'workout', href: '/workout', icon: 'workout', label: 'Workout' },
  { name: 'stats', href: '/stats', icon: 'stats', label: 'Stats' },
];

export default function WebTabLayout() {
  const t = useTheme();
  const path = usePathname();
  const { two } = useLayout();
  const big = useBigTimer();
  const hidden = big && !two && path === '/workout';
  return (
    <Tabs style={{ flex: 1, flexDirection: two ? 'row-reverse' : 'column', backgroundColor: t.bg }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <TabSlot style={{ flex: 1 }} />
      </View>
      <TabList style={two ? [styles.rail, { borderColor: t.line }] : [styles.bar, hidden && { display: 'none' }]}>
        {TABS.map((tab) => {
          const on = tab.href === path;
          return (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} style={{ ...styles.tab, ...(two ? { width: 72, flex: undefined } : { flex: 1 }), backgroundColor: on ? t.tint : 'transparent' }}>
              <Icon name={tab.icon} color={on ? t.accent : t.muted} />
              <T v="label" style={{ fontSize: 11, color: on ? t.accent : t.muted }}>{tab.label}</T>
            </TabTrigger>
          );
        })}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { marginHorizontal: 16, marginTop: 8, marginBottom: 16, height: 66, borderRadius: 33, padding: 6, flexDirection: 'row', backgroundColor: 'rgba(28,30,36,0.96)', borderWidth: 1, borderColor: '#2A2D35' },
  rail: { width: 92, flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 10, borderRightWidth: 1 },
  tab: { height: 54, borderRadius: 27, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 },
});
