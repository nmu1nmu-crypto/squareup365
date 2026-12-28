import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/lib/theme';

/** Fill for one part of the logo, a little lighter at the top. Goes inside the `Svg` that uses it. */
function Shade({ from, to, y1, y2 }: { from: string; to: string; y1: number; y2: number }) {
  return (
    <Defs>
      <LinearGradient id={shadeId(from, to)} gradientUnits="userSpaceOnUse" x1={0} y1={y1} x2={0} y2={y2}>
        <Stop offset="0" stopColor={from} />
        <Stop offset="1" stopColor={to} />
      </LinearGradient>
    </Defs>
  );
}
// Named after its colours, because on the web every drawing on the page shares one set of names.
const shadeId = (from: string, to: string) => `logo-${from}-${to}`.replace(/#/g, '');

const TOP = '#FFFFFF';
const BASE = '#D9DEE6';

/** The right-hand weights, tall and flat on the inside and curving down to a shorter outer face. */
const WEIGHTS = 'M74.9 16.9H77.8Q81.5 16.9 82.6 23.9Q83.2 34 82.6 44.1Q81.5 51.1 77.8 51.1H74.9ZM87.9 24.9H89.2Q90.9 24.9 91.4 28.4Q91.7 34 91.4 39.6Q90.9 43.1 89.2 43.1H87.9Z';

/** The logo's barbell: two curved weights on each end of a bar that swells in the middle. One flat colour, or shaded to match the theme. */
export function Barbell({ color }: { color?: string }) {
  const t = useTheme();
  const paint = color ?? `url(#${shadeId(t.soft, t.accent)})`;
  return (
    <>
      {!color && <Shade from={t.soft} to={t.accent} y1={16} y2={52} />}
      <Path d="M22 32.1Q50 25.9 78 32.1V35.9Q50 42.1 22 35.9Z" fill={paint} stroke={paint} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d={WEIGHTS} fill={paint} stroke={paint} strokeWidth={4} strokeLinejoin="round" />
      <G transform="matrix(-1 0 0 1 100 0)">
        <Path d={WEIGHTS} fill={paint} stroke={paint} strokeWidth={4} strokeLinejoin="round" />
      </G>
    </>
  );
}

/** The logo's U, slim at the hands and full at the base. */
export function Figure({ color }: { color?: string }) {
  return (
    <>
      {!color && <Shade from={TOP} to={BASE} y1={24} y2={80} />}
      <Path
        d="M30.5 27.5a4.75 4.75 0 0 1 9.5 0V54a10 10.5 0 0 0 20 0V27.5a4.75 4.75 0 0 1 9.5 0V57.5C69.5 71 61.5 80 50 80S30.5 71 30.5 57.5Z"
        fill={color ?? `url(#${shadeId(TOP, BASE)})`}
      />
    </>
  );
}

/** The logo mark: a barbell held up by a U with a square head. `color` draws all of it in one flat colour. */
export function Lifter({ size, color }: { size: number; color?: string }) {
  const t = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <G transform="translate(0 2)">
        <Barbell color={color} />
        <Figure color={color} />
        <Rect x={43.25} y={43.5} width={13.5} height={13.5} rx={3.6} fill={color ?? t.accent} />
      </G>
    </Svg>
  );
}
