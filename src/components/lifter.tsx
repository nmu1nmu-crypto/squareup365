import Svg, { G, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/lib/theme';

/** The logo's barbell, with two weights on each end. `y` is the middle of the bar. */
export function Barbell({ y, fill }: { y: number; fill: string }) {
  return (
    <>
      <Rect x={7.5} y={y - 3.5} width={85} height={7} rx={3.5} fill={fill} />
      <Rect x={13} y={y - 9.5} width={5.5} height={19} rx={2.3} fill={fill} />
      <Rect x={21.5} y={y - 14} width={6.5} height={28} rx={2.7} fill={fill} />
      <Rect x={72} y={y - 14} width={6.5} height={28} rx={2.7} fill={fill} />
      <Rect x={81.5} y={y - 9.5} width={5.5} height={19} rx={2.3} fill={fill} />
    </>
  );
}

/** The logo mark: a barbell held up by a U with a square head. */
export function Lifter({ size, color, figure }: { size: number; color?: string; figure?: string }) {
  const t = useTheme();
  const bar = color ?? t.accent;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <G transform="translate(0 7)">
        <Barbell y={27} fill={bar} />
        <Path d="M36 27v31a14 14 0 0 0 28 0V27" fill="none" stroke={figure ?? t.text} strokeWidth={9.5} strokeLinecap="round" />
        <Rect x={43} y={37} width={14} height={14} rx={3.4} fill={bar} />
      </G>
    </Svg>
  );
}
