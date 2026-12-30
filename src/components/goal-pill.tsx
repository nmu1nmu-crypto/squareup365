import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { aimOf, aimTitle, isDue, madeSummary, progressLine, showCount, standing } from '@/lib/ask';
import type { Aim } from '@/lib/ask-types';
import { shortDate } from '@/lib/format';
import { useReducedMotion } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { Icon } from './icon';
import { Button, IconButton, Row, T } from './ui';

const EDGE = 16;

/** The goal, in reach at the top of Routines. It opens a summary that unrolls below it, and that leads to the whole goal. */
export function GoalPill({ now }: { now: number }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const aims = useStore((s) => s.aims);
  const aim = aims.find((a) => isDue(a, now)) ?? aims[0];
  const due = !!aim && isDue(aim, now);
  const pill = useRef<ComponentRef<typeof View>>(null);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const open = () => pill.current?.measureInWindow((x, y, w, h) => setAt({ top: y + h + 8, right: x + w }));
  return (
    <>
      <Pressable
        ref={pill}
        accessibilityRole="button"
        accessibilityState={{ expanded: !!at }}
        accessibilityLabel={due ? 'My goal, time to check in' : 'My goal'}
        onPress={open}
        style={({ pressed }) => [styles.pill, { backgroundColor: t.tint, borderColor: t.outline, opacity: pressed ? 0.8 : 1 }]}>
        {width >= 430 && <Icon name="target" size={18} color={t.ink} />}
        <T v="strong" numberOfLines={1} style={{ fontSize: 14 }}>My goal</T>
        {due && <View style={[styles.dot, { backgroundColor: t.accent, borderColor: t.bg }]} />}
      </Pressable>
      {at && <Unrolled at={at} onClosed={() => setAt(null)}>{(close) => <Summary aim={aim} due={due} more={aims.length > 1} close={close} />}</Unrolled>}
    </>
  );
}

/** A window that grows downwards from what opened it, and rolls back up when it closes. */
function Unrolled({ at, onClosed, children }: { at: { top: number; right: number }; onClosed: () => void; children: (close: (then?: () => void) => void) => React.ReactNode }) {
  const t = useTheme();
  const window = useWindowDimensions();
  const [tall, setTall] = useState(0);
  const [grown] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  const width = Math.min(420, window.width - EDGE * 2);
  const left = Math.min(Math.max(EDGE, at.right - width), window.width - EDGE - width);
  const most = Math.max(200, window.height - at.top - 24);
  const height = Math.min(tall, most);

  useEffect(() => {
    if (height) Animated.timing(grown, { toValue: 1, duration: reduced ? 0 : 280, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [height, grown, reduced]);

  const close = (then?: () => void) => {
    // Another page is about to cover this, so there is nothing to watch roll up.
    if (then) {
      onClosed();
      return then();
    }
    Animated.timing(grown, { toValue: 0, duration: reduced ? 0 : 180, easing: Easing.in(Easing.cubic), useNativeDriver: false }).start(onClosed);
  };

  return (
    <Modal visible transparent statusBarTranslucent animationType="none" onRequestClose={() => close()} supportedOrientations={['portrait', 'landscape']}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)', opacity: grown }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => close()} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View accessibilityViewIsModal style={[styles.window, { top: at.top, left, width, backgroundColor: t.card, borderColor: t.outline, opacity: grown.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }), height: grown.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }]}>
        <ScrollView bounces={false} style={{ height: height || most }} contentContainerStyle={{ flexGrow: 0 }}>
          <View onLayout={(e) => setTall(Math.ceil(e.nativeEvent.layout.height) + 2)} style={styles.inside}>{children(close)}</View>
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

function Summary({ aim, due, more, close }: { aim?: Aim; due: boolean; more: boolean; close: (then?: () => void) => void }) {
  const t = useTheme();
  const unit = useStore((s) => s.profile!.unit);
  const go = (href: Href) => close(() => router.push(href));
  const head = (title: string) => (
    <Row>
      <T v="heading" header style={{ flex: 1 }}>{title}</T>
      <IconButton icon="close" label="Close" onPress={() => close()} />
    </Row>
  );
  if (!aim)
    return (
      <>
        {head('What’s your goal?')}
        <T>Find a routine that fits it, or check the ones you have.</T>
        <Button icon="target" label="Pick a goal" onPress={() => go('/ask-ai')} />
      </>
    );

  const { measure } = aimOf(aim.kind);
  const { now, way } = standing(aim);
  const numbers = measure && now !== undefined ? [['Now', now], ...(aim.target === undefined ? [] : [['Target', aim.target]])] as [string, number][] : [];
  const progress = progressLine(aim, unit);
  const changes = aim.review && madeSummary(aim.review.changes);
  return (
    <>
      {head(aimTitle(aim))}
      {numbers.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {numbers.map(([label, v]) => (
            <View key={label} style={[styles.number, { backgroundColor: t.raised }]}>
              <T v="small" tone="muted">{label}</T>
              <T v="title" style={{ fontSize: 26, lineHeight: 32 }}>{showCount(measure!, v, unit)}</T>
            </View>
          ))}
        </View>
      )}
      {way !== undefined && aim.checks.length > 0 && (
        <View accessibilityRole="progressbar" accessibilityLabel="Towards your target" accessibilityValue={{ min: 0, max: 100, now: Math.round(way * 100) }} style={[styles.track, { backgroundColor: t.raised }]}>
          <View style={{ width: `${way * 100}%`, height: '100%', borderRadius: 4, backgroundColor: t.accent }} />
        </View>
      )}
      {progress && <T v="small">{progress}</T>}
      <Line icon={aim.review?.changes.some((c) => c.used) ? 'check' : 'ai'} text={changes ?? (aim.review ? 'Your routines were checked, with nothing to change.' : 'Your routines haven’t been checked against this goal yet.')} />
      <Line icon="calendar" text={due ? 'Time to check in.' : `Next check on ${shortDate(aim.checkAt)}.`} />
      <Button label={due ? 'Check in now' : 'Open full goal'} onPress={() => go({ pathname: '/ask-ai/[id]', params: { id: aim.id } })} />
      {more && <Button kind="quiet" label="See all my goals" onPress={() => go('/ask-ai')} />}
    </>
  );
}

function Line({ icon, text }: { icon: 'check' | 'ai' | 'calendar'; text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ marginTop: 2 }}><Icon name={icon} size={18} color={t.ink} /></View>
      <T style={{ flex: 1 }}>{text}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { position: 'absolute', top: -1, right: 2, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  window: { position: 'absolute', borderRadius: 28, borderWidth: 1, overflow: 'hidden' },
  inside: { padding: 18, gap: 12 },
  number: { flex: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
});
