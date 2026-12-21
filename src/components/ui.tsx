import { Children, type PropsWithChildren, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLayout } from '@/lib/hooks';
import { FONT, useTheme } from '@/lib/theme';
import { Icon, type IconName } from './icon';

const VARIANTS = {
  hero: { fontFamily: FONT.display, fontSize: 52, lineHeight: 56, letterSpacing: -1 },
  title: { fontFamily: FONT.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  heading: { fontFamily: FONT.display, fontSize: 21, lineHeight: 26 },
  number: { fontFamily: FONT.displayMedium, fontSize: 22, lineHeight: 28 },
  strong: { fontFamily: FONT.semi, fontSize: 15, lineHeight: 21 },
  body: { fontFamily: FONT.body, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: FONT.body, fontSize: 13, lineHeight: 19 },
  label: { fontFamily: FONT.semi, fontSize: 12, lineHeight: 16 },
} satisfies Record<string, TextStyle>;

type Tone = 'text' | 'body' | 'muted' | 'accent' | 'soft' | 'onAccent' | 'danger';

export function T({ v = 'body', tone, style, children, header, ...rest }: PropsWithChildren<{ v?: keyof typeof VARIANTS; tone?: Tone; style?: StyleProp<TextStyle>; header?: boolean; numberOfLines?: number }>) {
  const t = useTheme();
  const color = t[tone ?? (v === 'body' || v === 'small' ? 'body' : 'text')];
  return (
    <Text {...rest} accessibilityRole={header ? 'header' : undefined} style={[VARIANTS[v], { color }, style]}>
      {children}
    </Text>
  );
}

export function Card({ children, style, tinted }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; tinted?: boolean }>) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: tinted ? t.tint : t.card, borderColor: tinted ? t.outline : t.line }, style]}>{children}</View>;
}

export function Button({ label, onPress, icon, kind = 'primary', disabled, style }: { label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'quiet' | 'danger'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const color = kind === 'primary' ? t.onAccent : kind === 'danger' ? t.danger : t.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: kind === 'primary' ? t.accent : t.raised, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      {icon && <Icon name={icon} size={18} color={color} />}
      <Text style={[VARIANTS.strong, { color, textAlign: 'center' }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, active }: { icon: IconName; label: string; onPress: () => void; active?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.iconButton, { backgroundColor: active ? t.tint : t.raised, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={20} color={active ? t.accent : t.body} />
    </Pressable>
  );
}

export function Chip({ label }: { label: string }) {
  const t = useTheme();
  return (
    <View style={[styles.chip, { backgroundColor: t.tint }]}>
      <T v="label" tone="soft">{label}</T>
    </View>
  );
}

export function Segmented<V extends string | number>({ options, value, onChange, label }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; label: string }) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, { backgroundColor: t.card, borderColor: t.line }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(o.value)} style={[styles.segment, on && { backgroundColor: t.accent }]}>
            <Text style={[VARIANTS.strong, { fontSize: 14, color: on ? t.onAccent : t.body }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Page scaffold. `tab` screens have no header, so they clear the status bar themselves. Left and
 * right insets matter on iPhone Duo, where the system bars can sit on the side of the screen.
 */
export function Screen({ children, tab, footer }: PropsWithChildren<{ tab?: boolean; footer?: ReactNode }>) {
  const t = useTheme();
  const { two } = useLayout();
  const ios = Platform.OS === 'ios';
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
        <SafeAreaView edges={ios ? ['left', 'right'] : tab ? ['top', 'left', 'right'] : footer ? ['left', 'right'] : ['left', 'right', 'bottom']} style={[styles.page, { paddingHorizontal: two ? 28 : 20 }]}>
          {children}
        </SafeAreaView>
      </ScrollView>
      {footer && (
        <SafeAreaView edges={['left', 'right', 'bottom']} style={{ borderTopWidth: 1, borderColor: t.line, backgroundColor: t.bg }}>
          <View style={styles.footer}>{footer}</View>
        </SafeAreaView>
      )}
    </View>
  );
}

/**
 * Two columns when there is room, otherwise one. They are equal, so the gap sits on the fold of an open
 * foldable, unless `lead` gives the first one extra room on windows too narrow to share evenly.
 */
export function Columns({ children, lead }: PropsWithChildren<{ lead?: boolean }>) {
  const { two, wide } = useLayout();
  return (
    <View style={{ flexDirection: two ? 'row' : 'column', gap: two ? 24 : 16, alignItems: two ? 'flex-start' : 'stretch' }}>
      {Children.toArray(children).map((child, i) => (
        <View key={i} style={[{ gap: 16 }, two && { flex: lead && !wide && i === 0 ? 1.7 : 1, minWidth: 0 }]}>
          {child}
        </View>
      ))}
    </View>
  );
}

export function Row({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Bar({ fraction, color, height = 8 }: { fraction: number; color?: string; height?: number }) {
  const t = useTheme();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: t.line, overflow: 'hidden' }}>
      <View style={{ height, borderRadius: height / 2, width: `${Math.min(1, Math.max(0, fraction)) * 100}%`, backgroundColor: color ?? t.accent }} />
    </View>
  );
}

export function Confirm({ open, title, message, action, onConfirm, onClose }: { open: boolean; title: string; message: string; action: string; onConfirm: () => void; onClose: () => void }) {
  const t = useTheme();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={styles.scrim}>
        <Card style={{ width: '100%', maxWidth: 380, backgroundColor: t.card, padding: 22 }}>
          <T v="heading" header>{title}</T>
          <T>{message}</T>
          <Row style={{ marginTop: 6 }}>
            <Button kind="quiet" label="Cancel" onPress={onClose} style={{ flex: 1 }} />
            <Button kind="danger" label={action} onPress={() => { onClose(); onConfirm(); }} style={{ flex: 1 }} />
          </Row>
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, padding: 18, gap: 12 },
  button: { minHeight: 52, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  iconButton: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  segmented: { flexDirection: 'row', gap: 4, borderRadius: 16, borderWidth: 1, padding: 4 },
  segment: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  page: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingTop: 20, paddingBottom: 32, gap: 16 },
  footer: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
});
