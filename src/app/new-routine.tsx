import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '@/components/icon';
import { Card, Screen, T } from '@/components/ui';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { TRAINER_NAME } from '@/lib/trainer';

/** Four ways to get a workout. */
export default function NewRoutine() {
  const t = useTheme();
  const go = (href: Href) => router.replace(href);
  const ways: { icon: IconName; title: string; detail: string; onPress: () => void }[] = [
    { icon: 'spark', title: 'A session for today', detail: `Tap the muscles, or just say what you want. ${TRAINER_NAME} fits it to your time and energy.`, onPress: () => go('/trainer') },
    { icon: 'today', title: 'A full week', detail: `Choose 2 to 5 days. ${TRAINER_NAME} splits your muscles across them.`, onPress: () => go('/plan') },
    { icon: 'edit', title: 'Start from scratch', detail: 'Pick every exercise, set and rep yourself.', onPress: () => go({ pathname: '/routine/[id]', params: { id: useStore.getState().createRoutine() } }) },
    { icon: 'share', title: 'From a friend', detail: 'Paste a routine someone sent you.', onPress: () => go('/shared') },
  ];
  return (
    <Screen>
      {ways.map((w) => (
        <Pressable key={w.title} accessibilityRole="button" onPress={w.onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Icon name={w.icon} size={26} color={t.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="heading">{w.title}</T>
              <T v="small">{w.detail}</T>
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
