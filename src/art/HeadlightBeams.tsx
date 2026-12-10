import { memo } from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { useSvgId } from './svgId';

export const HeadlightBeams = memo(function HeadlightBeams({
  width,
  height,
  intensity = 0.42,
}: {
  width: number;
  height: number;
  intensity?: number;
}) {
  const id = useSvgId('beam');
  // Two cones that start at the headlights (bottom) and fan out up the road.
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor="#fff6d5" stopOpacity={intensity} />
          <Stop offset="0.6" stopColor="#fff6d5" stopOpacity={intensity * 0.3} />
          <Stop offset="1" stopColor="#fff6d5" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d="M40 100 L4 0 L46 0 L46 100 Z" fill={`url(#${id})`} />
      <Path d="M60 100 L96 0 L54 0 L54 100 Z" fill={`url(#${id})`} />
    </Svg>
  );
});
