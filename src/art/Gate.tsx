import { memo } from 'react';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useSvgId } from './svgId';

/**
 * Overhead gantry of a chase gate, seen from above: posts on both shoulders and a lattice
 * truss across the road. Lane signs and lights are layered on top by the view.
 */
export const GantryArt = memo(function GantryArt({ width, height }: { width: number; height: number }) {
  const id = useSvgId('gantry');
  const post = height * 0.9;
  const beamTop = height * 0.28;
  const beamH = height * 0.44;
  const bays = 14;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#9aa4b2" />
          <Stop offset="0.5" stopColor="#5b6472" />
          <Stop offset="1" stopColor="#2b313b" />
        </LinearGradient>
      </Defs>
      {/* Truss: two chords and a zig-zag lattice */}
      <Rect x={post * 0.5} y={beamTop} width={width - post} height={beamH * 0.22} fill={`url(#${id})`} />
      <Rect x={post * 0.5} y={beamTop + beamH * 0.78} width={width - post} height={beamH * 0.22} fill={`url(#${id})`} />
      <Path
        d={Array.from({ length: bays }, (_, i) => {
          const x0 = post * 0.5 + ((width - post) * i) / bays;
          const x1 = post * 0.5 + ((width - post) * (i + 1)) / bays;
          return `M${x0} ${beamTop + beamH * 0.9} L${(x0 + x1) / 2} ${beamTop + beamH * 0.1} L${x1} ${beamTop + beamH * 0.9}`;
        }).join(' ')}
        stroke="#6b7482"
        strokeWidth={Math.max(1.5, height * 0.05)}
        fill="none"
      />
      {/* Posts with hazard stripes */}
      {[0, width - post].map((x) => (
        <G key={x}>
          <Rect x={x} y={(height - post) / 2} width={post} height={post} rx={post * 0.12} fill="#1f242c" />
          <Rect
            x={x + post * 0.12}
            y={(height - post) / 2 + post * 0.12}
            width={post * 0.76}
            height={post * 0.76}
            rx={post * 0.08}
            fill="#facc15"
          />
          <Path
            d={`M${x + post * 0.12} ${(height - post) / 2 + post * 0.5} l${post * 0.38} ${-post * 0.38} M${x + post * 0.3} ${
              (height - post) / 2 + post * 0.88
            } l${post * 0.58} ${-post * 0.58}`}
            stroke="#111827"
            strokeWidth={post * 0.14}
          />
        </G>
      ))}
    </Svg>
  );
});

/** Sign plate hanging on the gantry: green arrow (open lane) or red cross (closed). */
export const LaneSignArt = memo(function LaneSignArt({ size, open }: { size: number; open: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect x={4} y={4} width={92} height={92} rx={14} fill="#0b1120" stroke={open ? '#22c55e' : '#ef4444'} strokeWidth={6} />
      {open ? (
        <Path d="M50 20 L78 52 L60 52 L60 80 L40 80 L40 52 L22 52 Z" fill="#4ade80" />
      ) : (
        <Path d="M28 28 L72 72 M72 28 L28 72" stroke="#f87171" strokeWidth={14} strokeLinecap="round" />
      )}
    </Svg>
  );
});

/** Green passage zone painted on the open lane, chevrons pointing the way through. */
export const OpenZoneArt = memo(function OpenZoneArt({ width, height }: { width: number; height: number }) {
  const id = useSvgId('zone');
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#22c55e" stopOpacity={0.05} />
          <Stop offset="0.5" stopColor="#22c55e" stopOpacity={0.35} />
          <Stop offset="1" stopColor="#22c55e" stopOpacity={0.05} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={100} height={100} fill={`url(#${id})`} />
      <Rect x={2} y={0} width={3} height={100} fill="#4ade80" opacity={0.8} />
      <Rect x={95} y={0} width={3} height={100} fill="#4ade80" opacity={0.8} />
      <Path
        d="M30 42 L50 24 L70 42 M30 72 L50 54 L70 72"
        stroke="#bbf7d0"
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
});
