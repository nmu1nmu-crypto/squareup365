import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { spot, spotAt } from '@/lib/practice';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { Icon } from './icon';
import { RoundButton, T } from './ui';

const VIEWS = [
  { title: 'Plan by day', bySession: false, options: [{ label: 'One day', all: false }, { label: 'Whole week', all: true }] },
  { title: 'Plan by session', bySession: true, options: [{ label: 'Next session', all: false }, { label: 'All sessions', all: true }] },
];
const WIDTH = 262;

/** The list button on Today, with a small menu under it to go by day or by session. */
export function ViewMenu({ bySession, all, onPick }: { bySession: boolean; all: boolean; onPick: (bySession: boolean, all: boolean) => void }) {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const close = () => setAt(null);
  // Lined up with the … button to the right of it.
  const open = () => {
    useStore.setState({ viewTipSeen: true });
    spotAt('view')?.measureInWindow((x, y, w, h) => setAt({ top: y + h + 8, right: Math.max(12, width - x - w - 54) }));
  };
  return (
    <>
      <View ref={spot('view')} collapsable={false}><RoundButton icon="list" label="Change the view" onPress={open} /></View>
      <Modal visible={!!at} transparent animationType="fade" onRequestClose={close} supportedOrientations={['portrait', 'landscape']}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
        {at && (
          <View style={[styles.menu, { top: at.top, right: at.right, maxHeight: height - at.top - 12, backgroundColor: t.card, borderColor: t.line }]}>
            <ScrollView bounces={false} contentContainerStyle={{ padding: 8 }}>
              {VIEWS.map((g) => (
                <View key={g.title} style={{ paddingTop: 6 }}>
                  <T v="small" tone="muted" style={styles.group}>{g.title}</T>
                  {g.options.map((o) => {
                    const on = g.bySession === bySession && o.all === all;
                    return (
                      <Pressable key={o.label} accessibilityRole="button" accessibilityState={{ selected: on }} aria-selected={on} onPress={() => { close(); onPick(g.bySession, o.all); }} style={({ pressed }) => [styles.option, { backgroundColor: on ? t.raised : 'transparent', opacity: pressed ? 0.7 : 1 }]}>
                        <T v="strong" style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{o.label}</T>
                        {on && <Icon name="check" size={20} color={t.ink} />}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
              <View style={[styles.note, { borderColor: t.line }]}><T v="small">Same routines either way. Sessions have no set day, so none are missed.</T></View>
            </ScrollView>
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  menu: { position: 'absolute', width: WIDTH, borderRadius: 24, borderWidth: 1, overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' },
  group: { paddingHorizontal: 14, paddingBottom: 4 },
  option: { minHeight: 48, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  note: { marginTop: 8, borderTopWidth: 1, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 },
});
