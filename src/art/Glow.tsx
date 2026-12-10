import { memo } from 'react';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';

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

/** Soft contact shadow under a vehicle (slightly larger than the car, offset down-right). */
export const SoftShadow = memo(function SoftShadow({
  width,
  height,
  opacity = 0.75,
}: {
  width: number;
  height: number;
  opacity?: number;
}) {
  const id = useSvgId('shd');
  return (
    <Svg width={width * 1.3} height={height * 1.14} viewBox="0 0 130 114" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#000" stopOpacity={opacity} />
          <Stop offset="0.7" stopColor="#000" stopOpacity={opacity * 0.6} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={130} height={114} rx={50} fill={`url(#${id})`} />
    </Svg>
  );
});
