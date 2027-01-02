import { useFocusEffect, useScrollToTop } from 'expo-router';
import { Children, createContext, use, useCallback, useMemo, useRef, useState, type ComponentRef, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type TextInputProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAndroidKeyboard, useLayout, useMenuSpace } from '@/lib/hooks';
import { type Host, pageScroll } from '@/lib/page-scroll';
import { useTheme } from '@/lib/theme';
import { Glow } from './glow';
import { Icon, type IconName } from './icon';

// No font is named, so text uses the device’s own. On Apple devices that is San Francisco, which may not be used elsewhere.
const VARIANTS = {
  hero: { fontWeight: '600', fontSize: 52, lineHeight: 56, letterSpacing: -0.5 },
  title: { fontWeight: '600', fontSize: 30, lineHeight: 36, letterSpacing: -0.3 },
  heading: { fontWeight: '600', fontSize: 21, lineHeight: 26 },
  number: { fontWeight: '600', fontSize: 22, lineHeight: 28 },
  strong: { fontWeight: '600', fontSize: 15, lineHeight: 21 },
  body: { fontSize: 15, lineHeight: 22 },
  small: { fontSize: 13, lineHeight: 19 },
  label: { fontWeight: '600', fontSize: 12, lineHeight: 16 },
} satisfies Record<string, TextStyle>;

/** Points added to every text size on a page, for one that should read a little larger. */
export const TextStep = createContext(0);

function useType(v: keyof typeof VARIANTS, fontSize = VARIANTS[v].fontSize) {
  const step = use(TextStep);
  return { ...VARIANTS[v], fontSize: fontSize + step, lineHeight: VARIANTS[v].lineHeight + step };
}

type Tone = 'text' | 'body' | 'muted' | 'accent' | 'soft' | 'onAccent' | 'danger';

export function T({ v = 'body', tone, style, children, header, ...rest }: PropsWithChildren<{ v?: keyof typeof VARIANTS; tone?: Tone; style?: StyleProp<TextStyle>; header?: boolean; numberOfLines?: number; maxFontSizeMultiplier?: number }>) {
  const t = useTheme();
  const key = tone ?? (v === 'body' || v === 'small' ? 'body' : 'text');
  const color = t[key === 'accent' ? 'ink' : key];
  const type = useType(v);
  return (
    <Text {...rest} accessibilityRole={header ? 'header' : undefined} style={[type, { color }, style]}>
      {children}
    </Text>
  );
}

export function Card({ children, style, tinted }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; tinted?: boolean }>) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: tinted ? t.tint : t.card, borderColor: tinted ? t.outline : t.line }, style]}>{children}</View>;
}

/** `spoken` is what a screen reader says when the label is too short to make sense on its own. */
export function Button({ ref, label, spoken, onPress, icon, kind = 'primary', disabled, style, color: fill, onColor }: { ref?: Ref<Host>; label: string; spoken?: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'quiet' | 'danger'; disabled?: boolean; style?: StyleProp<ViewStyle>; color?: string; onColor?: string }) {
  const t = useTheme();
  const color = kind === 'primary' ? (onColor ?? t.onAccent) : kind === 'danger' ? t.danger : t.text;
  const type = useType('strong');
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: kind === 'primary' ? (fill ?? t.accent) : t.raised, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      {icon && <Icon name={icon} size={18} color={color} />}
      <Text style={[type, { color, textAlign: 'center' }]}>{label}</Text>
    </Pressable>
  );
}

/** `round` is for buttons over a figure. */
export function IconButton({ ref, icon, label, onPress, active, disabled, round }: { ref?: Ref<Host>; icon: IconName; label: string; onPress: () => void; active?: boolean; disabled?: boolean; round?: boolean }) {
  const t = useTheme();
  return (
    <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.iconButton, { backgroundColor: active ? t.tint : t.raised, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 }, round && { borderRadius: 23 }]}>
      <Icon name={icon} size={20} color={active ? t.accent : round ? t.text : t.body} />
    </Pressable>
  );
}

/** The round buttons beside a tab's title. */
export function RoundButton({ ref, icon, label, onPress, primary }: { ref?: Ref<Host>; icon: IconName; label: string; onPress: () => void; primary?: boolean }) {
  const t = useTheme();
  return (
    <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.round, { backgroundColor: primary ? t.accent : t.raised, opacity: pressed ? 0.8 : 1 }]}>
      <Icon name={icon} size={24} color={primary ? t.onAccent : t.text} />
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

/** `tight` lets longer words take more room, for five options on a phone, and wraps when they don't fit. */
export function Segmented<V extends string | number>({ options, value, onChange, label, tight }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; label: string; tight?: boolean }) {
  const t = useTheme();
  const type = useType('strong', tight ? 13 : 14);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, { backgroundColor: t.card, borderColor: t.line }, tight && { gap: 0, flexWrap: 'wrap' }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(o.value)} style={[styles.segment, tight && { flexBasis: 'auto', flexShrink: 0, paddingHorizontal: 4 }, on && { backgroundColor: t.accent }]}>
            <Text style={[type, { color: on ? t.onAccent : t.body }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Buttons that can each be on or off, wrapping onto new lines. */
export function Picks<V extends string | number>({ options, chosen, onToggle, label }: { options: { value: V; label: string }[]; chosen: readonly V[]; onToggle: (v: V) => void; label: string }) {
  const t = useTheme();
  return (
    <View accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = chosen.includes(o.value);
        return (
          <Pressable key={o.value} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onToggle(o.value)} style={[styles.pick, { backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.line }]}>
            <Text style={[VARIANTS.strong, { fontSize: 14, color: on ? t.onAccent : t.body }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Switchy({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const t = useTheme();
  // On Apple devices a switch sits at the top of its row unless told otherwise.
  return <Switch style={{ alignSelf: 'center' }} accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: t.accent, false: t.raised }} thumbColor={value ? t.onAccent : t.body} {...(Platform.OS === 'web' && { activeThumbColor: t.onAccent })} />;
}

/** A number with minus and plus buttons. */
export function Stepper({ value, onChange, min, max, step = 1, label, suffix = '', style }: { style?: StyleProp<ViewStyle>; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; label: string; suffix?: string }) {
  const t = useTheme();
  const move = (by: number) => onChange(Math.min(max, Math.max(min, value + by)));
  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => move(e.nativeEvent.actionName === 'increment' ? step : -step)} style={[styles.stepper, { backgroundColor: t.inset, borderColor: t.line }, style]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Less ${label}`} disabled={value <= min} onPress={() => move(-step)} style={[styles.stepButton, { opacity: value <= min ? 0.35 : 1 }]}>
        <Icon name="minus" size={18} color={t.body} />
      </Pressable>
      <T v="strong" style={{ minWidth: 30, textAlign: 'center' }}>{value}{suffix}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`More ${label}`} disabled={value >= max} onPress={() => move(step)} style={[styles.stepButton, { opacity: value >= max ? 0.35 : 1 }]}>
        <Icon name="plus" size={18} color={t.body} />
      </Pressable>
    </View>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const t = useTheme();
  return <TextInput accessibilityLabel={label} placeholderTextColor={t.muted} {...props} style={[styles.field, { color: t.text, backgroundColor: t.inset, borderColor: t.line }, props.multiline && { minHeight: 100, height: undefined, paddingVertical: 12, textAlignVertical: 'top' }, style]} />;
}

/** A row that opens another screen. `onAccent` is for a row on a card filled with the accent colour. */
export function LinkRow({ icon, title, detail, value, onPress, onAccent }: { icon?: IconName; title: string; detail?: string; value?: string; onPress: () => void; onAccent?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6, opacity: pressed ? 0.7 : 1 })}>
      {icon && <Icon name={icon} size={20} color={onAccent ? t.onAccent : t.accent} />}
      <View style={{ flex: 1 }}>
        <T v="strong" tone={onAccent ? 'onAccent' : undefined}>{title}</T>
        {detail && <T v="small" tone={onAccent ? 'onAccent' : 'muted'}>{detail}</T>}
      </View>
      {value && <T v="small" tone={onAccent ? 'onAccent' : 'muted'}>{value}</T>}
      <Icon name="chevron" size={18} color={onAccent ? t.onAccent : t.muted} />
    </Pressable>
  );
}

/** Room at the end of a page for its floating button. */
const FLOAT_SPACE = 66;

/** Lets something on the page hold it still, as while dragging a row. */
export const ScrollLock = createContext<{ locked: boolean; lock: (on: boolean) => void }>({ locked: false, lock: () => {} });

/**
 * Page scaffold. `tab` screens have no header, so they clear the status bar themselves and carry the
 * glow. `footer` is a bar with a line above it; `panel` draws its own background. `float` is one button that
 * stays put above the menu. `header` is a page's own title and buttons, which stay in view above everything that scrolls. `fill` stretches a short page down to the menu. On a page with no menu it stretches to the bottom, and that page must hide its header, because iOS lays the page out behind it. `hero` fills the top of a page that hides its header, out to the edges, and its `bar` of buttons stays in view over it. `tight` closes up the gaps on a page that has a lot to show at once. Left and
 * right insets matter on iPhone Duo, where the system bars can sit on the side of the screen.
 */
export function Screen({ children, tab, header, footer, panel, float, hero, fill, tight, keep }: PropsWithChildren<{ /** Stays in view while the rest scrolls: above it, or beside it where there are two columns. It can grow until only `leave` points are left for the rest. Null when there is nothing to keep just now. */ keep?: { content: ReactNode; leave: number } | null; tab?: boolean; tight?: boolean; fill?: boolean; header?: ReactNode; footer?: ReactNode; panel?: ReactNode; float?: ReactNode; hero?: { color: string; content: ReactNode; bar: ReactNode } }>) {
  const t = useTheme();
  const { two, wide } = useLayout();
  const menu = useMenuSpace() + (float ? FLOAT_SPACE : 0);
  const under = useMenuSpace();
  const { top } = useSafeAreaInsets();
  const ios = Platform.OS === 'ios';
  // Tapping the tab you're on goes back to the top.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scroll);
  const [locked, lock] = useState(false);
  const scrolling = useMemo(() => ({ locked, lock }), [locked]);
  // The top of the page looks plain until something has gone under it.
  const [moved, setMoved] = useState(false);
  const pinned = !!header || !!hero;
  // Lets the practice tour bring what it talks about into view.
  const down = useRef(0);
  useFocusEffect(useCallback(() => {
    const by = (points: number | 'top') => scroll.current?.scrollTo({ y: points === 'top' ? 0 : down.current + points, animated: false });
    pageScroll.by = by;
    return () => {
      if (pageScroll.by === by) pageScroll.by = null;
    };
  }, []));
  const edge = two ? 28 : tight ? 16 : 20;
  const typing = useAndroidKeyboard();
  const [room, setRoom] = useState(0);
  const beside = !!keep && two;
  const body = (
    <ScrollView ref={scroll} onScroll={pinned ? (e) => { down.current = e.nativeEvent.contentOffset.y; setMoved(down.current > 2); } : undefined} scrollEventThrottle={32} scrollEnabled={!locked} scrollIndicatorInsets={{ bottom: tab && !footer && !panel ? menu : 0 }} contentInsetAdjustmentBehavior={tab || hero || fill ? 'never' : 'automatic'} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets contentContainerStyle={fill && { flexGrow: 1 }}>
      {tab && !header && <Glow />}
      {hero?.content}
      <SafeAreaView edges={beside ? ['right'] : header ? (tab ? ['left', 'right'] : ['left', 'right', 'bottom']) : tab ? ['top', 'left', 'right'] : fill ? ['top', 'left', 'right', 'bottom'] : ios ? ['left', 'right'] : footer ? ['left', 'right'] : ['left', 'right', 'bottom']} style={[styles.page, { paddingHorizontal: edge }, tab && !footer && !panel && { paddingBottom: 32 + menu }, fill && { flexGrow: 1, paddingBottom: (tab && menu) || 20 }, fill && !tab && { paddingTop: 10 }, tight && { paddingTop: 8, paddingBottom: 12, gap: 8 }, !!header && { paddingTop: tight ? 0 : 8 }, beside && { paddingLeft: 12 }, !!keep && !two && { paddingTop: 8 }]}>
        <ScrollLock value={scrolling}>{children}</ScrollLock>
      </SafeAreaView>
    </ScrollView>
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {/* The light stays behind a title that stays put, so the title never needs a background of its own. */}
      {tab && !!header && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}><Glow /></View>}
      {header && (
        <SafeAreaView edges={['top', 'left', 'right']} style={{ borderBottomWidth: 1, borderColor: moved && (!keep || two) ? t.line : 'transparent' }}>
          <View style={[styles.header, { paddingHorizontal: edge }, !tab && { paddingTop: 10 }, tight && { paddingTop: 8, paddingBottom: 7, gap: 8 }]}>{header}</View>
        </SafeAreaView>
      )}
      {keep === undefined ? body : (
        <View onLayout={(e) => setRoom(e.nativeEvent.layout.height)} style={[styles.kept, beside && { flexDirection: 'row' }]}>
          {keep && (
            <SafeAreaView edges={two ? ['left'] : ['left', 'right']} style={[{ paddingLeft: edge, paddingRight: two ? 12 : edge }, two ? { flexGrow: wide ? 1 : 1.7, flexBasis: edge + 12, paddingBottom: 12 } : { borderBottomWidth: 1, borderColor: moved ? t.line : 'transparent' }, !two && room > 0 && { maxHeight: room - (typing ? 0 : keep.leave) }]}>
              {keep.content}
            </SafeAreaView>
          )}
          {beside ? <View style={{ flexGrow: 1, flexBasis: edge + 12 }}>{body}</View> : body}
        </View>
      )}
      {/* Keeps the clock on the card's colour once the hero has scrolled away, and then the buttons too. */}
      {hero && (
        <View pointerEvents="box-none" style={[styles.strip, moved && { backgroundColor: hero.color, borderColor: t.line }]}>
          <View pointerEvents="none" style={{ height: top, backgroundColor: hero.color }} />
          <SafeAreaView pointerEvents="box-none" edges={['left', 'right']}>{hero.bar}</SafeAreaView>
        </View>
      )}
      {float && <View pointerEvents="box-none" style={[styles.float, { bottom: under || 16 }]}>{float}</View>}
      {footer && (
        <SafeAreaView edges={['left', 'right', 'bottom']} style={{ borderTopWidth: 1, borderColor: t.line, backgroundColor: t.bg }}>
          <View style={styles.footer}>{footer}</View>
        </SafeAreaView>
      )}
      {panel}
    </View>
  );
}

/**
 * Two columns when there is room, otherwise one. They are equal, so the gap sits on the fold of an open
 * foldable, unless `lead` gives the first one extra room on windows too narrow to share evenly.
 */
export function Columns({ children, lead, tight, single }: PropsWithChildren<{ lead?: boolean; tight?: boolean; /** One column even when there is room, as the other is kept in view by the page. */ single?: boolean }>) {
  const { two: room, wide } = useLayout();
  const two = room && !single;
  return (
    <View style={{ flexDirection: two ? 'row' : 'column', gap: two ? 24 : tight ? 8 : 16, alignItems: two ? 'flex-start' : 'stretch' }}>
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

export function Bar({ fraction, color, track, height = 8 }: { fraction: number; color?: string; track?: string; height?: number }) {
  const t = useTheme();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track ?? t.line, overflow: 'hidden' }}>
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
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  segmented: { flexDirection: 'row', gap: 4, borderRadius: 16, borderWidth: 1, padding: 4 },
  segment: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  pick: { minHeight: 44, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1 },
  stepButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  field: { height: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
  strip: { position: 'absolute', top: 0, left: 0, right: 0, borderBottomWidth: 1, borderColor: 'transparent' },
  header: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingTop: 20, paddingBottom: 7, gap: 16 },
  float: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: 14 },
  page: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingTop: 20, paddingBottom: 32, gap: 16 },
  kept: { flex: 1, width: '100%', maxWidth: 1240, alignSelf: 'center' },
  footer: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
});
