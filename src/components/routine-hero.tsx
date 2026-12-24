import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CARD_COLORS, CARD_INK, CARD_PILL, ON_CARD_PILL } from '@/lib/card-colors';
import { useLayout } from '@/lib/hooks';
import { Icon, type IconName } from './icon';
import { IconButton, T } from './ui';

/** The coloured top of a routine's page, out to the edges, with its own back button. `actions` sit across from it. */
export function RoutineHero({ color, actions, fallback, children }: PropsWithChildren<{ color: number; actions?: ReactNode; fallback: '/ready' | '/routines' }>) {
  const { two } = useLayout();
  // Only while this page is in front, because pages opened on top of it are dark.
  const focused = useIsFocused();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.hero, { backgroundColor: CARD_COLORS[color].fill }]}>
      {focused && <StatusBar style="dark" />}
      <View style={[styles.inner, { paddingHorizontal: two ? 28 : 20 }]}>
        <View style={styles.bar}>
          {/* A page opened from a link has nothing behind it. */}
          <IconButton onCard icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))} />
          <View style={{ flexDirection: 'row', gap: 10 }}>{actions}</View>
        </View>
        {children}
      </View>
    </SafeAreaView>
  );
}

/** Words on a coloured card. */
export function CardText({ children, size = 15, strong, lines }: PropsWithChildren<{ size?: number; strong?: boolean; lines?: number }>) {
  return <T numberOfLines={lines} style={{ color: CARD_INK, fontSize: size, lineHeight: Math.round(size * 1.35), fontWeight: strong ? '600' : '500' }}>{children}</T>;
}

export function LevelPill({ label, icon }: { label: string; icon?: IconName }) {
  return (
    <View style={styles.pill}>
      {icon && <Icon name={icon} size={13} color={ON_CARD_PILL} />}
      <T v="label" style={{ color: ON_CARD_PILL }}>{label}</T>
    </View>
  );
}

export function HeroFact({ icon, children }: PropsWithChildren<{ icon: IconName }>) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Icon name={icon} size={21} color={CARD_INK} />
      <View style={{ flex: 1 }}><CardText strong>{children}</CardText></View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  inner: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingTop: 10, paddingBottom: 24, gap: 14 },
  bar: { flexDirection: 'row', justifyContent: 'space-between' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, backgroundColor: CARD_PILL },
});
