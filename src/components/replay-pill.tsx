import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { stopReplay } from '@/lib/replay';
import { useStore } from '@/lib/store';
import { T } from './ui';

/** The way back to your own data while the app shows what a new person sees. It sits on the edge, clear of titles and main buttons. */
export function ReplayPill() {
  const on = useStore((s) => s.replaying);
  const insets = useSafeAreaInsets();
  if (!on) return null;
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Pressable accessibilityRole="button" accessibilityLabel="End preview and go back to my data" onPress={stopReplay} style={({ pressed }) => [styles.pill, { right: insets.right, opacity: pressed ? 0.7 : 1 }]}>
        <T v="label" style={styles.text}>End{'\n'}preview</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { position: 'absolute', top: '62%', minHeight: 48, justifyContent: 'center', paddingHorizontal: 9, borderTopLeftRadius: 14, borderBottomLeftRadius: 14, backgroundColor: '#F4F5F7' },
  text: { color: '#14161A', textAlign: 'center' },
});
