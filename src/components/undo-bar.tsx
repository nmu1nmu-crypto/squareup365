import { useEffect } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { useUndo } from '@/lib/undo';
import { T } from './ui';

const SHOWN_FOR = 7000;
const clear = () => useUndo.setState({ offer: null });

/** Shows for a few seconds after something small is removed or added. Near the top, clear of the menu, the timer and page buttons. */
export function UndoBar() {
  const t = useTheme();
  const offer = useUndo((s) => s.offer);
  const { top } = useSafeAreaInsets();
  useEffect(() => {
    if (!offer) return;
    AccessibilityInfo.announceForAccessibility(`${offer.text}. ${offer.label} is near the top of the screen.`);
    const timer = setTimeout(clear, SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [offer]);
  if (!offer) return null;
  return (
    <View pointerEvents="box-none" style={[styles.place, { top: top + 62 }]}>
      <View style={[styles.bar, { backgroundColor: t.raised, borderColor: t.line }]}>
        <T v="small" tone="text" style={{ flexShrink: 1 }}>{offer.text}</T>
        <Pressable accessibilityRole="button" onPress={() => { offer.act(); clear(); }} style={({ pressed }) => [styles.undo, { opacity: pressed ? 0.6 : 1 }]}>
          <T v="strong" tone="accent">{offer.label}</T>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', maxWidth: 480, borderRadius: 24, borderWidth: 1, paddingLeft: 18, boxShadow: '0 6px 20px rgba(0,0,0,0.5)' },
  undo: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 18 },
});
