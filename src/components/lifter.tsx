import Svg, { G, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/lib/theme';

/** The logo mark: a barbell held up by a U with a square head. */
export function Lifter({ size, color, figure }: { size: number; color?: string; figure?: string }) {
  const t = useTheme();
  const bar = color ?? t.accent;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <G transform="translate(0 7)">
        <Rect x={12} y={23.5} width={76} height={7} rx={3.5} fill={bar} />
        <Rect x={19} y={13.5} width={9} height={27} rx={3.8} fill={bar} />
        <Rect x={72} y={13.5} width={9} height={27} rx={3.8} fill={bar} />
        <Path d="M36 27v31a14 14 0 0 0 28 0V27" fill="none" stroke={figure ?? t.text} strokeWidth={9.5} strokeLinecap="round" />
        <Rect x={43} y={37} width={14} height={14} rx={3.4} fill={bar} />
      </G>
    </Svg>
  );
}
