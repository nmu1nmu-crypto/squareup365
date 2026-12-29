import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { runAt } from '@/lib/superset';
import { useTheme } from '@/lib/theme';
import { T } from './ui';

/** A row in a list of exercises, with a line down the side that ties a superset together. */
export function Joined({ list, index, children }: { list: readonly { group?: number }[]; index: number; children: ReactNode }) {
  const t = useTheme();
  const run = runAt(list, index);
  if (run.length < 2) return children;
  const first = run[0] === index;
  const last = run[run.length - 1] === index;
  return (
    <View style={styles.row}>
      <View style={[styles.line, { backgroundColor: t.accent }, first && styles.top, last && styles.bottom]} />
      {first && <T v="label" tone="accent" style={styles.label}>Superset of {run.length}</T>}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingLeft: 10 },
  line: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  top: { top: 8, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  bottom: { bottom: 8, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  label: { paddingTop: 8 },
});
