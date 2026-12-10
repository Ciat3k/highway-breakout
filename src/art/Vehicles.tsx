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

import { shade, useSvgId } from './svgId';

/** All vehicles share a 100 x 176 top-down canvas, nose pointing up. */
const VB = '0 0 100 176';

interface SizeProps {
  width: number;
  height: number;
}

function Tires() {
  return (
    <G fill="#0b0b0f">
      <Rect x={3} y={28} width={11} height={30} rx={4} />
      <Rect x={86} y={28} width={11} height={30} rx={4} />
      <Rect x={3} y={122} width={11} height={30} rx={4} />
      <Rect x={86} y={122} width={11} height={30} rx={4} />
    </G>
  );
}

function BodyGradient({ id, color }: { id: string; color: string }) {
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
      <Stop offset="0" stopColor={shade(color, -0.55)} />
      <Stop offset="0.16" stopColor={shade(color, -0.1)} />
      <Stop offset="0.5" stopColor={shade(color, 0.28)} />
      <Stop offset="0.84" stopColor={shade(color, -0.1)} />
      <Stop offset="1" stopColor={shade(color, -0.55)} />
    </LinearGradient>
  );
}

function GlassGradient({ id }: { id: string }) {
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor="#7c93b3" />
      <Stop offset="0.45" stopColor="#1e293b" />
      <Stop offset="1" stopColor="#0b1120" />
    </LinearGradient>
  );
}

// ---------------------------------------------------------------------------
// Player: low sports car with racing stripes and a spoiler.

export const SportsCarArt = memo(function SportsCarArt({ width, height, color = '#e11d48' }: SizeProps & { color?: string }) {
  const id = useSvgId('sport');
  const body =
    'M50 4 C70 4 84 10 87 26 L90 58 C93 80 93 110 91 140 C90 160 82 172 66 173 L34 173 C18 172 10 160 9 140 C7 110 7 80 10 58 L13 26 C16 10 30 4 50 4 Z';
  return (
    <Svg width={width} height={height} viewBox={VB} preserveAspectRatio="none">
      <Defs>
        <BodyGradient id={`${id}b`} color={color} />
        <GlassGradient id={`${id}g`} />
        <ClipPath id={`${id}c`}>
          <Path d={body} />
        </ClipPath>
      </Defs>
      <Tires />
      <Ellipse cx={8} cy={66} rx={6} ry={3.5} fill={shade(color, -0.4)} />
      <Ellipse cx={92} cy={66} rx={6} ry={3.5} fill={shade(color, -0.4)} />
      <Path d={body} fill={`url(#${id}b)`} />
      <G clipPath={`url(#${id}c)`}>
        {/* Racing stripes */}
        <G fill="#f8fafc" opacity={0.9}>
          <Rect x={40} y={0} width={7} height={60} />
          <Rect x={53} y={0} width={7} height={60} />
          <Rect x={40} y={86} width={7} height={31} />
          <Rect x={53} y={86} width={7} height={31} />
          <Rect x={40} y={136} width={7} height={40} />
          <Rect x={53} y={136} width={7} height={40} />
        </G>
        {/* Hood gloss */}
        <Ellipse cx={50} cy={30} rx={26} ry={12} fill="#fff" opacity={0.14} />
      </G>
      {/* Hood vents */}
      <Path d="M30 44 L38 42 M62 42 L70 44" stroke="#0b0b0f" strokeWidth={2.5} strokeLinecap="round" />
      {/* Glass */}
      <Path d="M22 62 C35 55 65 55 78 62 L73 86 C60 83 40 83 27 86 Z" fill={`url(#${id}g)`} />
      <Path d="M30 63 L44 59" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.45} />
      <Path d="M27 86 C40 83 60 83 73 86 L73 116 C60 118 40 118 27 116 Z" fill={shade(color, -0.2)} />
      <G fill="#f8fafc" opacity={0.9}>
        <Rect x={40} y={85} width={7} height={32} />
        <Rect x={53} y={85} width={7} height={32} />
      </G>
      <Path d="M27 116 C40 118 60 118 73 116 L77 134 C60 139 40 139 23 134 Z" fill={`url(#${id}g)`} />
      <Rect x={18} y={68} width={5} height={58} rx={2.5} fill="#0f172a" />
      <Rect x={77} y={68} width={5} height={58} rx={2.5} fill="#0f172a" />
      {/* Lights */}
      <Path d="M16 18 L32 11 L35 17 L19 25 Z" fill="#fffbe6" />
      <Path d="M84 18 L68 11 L65 17 L81 25 Z" fill="#fffbe6" />
      <Path d="M14 158 L34 165 L34 170 L17 166 Z" fill="#ff2d2d" />
      <Path d="M86 158 L66 165 L66 170 L83 166 Z" fill="#ff2d2d" />
      {/* Spoiler */}
      <Rect x={8} y={146} width={84} height={9} rx={3} fill={shade(color, -0.6)} />
      <Rect x={10} y={147} width={80} height={2.5} rx={1} fill="#fff" opacity={0.25} />
    </Svg>
  );
});

// ---------------------------------------------------------------------------
// Police cruiser: black-and-white sedan with a roof light bar.

export const PoliceCarArt = memo(function PoliceCarArt({ width, height }: SizeProps) {
  const id = useSvgId('pol');
  const body =
    'M18 8 Q50 2 82 8 Q90 12 90 30 L91 150 Q91 170 76 172 L24 172 Q9 170 9 150 L10 30 Q10 12 18 8 Z';
  return (
    <Svg width={width} height={height} viewBox={VB} preserveAspectRatio="none">
      <Defs>
        <BodyGradient id={`${id}b`} color="#e2e8f0" />
        <GlassGradient id={`${id}g`} />
        <ClipPath id={`${id}c`}>
          <Path d={body} />
        </ClipPath>
      </Defs>
      <Tires />
      <Ellipse cx={7} cy={56} rx={5} ry={3} fill="#111827" />
      <Ellipse cx={93} cy={56} rx={5} ry={3} fill="#111827" />
      <Path d={body} fill={`url(#${id}b)`} />
      <G clipPath={`url(#${id}c)`}>
        <Rect x={0} y={0} width={100} height={36} fill="#0f172a" />
        <Rect x={0} y={140} width={100} height={40} fill="#0f172a" />
        <Rect x={8} y={44} width={5} height={90} fill="#1d4ed8" />
        <Rect x={87} y={44} width={5} height={90} fill="#1d4ed8" />
        <Ellipse cx={50} cy={20} rx={24} ry={8} fill="#fff" opacity={0.12} />
      </G>
      {/* Push bar + headlights */}
      <Rect x={22} y={2} width={56} height={4} rx={2} fill="#1f2937" />
      <Rect x={16} y={12} width={16} height={6} rx={2} fill="#fffbe6" />
      <Rect x={68} y={12} width={16} height={6} rx={2} fill="#fffbe6" />
      <Path d="M20 50 Q50 44 80 50 L76 72 Q50 69 24 72 Z" fill={`url(#${id}g)`} />
      <Path d="M28 51 L42 48" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.4} />
      <Rect x={24} y={72} width={52} height={40} fill="#f1f5f9" />
      {/* Light bar */}
      <Rect x={18} y={82} width={64} height={12} rx={4} fill="#1f2937" />
      <Rect x={20} y={84} width={28} height={8} rx={3} fill="#ef4444" />
      <Rect x={52} y={84} width={28} height={8} rx={3} fill="#3b82f6" />
      <SvgText x={50} y={107} fontSize={9} fontWeight="bold" fill="#1e3a8a" textAnchor="middle">
        POLICJA
      </SvgText>
      <Path d="M24 112 Q50 115 76 112 L79 128 Q50 132 21 128 Z" fill={`url(#${id}g)`} />
      <Rect x={14} y={162} width={18} height={6} rx={2} fill="#ff2d2d" />
      <Rect x={68} y={162} width={18} height={6} rx={2} fill="#ff2d2d" />
    </Svg>
  );
});

// ---------------------------------------------------------------------------
// Civilian traffic.

export type TrafficVariant = 'sedan' | 'suv' | 'van';

export const TrafficCarArt = memo(function TrafficCarArt({
  width,
  height,
  color,
  variant,
}: SizeProps & { color: string; variant: TrafficVariant }) {
  const id = useSvgId('car');

  if (variant === 'van') {
    return (
      <Svg width={width} height={height} viewBox={VB} preserveAspectRatio="none">
        <Defs>
          <BodyGradient id={`${id}b`} color={color} />
          <BodyGradient id={`${id}x`} color="#e5e7eb" />
          <GlassGradient id={`${id}g`} />
        </Defs>
        <Tires />
        <Path d="M16 6 Q50 0 84 6 Q90 10 90 24 L90 52 L10 52 L10 24 Q10 10 16 6 Z" fill={`url(#${id}b)`} />
        <Path d="M18 26 Q50 20 82 26 L80 44 L20 44 Z" fill={`url(#${id}g)`} />
        <Rect x={16} y={10} width={14} height={6} rx={2} fill="#fffbe6" />
        <Rect x={70} y={10} width={14} height={6} rx={2} fill="#fffbe6" />
        <Rect x={8} y={56} width={84} height={116} rx={6} fill={`url(#${id}x)`} />
        <G stroke="#9ca3af" strokeWidth={1.5}>
          <Path d="M8 86 L92 86 M8 116 L92 116 M8 146 L92 146" />
        </G>
        <Rect x={10} y={164} width={16} height={6} rx={2} fill="#ff2d2d" />
        <Rect x={74} y={164} width={16} height={6} rx={2} fill="#ff2d2d" />
      </Svg>
    );
  }

  const body =
    variant === 'suv'
      ? 'M14 8 Q50 2 86 8 Q92 12 92 28 L92 156 Q92 172 78 172 L22 172 Q8 172 8 156 L8 28 Q8 12 14 8 Z'
      : 'M20 8 Q50 2 80 8 Q89 12 89 32 L90 148 Q90 170 74 172 L26 172 Q10 170 10 148 L11 32 Q11 12 20 8 Z';

  return (
    <Svg width={width} height={height} viewBox={VB} preserveAspectRatio="none">
      <Defs>
        <BodyGradient id={`${id}b`} color={color} />
        <GlassGradient id={`${id}g`} />
      </Defs>
      <Tires />
      <Path d={body} fill={`url(#${id}b)`} />
      <Ellipse cx={50} cy={24} rx={24} ry={9} fill="#fff" opacity={0.13} />
      <Path d="M20 52 Q50 46 80 52 L76 74 Q50 71 24 74 Z" fill={`url(#${id}g)`} />
      <Path d="M28 53 L42 50" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.4} />
      <Rect x={24} y={74} width={52} height={variant === 'suv' ? 60 : 44} fill={shade(color, -0.18)} />
      {variant === 'suv' && (
        <G stroke="#1f2937" strokeWidth={3} strokeLinecap="round">
          <Path d="M30 80 L30 128 M70 80 L70 128" />
        </G>
      )}
      <Path
        d={variant === 'suv' ? 'M24 134 L76 134 L78 150 L22 150 Z' : 'M24 118 Q50 121 76 118 L79 134 Q50 138 21 134 Z'}
        fill={`url(#${id}g)`}
      />
      <Rect x={16} y={12} width={15} height={6} rx={2} fill="#fffbe6" />
      <Rect x={69} y={12} width={15} height={6} rx={2} fill="#fffbe6" />
      <Rect x={13} y={162} width={18} height={6} rx={2} fill="#ff2d2d" />
      <Rect x={69} y={162} width={18} height={6} rx={2} fill="#ff2d2d" />
    </Svg>
  );
});

// ---------------------------------------------------------------------------
// Road hazards.

export const ConeArt = memo(function ConeArt({ size }: { size: number }) {
  const id = useSvgId('cone');
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs>
        <RadialGradient id={`${id}r`} cx="40%" cy="38%" r="60%">
          <Stop offset="0" stopColor="#fdba74" />
          <Stop offset="0.6" stopColor="#f97316" />
          <Stop offset="1" stopColor="#c2410c" />
        </RadialGradient>
      </Defs>
      <Rect x={3} y={3} width={34} height={34} rx={7} fill="#7c2d12" />
      <Rect x={4} y={4} width={32} height={32} rx={6} fill="#ea580c" />
      <Circle cx={20} cy={20} r={14} fill={`url(#${id}r)`} />
      <Circle cx={20} cy={20} r={9.5} fill="none" stroke="#f8fafc" strokeWidth={4} />
      <Circle cx={20} cy={20} r={4.5} fill="#fed7aa" />
      <Circle cx={17} cy={16} r={2} fill="#fff" opacity={0.7} />
    </Svg>
  );
});

export const BarrierArt = memo(function BarrierArt({ width, height }: SizeProps) {
  const id = useSvgId('bar');
  const stripes = Array.from({ length: 10 }, (_, i) => {
    const x = i * 13 - 8;
    return `${x},22 ${x + 10},4 ${x + 17},4 ${x + 7},22`;
  });
  return (
    <Svg width={width} height={height} viewBox="0 0 100 26" preserveAspectRatio="none">
      <Defs>
        <ClipPath id={`${id}c`}>
          <Rect x={2} y={4} width={96} height={18} rx={4} />
        </ClipPath>
        <RadialGradient id={`${id}l`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#fde047" stopOpacity={1} />
          <Stop offset="1" stopColor="#f59e0b" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={6} y={20} width={8} height={6} fill="#374151" />
      <Rect x={86} y={20} width={8} height={6} fill="#374151" />
      <Rect x={2} y={4} width={96} height={18} rx={4} fill="#f8fafc" />
      <G clipPath={`url(#${id}c)`}>
        {stripes.map((p) => (
          <Polygon key={p} points={p} fill="#dc2626" />
        ))}
        <Rect x={2} y={4} width={96} height={5} fill="#fff" opacity={0.25} />
      </G>
      <Rect x={2} y={4} width={96} height={18} rx={4} fill="none" stroke="#111827" strokeWidth={1.5} />
      <Circle cx={10} cy={4} r={7} fill={`url(#${id}l)`} />
      <Circle cx={90} cy={4} r={7} fill={`url(#${id}l)`} />
      <Circle cx={10} cy={4} r={2.5} fill="#fef08a" />
      <Circle cx={90} cy={4} r={2.5} fill="#fef08a" />
    </Svg>
  );
});
