import { memo } from 'react';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { useSvgId } from './svgId';

interface GlowProps {
  width: number;
  height: number;
  color: string;
  /** Opacity at the centre of the glow. */
  intensity?: number;
}

/** Soft radial light, used for sirens, lamps and tail lights. */
export const Glow = memo(function Glow({ width, height, color, intensity = 0.6 }: GlowProps) {
  const id = useSvgId('glow');
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={intensity} />
          <Stop offset="0.45" stopColor={color} stopOpacity={intensity * 0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={50} cy={50} rx={50} ry={50} fill={`url(#${id})`} />
    </Svg>
  );
});
