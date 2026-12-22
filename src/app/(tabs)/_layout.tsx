import { usePathname } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useBigTimer } from '@/components/set-timer';
import { useLayout } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';

/**
 * System tabs, so iOS places them itself: a bottom bar on iPhone, a side rail on iPhone Duo and the
 * top bar or sidebar on iPad. The web version is in _layout.web.tsx.
 */
export default function TabLayout() {
  const t = useTheme();
  const { two } = useLayout();
  const path = usePathname();
  const big = useBigTimer();
  const hidden = big && !two && path === '/workout';
  return (
    <NativeTabs hidden={hidden} tintColor={t.accent} backgroundColor={t.card} indicatorColor={t.tint} labelStyle={{ color: t.body }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'checkmark.square', selected: 'checkmark.square.fill' }} md="today" />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="exercises">
        <NativeTabs.Trigger.Icon sf={{ default: 'dumbbell', selected: 'dumbbell.fill' }} md="fitness_center" />
        <NativeTabs.Trigger.Label>Exercises</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="workout">
        <NativeTabs.Trigger.Icon sf={{ default: 'stopwatch', selected: 'stopwatch.fill' }} md="timer" />
        <NativeTabs.Trigger.Label>Workout</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="stats">
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
        <NativeTabs.Trigger.Label>Stats</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
