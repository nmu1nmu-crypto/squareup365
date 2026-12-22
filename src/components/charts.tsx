import { useState, type PropsWithChildren } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { shortDate } from '@/lib/format';
import { useTheme } from '@/lib/theme';
import { Row, T } from './ui';

type Point = { at: number; value: number };

/** One line over time. Tap or drag along it to read a point; the newest shows by default. */
export function TrendChart({ points, format, label, height = 130 }: { points: Point[]; format: (v: number) => string; label: string; height?: number }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (!points.length) return null;

  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = 10;
  const spanX = points[points.length - 1].at - points[0].at || 1;
  const x = (p: Point) => (points.length === 1 ? width / 2 : pad + ((p.at - points[0].at) / spanX) * (width - pad * 2));
  const y = (p: Point) => (high === low ? height / 2 : height - pad - ((p.value - low) / (high - low)) * (height - pad * 2));
  const index = Math.min(picked ?? points.length - 1, points.length - 1);
  const shown = points[index];
  const read = (at: number) => setPicked(points.reduce((best, p, i) => (Math.abs(x(p) - at) < Math.abs(x(points[best]) - at) ? i : best), 0));

  return (
    <View style={{ gap: 8 }}>
      <Row style={{ alignItems: 'baseline' }}>
        <T v="number">{format(shown.value)}</T>
        <T v="small" tone="muted">{shortDate(shown.at)}</T>
      </Row>
      <View
        accessible
        accessibilityLabel={`${label}. ${points.length} entries, from ${format(points[0].value)} to ${format(points[points.length - 1].value)}. Highest ${format(high)}, lowest ${format(low)}.`}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => read(e.nativeEvent.locationX)}
        onResponderMove={(e) => read(e.nativeEvent.locationX)}
        style={{ height }}>
        {width > 0 && (
          <Svg width={width} height={height} pointerEvents="none">
            <Line x1={0} x2={width} y1={height - 1} y2={height - 1} stroke={t.line} strokeWidth={1} />
            <Line x1={x(shown)} x2={x(shown)} y1={0} y2={height} stroke={t.outline} strokeWidth={1} />
            {points.length > 1 && <Path d={points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(p).toFixed(1)}`).join('')} fill="none" stroke={t.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
            <Circle cx={x(shown)} cy={y(shown)} r={5} fill={t.accent} stroke={t.card} strokeWidth={2} />
          </Svg>
        )}
      </View>
      {points.length > 1 && (
        <Row>
          <T v="label" tone="muted">{shortDate(points[0].at)}</T>
          <T v="label" tone="muted">{high === low ? 'No change' : `Low ${format(low)}, high ${format(high)}`}</T>
        </Row>
      )}
    </View>
  );
}

/** Bars over time. Tap one to read it. `summary` writes the line above for the bar being read. */
export function BarChart({ bars, summary, label, height = 110 }: { bars: { key: number; value: number; short: string }[]; summary: (index: number) => string; label: string; height?: number }) {
  const t = useTheme();
  const [picked, setPicked] = useState<number | null>(null);
  const index = Math.min(picked ?? bars.length - 1, bars.length - 1);
  const peak = Math.max(1, ...bars.map((b) => b.value));
  return (
    <View style={{ gap: 8 }}>
      <T v="small">{summary(index)}</T>
      <View accessibilityLabel={label} style={{ flexDirection: 'row', height, gap: 3 }}>
        {bars.map((b, i) => (
          <Pressable key={b.key} accessibilityRole="button" accessibilityLabel={summary(i)} onPress={() => setPicked(i)} style={{ flex: 1, justifyContent: 'flex-end' }}>
            <View style={{ height: b.value ? Math.max(6, (b.value / peak) * height) : 3, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: !b.value ? t.line : i === index ? t.accent : t.outline }} />
          </Pressable>
        ))}
      </View>
      <Row>
        <T v="label" tone="muted">{bars[0].short}</T>
        <T v="label" tone="muted">{bars[bars.length - 1].short}</T>
      </Row>
    </View>
  );
}

/** One bar for each day of a week, with its value above it. */
export function WeekBars({ days, color, label }: { days: { day: string; value: number; text: string }[]; color: string; label: string }) {
  const t = useTheme();
  const peak = Math.max(1, ...days.map((d) => d.value));
  const said = days.filter((d) => d.value).map((d) => `${d.day} ${d.text}`).join(', ');
  return (
    <View accessible accessibilityLabel={`${label}. ${said || 'Nothing logged'}`} style={{ flexDirection: 'row', alignItems: 'flex-end', height: 130, gap: 6 }}>
      {days.map((d) => (
        <View key={d.day} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 5 }}>
          {d.value > 0 && <T v="label" tone="body" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>{d.text}</T>}
          <View style={{ width: '100%', height: d.value ? Math.max(8, (d.value / peak) * 86) : 4, borderRadius: 6, backgroundColor: d.value ? color : t.raised }} />
          <T v="label" tone="muted">{d.day}</T>
        </View>
      ))}
    </View>
  );
}

/** Progress towards a goal. It stays full once you pass the target. */
export function Ring({ done, target, label, size = 84 }: { done: number; target: number; label: string; size?: number }) {
  const t = useTheme();
  const stroke = 8;
  const r = (size - stroke) / 2;
  const around = 2 * Math.PI * r;
  const part = Math.min(1, target ? done / target : 0);
  return (
    <View accessible accessibilityLabel={`${label}: ${done} of ${target} workouts`} style={{ alignItems: 'center', gap: 6 }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.line} strokeWidth={stroke} />
          {part > 0 && <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.accent} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${around * part} ${around}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
        </Svg>
        <T v="number">{done}</T>
        <T v="label" tone="muted" style={{ fontSize: 11, lineHeight: 13 }}>of {target}</T>
      </View>
      <T v="label" tone="body">{label}</T>
    </View>
  );
}

/** A ring of short dashes that fill clockwise. Children sit in the middle. */
export function DashRing({ size, fraction, dashes = 36, stroke = 10, round, color, track, children }: PropsWithChildren<{ size: number; fraction: number; dashes?: number; stroke?: number; round?: boolean; color: string; track: string }>) {
  const r = (size - stroke) / 2 - 1;
  const at = (turn: number) => {
    const a = (turn * 2 - 0.5) * Math.PI;
    return `${(size / 2 + r * Math.cos(a)).toFixed(1)} ${(size / 2 + r * Math.sin(a)).toFixed(1)}`;
  };
  const lit = Math.round(Math.min(1, Math.max(0, fraction)) * dashes);
  const arcs = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => `M${at((from + i + 0.17) / dashes)}A${r} ${r} 0 0 1 ${at((from + i + 0.83) / dashes)}`).join('');
  const line = { fill: 'none', strokeWidth: stroke, strokeLinecap: round ? ('round' as const) : ('butt' as const) };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }} aria-hidden>
        {lit < dashes && <Path d={arcs(lit, dashes)} stroke={track} {...line} />}
        {lit > 0 && <Path d={arcs(0, lit)} stroke={color} {...line} />}
      </Svg>
      {children}
    </View>
  );
}

/** Four numbers in two rows, each in its own colour. */
export function Numbers({ items, when = '' }: { items: [label: string, value: string][]; when?: string }) {
  const t = useTheme();
  return (
    <View style={{ flexGrow: 1, flexBasis: 150, maxWidth: 260, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
      {items.map(([label, value], i) => (
        <View key={label} accessible accessibilityLabel={`${label}${when}: ${value}`} style={{ width: '50%' }}>
          <T v="small" tone="muted">{label}</T>
          <T v="number" numberOfLines={1} style={{ color: t.data[i] }}>{value}</T>
        </View>
      ))}
    </View>
  );
}

/** A row of short dashes, filled from the left. */
export function Dashes({ fraction, count = 20 }: { fraction: number; count?: number }) {
  const t = useTheme();
  const lit = Math.max(1, Math.round(fraction * count));
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: 3 }}>
      {Array.from({ length: count }, (_, i) => <View key={i} style={{ flex: 1, height: 10, borderRadius: 2, backgroundColor: i < lit ? t.accent : t.raised }} />)}
    </View>
  );
}
