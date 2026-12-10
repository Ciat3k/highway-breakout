import { memo } from 'react';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { useSvgId } from './svgId';

interface SizeProps {
  width: number;
  height: number;
}

// ---------------------------------------------------------------------------
// Oil slick: glossy black puddle with a rainbow sheen.

const OIL_BLOB =
  'M18 22 C22 8 44 4 56 10 C66 2 86 6 90 20 C99 26 98 44 90 50 C94 64 78 76 62 70 C52 78 30 78 24 66 C8 66 2 52 8 42 C0 34 6 22 18 22 Z';

export const OilSlickArt = memo(function OilSlickArt({ width, height }: SizeProps) {
  const id = useSvgId('oil');
  return (
    <Svg width={width} height={height} viewBox="0 0 100 80" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={`${id}b`} cx="45%" cy="45%" r="60%">
          <Stop offset="0" stopColor="#1a1d24" />
          <Stop offset="0.7" stopColor="#07080b" />
          <Stop offset="1" stopColor="#000000" />
        </RadialGradient>
        <LinearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#a855f7" stopOpacity={0.5} />
          <Stop offset="0.3" stopColor="#3b82f6" stopOpacity={0.45} />
          <Stop offset="0.55" stopColor="#22c55e" stopOpacity={0.35} />
          <Stop offset="0.8" stopColor="#eab308" stopOpacity={0.35} />
          <Stop offset="1" stopColor="#ec4899" stopOpacity={0.4} />
        </LinearGradient>
        <ClipPath id={`${id}c`}>
          <Path d={OIL_BLOB} />
        </ClipPath>
      </Defs>
      {/* Soaked asphalt halo */}
      <Path d={OIL_BLOB} fill="#000" opacity={0.35} transform="translate(-4 -3) scale(1.08)" />
      <Path d={OIL_BLOB} fill={`url(#${id}b)`} />
      <G clipPath={`url(#${id}c)`}>
        {/* Rainbow film */}
        <Path d="M10 46 C26 30 46 52 64 34 C76 22 88 30 96 26" stroke={`url(#${id}r)`} strokeWidth={9} fill="none" strokeLinecap="round" />
        <Path d="M16 30 C30 20 44 30 58 20" stroke={`url(#${id}r)`} strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.7} />
        <Path d="M30 64 C44 56 62 64 78 54" stroke={`url(#${id}r)`} strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.6} />
      </G>
      {/* Specular glints */}
      <Ellipse cx={34} cy={24} rx={10} ry={3} fill="#fff" opacity={0.28} />
      <Ellipse cx={70} cy={18} rx={6} ry={2} fill="#fff" opacity={0.22} />
      <Circle cx={60} cy={56} r={2} fill="#fff" opacity={0.25} />
      {/* Droplets */}
      <Circle cx={94} cy={66} r={3.5} fill="#07080b" />
      <Circle cx={6} cy={70} r={2.5} fill="#07080b" />
      <Circle cx={80} cy={78} r={2} fill="#07080b" />
      <Circle cx={93} cy={65} r={1} fill="#fff" opacity={0.3} />
    </Svg>
  );
});

// ---------------------------------------------------------------------------
// Road works: fenced-off dig site with an excavator and a warning sign.

/** Lamp positions on the road-works canvas (0..100 x 0..190), used for blinking overlays. */
export const WORKS_LAMPS = [
  { x: 8, y: 16 },
  { x: 92, y: 16 },
  { x: 8, y: 180 },
  { x: 92, y: 180 },
];

export const RoadworksArt = memo(function RoadworksArt({ width, height }: SizeProps) {
  const id = useSvgId('wrk');
  const fenceStripes = (x: number) =>
    Array.from({ length: 14 }, (_, i) => (
      <Rect key={i} x={x} y={14 + i * 12} width={7} height={6} fill="#dc2626" />
    ));
  const rubble = [
    [30, 70, 3], [58, 64, 2.5], [44, 96, 3.5], [70, 110, 2], [36, 128, 2.5], [62, 140, 3],
    [50, 160, 2], [28, 150, 2], [74, 80, 2.5], [40, 82, 1.8],
  ];
  return (
    <Svg width={width} height={height} viewBox="0 0 100 190" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`${id}d`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#6b4a2f" />
          <Stop offset="0.5" stopColor="#4a3220" />
          <Stop offset="1" stopColor="#2e1f14" />
        </LinearGradient>
        <RadialGradient id={`${id}p`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#1a120b" />
          <Stop offset="1" stopColor="#3b2818" />
        </RadialGradient>
        <LinearGradient id={`${id}y`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fde047" />
          <Stop offset="1" stopColor="#ca8a04" />
        </LinearGradient>
        <LinearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7c93b3" />
          <Stop offset="1" stopColor="#0b1120" />
        </LinearGradient>
      </Defs>

      {/* Shadow and dig site */}
      <Rect x={4} y={10} width={96} height={180} rx={6} fill="#000" opacity={0.35} />
      <Rect x={6} y={14} width={88} height={170} rx={4} fill={`url(#${id}d)`} />
      <Ellipse cx={46} cy={112} rx={26} ry={34} fill={`url(#${id}p)`} />
      {rubble.map(([x, y, r], i) => (
        <Circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? '#8b6b4f' : '#5c4330'} />
      ))}
      {/* Broken asphalt edge */}
      <Path d="M6 40 L14 36 L20 42 L30 38 L38 44 L50 39 L62 45 L74 38 L84 43 L94 39" stroke="#2b2d36" strokeWidth={4} fill="none" />

      {/* Pipes stacked in the corner */}
      <G>
        {[0, 1, 2].map((i) => (
          <G key={i}>
            <Rect x={66} y={150 + i * 9} width={22} height={8} rx={4} fill="#9ca3af" />
            <Rect x={66} y={150 + i * 9} width={22} height={2.5} rx={1.2} fill="#e5e7eb" opacity={0.7} />
            <Circle cx={87} cy={154 + i * 9} r={3} fill="#374151" />
          </G>
        ))}
      </G>

      {/* Excavator */}
      <G>
        <Rect x={20} y={58} width={10} height={44} rx={3} fill="#1f2937" />
        <Rect x={52} y={58} width={10} height={44} rx={3} fill="#1f2937" />
        <G stroke="#374151" strokeWidth={1}>
          {Array.from({ length: 7 }, (_, i) => (
            <Path key={i} d={`M21 ${62 + i * 6} L29 ${62 + i * 6} M53 ${62 + i * 6} L61 ${62 + i * 6}`} />
          ))}
        </G>
        <Rect x={24} y={62} width={34} height={36} rx={6} fill={`url(#${id}y)`} />
        <Rect x={26} y={88} width={30} height={8} rx={3} fill="#1f2937" />
        <Rect x={28} y={66} width={14} height={16} rx={3} fill={`url(#${id}g)`} />
        <Rect x={29} y={67} width={5} height={14} fill="#fff" opacity={0.15} />
        {/* Arm reaching into the pit */}
        <Path d="M50 72 L58 50 L52 34" stroke="#ca8a04" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M50 72 L58 50 L52 34" stroke="#fde047" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M44 26 L60 26 L58 36 L46 36 Z" fill="#374151" />
        <G stroke="#9ca3af" strokeWidth={1.2}>
          <Path d="M47 36 L47 39 M51 36 L51 39 M55 36 L55 39" />
        </G>
        <Circle cx={56} cy={66} r={2.4} fill="#f97316" />
      </G>

      {/* Red-white fences along both sides */}
      <Rect x={2} y={14} width={7} height={170} rx={2} fill="#f8fafc" />
      <Rect x={91} y={14} width={7} height={170} rx={2} fill="#f8fafc" />
      {fenceStripes(2)}
      {fenceStripes(91)}

      {/* Jersey barrier with chevrons across the front */}
      <Rect x={0} y={6} width={100} height={14} rx={3} fill="#f8fafc" />
      <G>
        {Array.from({ length: 8 }, (_, i) => (
          <Polygon key={i} points={`${i * 13 + 2},7 ${i * 13 + 9},13 ${i * 13 + 2},19 ${i * 13 + 6},19 ${i * 13 + 13},13 ${i * 13 + 6},7`} fill="#dc2626" />
        ))}
      </G>
      <Rect x={0} y={6} width={100} height={14} rx={3} fill="none" stroke="#0f172a" strokeWidth={1.2} />
      {/* Rear barrier */}
      <Rect x={0} y={176} width={100} height={10} rx={3} fill="#f8fafc" stroke="#0f172a" strokeWidth={1} />
      {Array.from({ length: 8 }, (_, i) => (
        <Rect key={i} x={4 + i * 12.5} y={177} width={6} height={8} fill="#dc2626" />
      ))}

      {/* Warning sign */}
      <G>
        <Rect x={20} y={40} width={4} height={10} fill="#4b5563" />
        <Polygon points="22,22 37,46 7,46" fill="#dc2626" stroke="#7f1d1d" strokeWidth={1} />
        <Polygon points="22,27.5 32,43.5 12,43.5" fill="#fef3c7" />
        <SvgText x={22} y={42} fontSize={12} fontWeight="bold" fill="#111" textAnchor="middle">
          !
        </SvgText>
      </G>

      {/* Lamp housings (light comes from the animated overlay) */}
      {WORKS_LAMPS.map((l) => (
        <G key={`${l.x}-${l.y}`}>
          <Circle cx={l.x} cy={l.y} r={4.5} fill="#1f2937" />
          <Circle cx={l.x} cy={l.y} r={3.2} fill="#d97706" />
        </G>
      ))}
    </Svg>
  );
});
