import type { Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { Host } from '@/lib/page-scroll';
import { useTheme } from '@/lib/theme';
import { Icon } from './icon';

/** The search field used everywhere, outlined in the app's colour so it stands out, with an x to empty it. */
export function SearchBox({ ref, label, placeholder, value, onChange, inset }: { ref?: Ref<Host>; label: string; placeholder: string; value: string; onChange: (v: string) => void; inset?: boolean }) {
  const t = useTheme();
  return (
    <View ref={ref} collapsable={false} style={[styles.box, { backgroundColor: inset ? t.inset : t.card, borderColor: t.outline }]}>
      <Icon name="search" size={18} color={t.muted} />
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.muted} autoCorrect={false} autoCapitalize="none" returnKeyType="search" style={[styles.input, { color: t.text }]} />
      {value !== '' && (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onChange('')} style={styles.clear}>
          <Icon name="close" size={16} color={t.muted} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, borderRadius: 16, borderWidth: 1, paddingLeft: 14 },
  input: { flex: 1, height: 48, fontSize: 16, minWidth: 0 },
  clear: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
});
