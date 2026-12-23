import { Pressable, StyleSheet, View } from 'react-native';
import { THEMES, type ThemeName } from '@/lib/theme';
import { Icon } from './icon';
import { T } from './ui';

/** The colour themes to pick from, three to a row with names, or all in one row. */
export function Swatches({ value, onChange, row }: { value: ThemeName; onChange: (t: ThemeName) => void; row?: boolean }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Colour" style={styles.grid}>
      {Object.values(THEMES).map((c) => {
        const on = c.name === value;
        return (
          <Pressable key={c.name} accessibilityRole="radio" accessibilityLabel={c.label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(c.name)} style={row ? { flex: 1, alignItems: 'center' } : styles.item}>
            <View style={[styles.ring, { borderColor: on ? c.ink : 'transparent' }]}>
              <View style={[styles.swatch, row && { width: 40, height: 40, borderRadius: 14 }, { backgroundColor: c.accent }]}>{on && <Icon name="check" color={c.onAccent} />}</View>
            </View>
            {!row && <T v="label" tone={on ? 'text' : 'body'} style={{ fontSize: 13 }}>{c.label}</T>}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  item: { width: '33.33%', alignItems: 'center', gap: 6 },
  ring: { padding: 3, borderWidth: 2, borderRadius: 22 },
  swatch: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
