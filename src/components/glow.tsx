import { useId } from 'react';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/lib/theme';

const SIZE = 680;

/** Soft light from the top left corner in the theme colour. Sits behind the page and scrolls away with it. */
export function Glow() {
  const t = useTheme();
  // Tabs stay mounted, and on the web a gradient can't be shared with one on a hidden page.
  const id = `glow${useId().replace(/\W/g, '')}`;
  return (
    <Svg width={SIZE} height={SIZE} style={{ position: 'absolute', left: -SIZE * 0.3, top: -SIZE * 0.42 }} pointerEvents="none" aria-hidden>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={t.accent} stopOpacity={t.name === 'ember' ? 0.42 : 0.3} />
          <Stop offset="0.55" stopColor={t.accent} stopOpacity={0.1} />
          <Stop offset="1" stopColor={t.accent} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={SIZE} height={SIZE} fill={`url(#${id})`} />
    </Svg>
  );
}
