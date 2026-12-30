import { useState, type PropsWithChildren } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLayout } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { IconButton, ScrollLock, T } from './ui';

/** Slides up from the bottom on phones, and sits in the middle on wide windows. `cross` adds an x that stays put while a long list scrolls, for one that can fill the screen and leave nothing beside it to tap. */
export function Sheet({ open, onClose, title, detail, cross, children }: PropsWithChildren<{ open: boolean; onClose: () => void; title: string; detail?: string; cross?: boolean }>) {
  const t = useTheme();
  const { two } = useLayout();
  const [locked, lock] = useState(false);
  const heading = (
    <View style={{ gap: 2, flexShrink: 1 }}>
      <T v="heading" header>{title}</T>
      {detail && <T v="small">{detail}</T>}
    </View>
  );
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={[styles.fill, { justifyContent: two ? 'center' : 'flex-end' }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.65)' }]} />
        <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.safe}>
          {/* Scrolls when it can't fit, as on a phone held sideways or with large text. */}
          <View style={[styles.sheet, { backgroundColor: t.card, borderColor: t.line }]}>
            {cross && (
              <View style={styles.top}>
                {heading}
                <IconButton round icon="close" label="Close" onPress={onClose} />
              </View>
            )}
            <ScrollView bounces={false} scrollEnabled={!locked} style={styles.scroll} contentContainerStyle={[styles.inside, cross && { paddingTop: 0 }]}>
              {!cross && heading}
              <ScrollLock value={{ locked, lock }}>{children}</ScrollLock>
            </ScrollView>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/** One choice in a sheet. `on` marks the current one with a tick. */
export function SheetRow({ icon, title, detail, on, onPress, first }: { icon: IconName; title: string; detail?: string; on?: boolean; onPress: () => void; first?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={on === undefined ? undefined : { selected: on }} onPress={onPress} style={({ pressed }) => [styles.row, { borderColor: t.line, borderTopWidth: first ? 0 : 1, opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.icon, { backgroundColor: on ? t.accent : t.tint }]}>
        <Icon name={icon} size={22} color={on ? t.onAccent : t.ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="strong" style={{ fontSize: 16, lineHeight: 22 }}>{title}</T>
        {detail && <T v="small">{detail}</T>}
      </View>
      <Icon name={on ? 'check' : 'chevron'} size={18} color={on ? t.ink : t.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  safe: { width: '100%', maxWidth: 520, maxHeight: '100%', alignSelf: 'center', padding: 10 },
  sheet: { borderRadius: 32, borderWidth: 1, flexShrink: 1, overflow: 'hidden' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingLeft: 18, paddingRight: 12, paddingTop: 12, paddingBottom: 8 },
  inside: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 10 },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
