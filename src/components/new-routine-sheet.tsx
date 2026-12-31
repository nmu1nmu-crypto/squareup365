import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { ON_EXPLORE } from '@/lib/explore';
import { spot } from '@/lib/practice';
import { useStore } from '@/lib/store';
import type { IconName } from './icon';
import { Sheet, SheetRow } from './sheet';

/** Every way to get a new routine. */
export function NewRoutineSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const go = (href: () => Href) => () => {
    onClose();
    router.push(href());
  };
  const ways: { icon: IconName; title: string; detail: string; onPress: () => void }[] = [
    { icon: 'explore', title: 'Explore', detail: `${ON_EXPLORE.length} ready-made routines, by level.`, onPress: go(() => '/ready') },
    { icon: 'figure', title: 'Build a workout', detail: 'Describe it or tap the muscles, and get one that fits your time and equipment.', onPress: go(() => '/trainer') },
    { icon: 'edit', title: 'Start from scratch', detail: 'Pick every exercise, set and rep yourself.', onPress: go(() => ({ pathname: '/routine/[id]', params: { id: useStore.getState().createRoutine() } })) },
    { icon: 'share', title: 'From a friend', detail: 'Tap the link they sent, or paste it here.', onPress: go(() => '/shared') },
  ];
  return (
    <Sheet open={open} onClose={onClose} title="New routine">
      <View ref={spot('ways')} collapsable={false}>{ways.map((w, i) => <SheetRow key={w.title} {...w} first={i === 0} />)}</View>
    </Sheet>
  );
}
