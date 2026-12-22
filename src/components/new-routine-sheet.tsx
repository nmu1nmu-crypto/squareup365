import { router, type Href } from 'expo-router';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLayout } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { TRAINER_NAME } from '@/lib/trainer';
import { Icon, type IconName } from './icon';
import { T } from './ui';

/** Four ways to make a routine. Slides up from the bottom on phones, and sits in the middle on wide windows. */
export function NewRoutineSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const { two } = useLayout();
  const go = (href: () => Href) => () => {
    onClose();
    router.push(href());
  };
  const ways: { icon: IconName; title: string; detail: string; onPress: () => void }[] = [
    { icon: 'edit', title: 'Start from scratch', detail: 'Pick every exercise, set and rep yourself.', onPress: go(() => ({ pathname: '/routine/[id]', params: { id: useStore.getState().createRoutine() } })) },
    { icon: 'spark', title: 'Pick for me', detail: `${TRAINER_NAME} makes a full-body workout from your goal and equipment.`, onPress: go(() => ({ pathname: '/trainer', params: { way: 'pick' } })) },
    { icon: 'figure', title: 'Choose muscles', detail: 'Tap what to train, then set your time and energy.', onPress: go(() => ({ pathname: '/trainer', params: { way: 'muscles' } })) },
    { icon: 'chat', title: `Tell ${TRAINER_NAME}`, detail: 'Say it in your own words, like “20 minutes, legs, tired”.', onPress: go(() => ({ pathname: '/trainer', params: { way: 'say' } })) },
  ];
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={[styles.fill, { justifyContent: two ? 'center' : 'flex-end' }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.65)' }]} />
        <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.safe}>
          {/* Scrolls when it can't fit, as on a phone held sideways or with large text. */}
          <ScrollView bounces={false} style={[styles.sheet, { backgroundColor: t.card, borderColor: t.line }]} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 8 }}>
            <T v="heading" header style={{ paddingTop: 18, paddingBottom: 6 }}>New routine</T>
            {ways.map((w, i) => (
              <Pressable key={w.title} accessibilityRole="button" onPress={w.onPress} style={({ pressed }) => [styles.way, { borderColor: t.line, borderTopWidth: i ? 1 : 0, opacity: pressed ? 0.7 : 1 }]}>
                <View style={[styles.icon, { backgroundColor: t.tint }]}>
                  <Icon name={w.icon} size={24} color={t.ink} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="strong" style={{ fontSize: 17, lineHeight: 23 }}>{w.title}</T>
                  <T v="small">{w.detail}</T>
                </View>
                <Icon name="chevron" size={18} color={t.muted} />
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  safe: { width: '100%', maxWidth: 520, maxHeight: '100%', alignSelf: 'center', padding: 10 },
  sheet: { borderRadius: 32, borderWidth: 1, flexGrow: 0, flexShrink: 1 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 84, paddingVertical: 12 },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
