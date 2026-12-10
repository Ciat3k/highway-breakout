import { memo, type ReactNode } from 'react';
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

import type { SkinStyle } from '../game/economy';
import { shade, useSvgId } from './svgId';

/**
 * All vehicles share a 100 x 176 top-down canvas with the nose pointing up.
 * Light comes from above / slightly top-left (street lamps), so upper surfaces
 * get a soft sheen and the lower edges darken.
 */
const VB = '0 0 100 176';

interface SizeProps {
  width: number;
  height: number;
}

// ---------------------------------------------------------------------------
// Shared building blocks

/** Gradient ids for one vehicle instance. */
function useCarIds(prefix: string) {
  const id = useSvgId(prefix);
  return {
    body: `${id}b`,
    light: `${id}l`,
    glass: `${id}g`,
    glassSide: `${id}s`,
    clip: `${id}c`,
    tail: `${id}t`,
    head: `${id}h`,
    sheen: `${id}r`,
    chrome: `${id}m`,
  };
}

type CarIds = ReturnType<typeof useCarIds>;

function CarDefs({
  ids,
  color,
  body,
  tail = '#ff1f1f',
  led = '#cfe3ff',
}: {
  ids: CarIds;
  color: string;
  body: string;
  tail?: string;
  led?: string;
}) {
  return (
    <Defs>
      {/* Cylindrical shading across the body */}
      <LinearGradient id={ids.body} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={shade(color, -0.62)} />
        <Stop offset="0.1" stopColor={shade(color, -0.3)} />
        <Stop offset="0.3" stopColor={shade(color, 0.05)} />
        <Stop offset="0.45" stopColor={shade(color, 0.22)} />
        <Stop offset="0.6" stopColor={shade(color, 0.08)} />
        <Stop offset="0.88" stopColor={shade(color, -0.28)} />
        <Stop offset="1" stopColor={shade(color, -0.62)} />
      </LinearGradient>
      {/* Overhead light: brighter towards the front, darker at the rear */}
      <LinearGradient id={ids.light} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#ffffff" stopOpacity={0.16} />
        <Stop offset="0.35" stopColor="#ffffff" stopOpacity={0} />
        <Stop offset="0.75" stopColor="#000000" stopOpacity={0.05} />
        <Stop offset="1" stopColor="#000000" stopOpacity={0.3} />
      </LinearGradient>
      <LinearGradient id={ids.glass} x1="0" y1="0" x2="0.35" y2="1">
        <Stop offset="0" stopColor="#8aa4c4" />
        <Stop offset="0.35" stopColor="#2a3a52" />
        <Stop offset="1" stopColor="#070b14" />
      </LinearGradient>
      <LinearGradient id={ids.glassSide} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#3b4c66" />
        <Stop offset="1" stopColor="#0a0f1a" />
      </LinearGradient>
      <RadialGradient id={ids.sheen} cx="42%" cy="40%" r="60%">
        <Stop offset="0" stopColor="#ffffff" stopOpacity={0.32} />
        <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
      </RadialGradient>
      <LinearGradient id={ids.tail} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={shade(tail, 0.45)} />
        <Stop offset="0.5" stopColor={tail} />
        <Stop offset="1" stopColor={shade(tail, -0.55)} />
      </LinearGradient>
      <LinearGradient id={ids.head} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#ffffff" />
        <Stop offset="1" stopColor={led} />
      </LinearGradient>
      <LinearGradient id={ids.chrome} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#f1f5f9" />
        <Stop offset="0.5" stopColor="#94a3b8" />
        <Stop offset="1" stopColor="#e2e8f0" />
      </LinearGradient>
      <ClipPath id={ids.clip}>
        <Path d={body} />
      </ClipPath>
    </Defs>
  );
}

/** Body fill, lighting overlay and a crisp rim highlight. */
function Body({ ids, d, children }: { ids: CarIds; d: string; children?: ReactNode }) {
  return (
    <>
      <Path d={d} fill={`url(#${ids.body})`} />
      <G clipPath={`url(#${ids.clip})`}>
        {children}
        <Rect x={0} y={0} width={100} height={176} fill={`url(#${ids.light})`} />
      </G>
      <Path d={d} fill="none" stroke="#ffffff" strokeOpacity={0.22} strokeWidth={0.9} />
      <Path d={d} fill="none" stroke="#000000" strokeOpacity={0.35} strokeWidth={0.6} />
    </>
  );
}

function Wheel({ x, y, w = 10, h = 28 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <G>
      <Rect x={x} y={y} width={w} height={h} rx={3.5} fill="#0a0a0d" />
      <G stroke="#1c1c22" strokeWidth={0.8}>
        {Array.from({ length: 4 }, (_, i) => {
          const ty = y + 4 + (i * (h - 8)) / 3;
          return <Path key={i} d={`M${x + 1.5} ${ty} L${x + w - 1.5} ${ty}`} />;
        })}
      </G>
    </G>
  );
}

function Wheels({ front = 26, rear = 122, inset = 6, w = 9, h = 28 }) {
  return (
    <>
      <Wheel x={inset} y={front} w={w} h={h} />
      <Wheel x={100 - inset - w} y={front} w={w} h={h} />
      <Wheel x={inset} y={rear} w={w} h={h} />
      <Wheel x={100 - inset - w} y={rear} w={w} h={h} />
    </>
  );
}

function Mirror({ x, y, color, flip = false }: { x: number; y: number; color: string; flip?: boolean }) {
  const s = flip ? -1 : 1;
  const d = `M${x} ${y} l${-7 * s} -1 q${-2 * s} 2 0 5 l${7 * s} 0 z`;
  return (
    <G>
      <Path d={d} fill={shade(color, -0.25)} stroke="#000" strokeOpacity={0.4} strokeWidth={0.5} />
      <Path d={`M${x - 6 * s} ${y + 0.6} l${4 * s} 0 l0 2.4 l${-4 * s} 0 z`} fill="#94a3b8" opacity={0.7} />
    </G>
  );
}

/** Diagonal reflections that sell the glass. */
function GlassStreaks({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const w = x2 - x1;
  const h = y2 - y1;
  return (
    <G fill="#ffffff">
      <Polygon
        points={`${x1 + w * 0.15},${y1 + 1} ${x1 + w * 0.32},${y1} ${x1 + w * 0.2},${y2} ${x1 + w * 0.05},${y2}`}
        opacity={0.14}
      />
      <Polygon
        points={`${x1 + w * 0.38},${y1} ${x1 + w * 0.44},${y1} ${x1 + w * 0.34},${y2} ${x1 + w * 0.29},${y2}`}
        opacity={0.1}
      />
      <Rect x={x1 + w * 0.1} y={y1 + h * 0.08} width={w * 0.8} height={0.8} opacity={0.18} />
    </G>
  );
}

function Headlight({ ids, d, led, halo = '#e0f2fe' }: { ids: CarIds; d: string; led: string; halo?: string }) {
  return (
    <G>
      <Path d={d} fill="#1e2533" stroke="#000" strokeOpacity={0.5} strokeWidth={0.5} />
      <Path d={led} stroke={`url(#${ids.head})`} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d={led} stroke={halo} strokeOpacity={0.35} strokeWidth={4.5} strokeLinecap="round" fill="none" />
    </G>
  );
}

// ---------------------------------------------------------------------------
// Player: wide-hipped sports coupe with stripes, hood scoop and a rear wing. Skins repaint it.

const CLASSIC_SKIN: SkinStyle = {
  body: '#e11d48',
  stripe: '#f8fafc',
  stripeStyle: 'twin',
  accent: '#14161c',
  led: '#ffffff',
  tail: '#ff1f1f',
  underglow: null,
  strobes: false,
};

/** Stripes painted over the full length of the body (and the wing). */
function Stripes({ skin, y = 0, h = 176, opacity = 1 }: { skin: SkinStyle; y?: number; h?: number; opacity?: number }) {
  const c = skin.stripe;
  switch (skin.stripeStyle) {
    case 'twin':
      return (
        <G opacity={opacity}>
          <Rect x={39.5} y={y} width={7} height={h} fill={c} />
          <Rect x={53.5} y={y} width={7} height={h} fill={c} />
          <Rect x={38.3} y={y} width={0.8} height={h} fill={c} opacity={0.7} />
          <Rect x={60.9} y={y} width={0.8} height={h} fill={c} opacity={0.7} />
        </G>
      );
    case 'single':
      return (
        <G opacity={opacity}>
          <Rect x={42} y={y} width={16} height={h} fill={c} />
          <Rect x={40.5} y={y} width={0.9} height={h} fill={skin.accent} />
          <Rect x={58.6} y={y} width={0.9} height={h} fill={skin.accent} />
        </G>
      );
    case 'side':
      return (
        <G opacity={opacity}>
          <Path d={`M14 ${y + 40} L22 ${y + 30} L22 ${y + 150} L13 ${y + 160} Z`} fill={c} />
          <Path d={`M86 ${y + 40} L78 ${y + 30} L78 ${y + 150} L87 ${y + 160} Z`} fill={c} />
        </G>
      );
    default:
      return null;
  }
}

// --- CIAST3K secret livery: chocolate glaze, sprinkles, chips and cream drizzle.

const CREAM = '#fff4e0';
const SPRINKLES: [number, number, number, string][] = [
  // x, y, rotation, colour
  [22, 20, 30, '#f472b6'], [30, 32, -20, '#fff7ed'], [70, 30, 60, '#6ee7b7'], [77, 22, -40, '#fde047'],
  [62, 40, 15, '#f472b6'], [36, 41, 75, '#6ee7b7'], [26, 44, -60, '#fde047'], [74, 44, 35, '#fff7ed'],
  [17, 31, 80, '#60a5fa'], [83, 34, -15, '#f472b6'], [56, 6, 50, '#fde047'], [44, 7, -35, '#6ee7b7'],
  [30, 160, 20, '#f472b6'], [70, 162, -50, '#6ee7b7'], [50, 167, 70, '#fde047'], [22, 150, -25, '#fff7ed'],
  [79, 150, 40, '#60a5fa'], [40, 156, -70, '#fff7ed'], [60, 156, 10, '#f472b6'],
];
const CHIPS: [number, number, number][] = [
  // x, y, size
  [14, 68, 3.2], [86, 74, 3], [12, 92, 2.6], [88, 98, 3.4], [15, 116, 3], [85, 122, 2.6],
  [38, 90, 2.8], [62, 96, 3.2], [50, 104, 2.4], [20, 132, 2.6], [80, 136, 3], [30, 82, 2.2], [70, 86, 2.2],
];

function Chip({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <G>
      <Path
        d={`M${x - r} ${y + r * 0.4} C${x - r} ${y - r * 0.8} ${x - r * 0.2} ${y - r} ${x + r * 0.3} ${y - r * 0.9} C${x + r} ${y - r * 0.7} ${x + r * 1.1} ${y + r * 0.2} ${x + r * 0.6} ${y + r * 0.8} C${x} ${y + r * 1.1} ${x - r} ${y + r} ${x - r} ${y + r * 0.4} Z`}
        fill="#24100a"
      />
      <Ellipse cx={x - r * 0.3} cy={y - r * 0.35} rx={r * 0.4} ry={r * 0.25} fill="#8a5a3a" opacity={0.8} />
    </G>
  );
}

/** Drawn inside the body clip. */
function CookieLivery({ glaze, glazeHi }: { glaze: string; glazeHi: string }) {
  return (
    <G>
      {/* Baked crust: lighter freckles and darker toasted edges */}
      <G fill="#f2c27b" opacity={0.25}>
        <Ellipse cx={20} cy={78} rx={4} ry={2.5} />
        <Ellipse cx={82} cy={110} rx={5} ry={3} />
        <Ellipse cx={45} cy={98} rx={6} ry={3} />
        <Ellipse cx={16} cy={125} rx={3} ry={2} />
      </G>
      <G stroke="#7a4a1e" strokeOpacity={0.45} strokeWidth={0.7} fill="none">
        <Path d="M12 84 l3 3 l-1 4" />
        <Path d="M87 88 l-3 4 l2 3" />
        <Path d="M40 100 l4 1 l2 -3" />
      </G>
      {CHIPS.map(([x, y, r], i) => (
        <Chip key={i} x={x} y={y} r={r} />
      ))}
      {/* Chocolate glaze over the hood with drips */}
      <Path
        d="M0 0 L100 0 L100 44 C96 44 96 52 92 52 C88 52 89 45 84 45 C80 45 80 49 76 49 C72 49 73 44 68 44 C64 44 64 56 60 56 C56 56 56 46 51 46 C46 46 47 51 43 51 C39 51 39 45 35 45 C31 45 31 58 27 58 C23 58 24 47 19 47 C15 47 15 51 11 51 C7 51 6 44 0 44 Z"
        fill={`url(#${glaze})`}
      />
      <Path d="M18 14 C30 8 46 7 56 8" stroke={glazeHi} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.55} />
      <Path d="M64 10 C70 11 75 13 78 16" stroke={glazeHi} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.4} />
      {/* Glaze on the tail, dripping forward */}
      <Path
        d="M0 176 L100 176 L100 146 C96 146 95 140 91 140 C87 140 87 147 83 147 C79 147 79 136 75 136 C71 136 71 144 66 144 C62 144 62 141 58 141 C54 141 54 149 50 149 C46 149 46 138 42 138 C38 138 38 145 33 145 C29 145 29 141 25 141 C21 141 21 150 17 150 C13 150 12 143 8 143 C4 143 3 146 0 146 Z"
        fill={`url(#${glaze})`}
      />
      {/* Cream drizzle zig-zags */}
      <Path
        d="M14 62 L24 70 L12 78 L24 86 L12 94 L24 102 L12 110 L24 118"
        stroke={CREAM}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity={0.9}
      />
      <Path
        d="M86 62 L76 70 L88 78 L76 86 L88 94 L76 102 L88 110 L76 118"
        stroke={CREAM}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity={0.9}
      />
      <Path
        d="M29 84 Q34 90 39 84 T49 84 T59 84 T69 84"
        stroke={CREAM}
        strokeWidth={1.6}
        strokeLinecap="round"
        fill="none"
      />
      {SPRINKLES.map(([x, y, rot, c], i) => (
        <Rect key={i} x={x - 2.2} y={y - 0.75} width={4.4} height={1.5} rx={0.75} fill={c} transform={`rotate(${rot} ${x} ${y})`} />
      ))}
    </G>
  );
}

/** Garland bulbs of the festive skin (viewBox units); PlayerCar lights them up in turns. */
export const XMAS_BULBS: { x: number; y: number; color: string }[] = [
  { x: 15, y: 66, color: '#ef4444' },
  { x: 13, y: 82, color: '#facc15' },
  { x: 15, y: 98, color: '#22c55e' },
  { x: 12, y: 114, color: '#38bdf8' },
  { x: 14, y: 130, color: '#ef4444' },
  { x: 85, y: 66, color: '#22c55e' },
  { x: 87, y: 82, color: '#38bdf8' },
  { x: 85, y: 98, color: '#ef4444' },
  { x: 88, y: 114, color: '#facc15' },
  { x: 86, y: 130, color: '#22c55e' },
];

/** Festive livery: gift ribbon, snow on the roof, garlands with bulbs along the sides. */
function XmasLivery() {
  return (
    <G>
      {/* Gold gift ribbon along and across the car */}
      <Rect x={46} y={0} width={8} height={176} fill="#facc15" />
      <Rect x={47.5} y={0} width={1.5} height={176} fill="#fef9c3" opacity={0.7} />
      <Rect x={0} y={120} width={100} height={7} fill="#facc15" />
      {/* Snow cap on the roof */}
      <Path
        d="M27 82 C38 76 62 76 73 82 L73 94 C70 98 67 92 64 96 C61 100 58 93 54 97 C50 101 47 94 43 98 C39 101 36 94 33 98 C30 101 28 96 27 94 Z"
        fill="#f8fafc"
      />
      <Path d="M31 82 C42 78 58 78 69 82" stroke="#e0f2fe" strokeWidth={1.4} fill="none" strokeLinecap="round" />
      {/* Garlands (pine green, scalloped) */}
      <G stroke="#166534" strokeWidth={3} fill="none" strokeLinecap="round">
        <Path d="M15 60 Q10 66 15 72 Q10 78 13 84 Q9 92 15 98 Q9 106 12 114 Q9 122 14 130 Q10 134 14 138" />
        <Path d="M85 60 Q90 66 85 72 Q90 78 87 84 Q91 92 85 98 Q91 106 88 114 Q91 122 86 130 Q90 134 86 138" />
      </G>
      <G stroke="#22c55e" strokeWidth={1} fill="none" strokeLinecap="round" opacity={0.8}>
        <Path d="M15 60 Q10 66 15 72 Q10 78 13 84 Q9 92 15 98 Q9 106 12 114 Q9 122 14 130" />
        <Path d="M85 60 Q90 66 85 72 Q90 78 87 84 Q91 92 85 98 Q91 106 88 114 Q91 122 86 130" />
      </G>
      {XMAS_BULBS.map((b, i) => (
        <Circle key={i} cx={b.x} cy={b.y} r={2.4} fill={b.color} stroke="#14532d" strokeWidth={0.6} />
      ))}
    </G>
  );
}

/** Bow on the hood (replaces the scoop) with a little holly. */
function XmasBow() {
  return (
    <G>
      <Path d="M50 32 C42 22 34 24 36 31 C37 36 44 35 50 32 Z" fill="#facc15" stroke="#a16207" strokeWidth={0.8} />
      <Path d="M50 32 C58 22 66 24 64 31 C63 36 56 35 50 32 Z" fill="#facc15" stroke="#a16207" strokeWidth={0.8} />
      <Path d="M48 33 L43 44 L47 42 L49 46 Z" fill="#eab308" />
      <Path d="M52 33 L57 44 L53 42 L51 46 Z" fill="#eab308" />
      <Circle cx={50} cy={32} r={3.2} fill="#fde047" stroke="#a16207" strokeWidth={0.8} />
      <Path d="M30 16 C27 12 23 14 24 18 C21 19 22 23 26 22 C27 25 31 23 30 20 Z" fill="#15803d" />
      <Circle cx={30} cy={19} r={1.6} fill="#dc2626" />
      <Circle cx={32} cy={21} r={1.3} fill="#dc2626" />
    </G>
  );
}

const STARS: [number, number, number][] = [
  [22, 40, 1.2], [70, 30, 0.9], [34, 64, 0.8], [62, 70, 1.3], [18, 100, 1], [82, 96, 0.8],
  [40, 118, 1.1], [64, 124, 0.7], [26, 140, 0.9], [76, 150, 1.2], [50, 22, 0.7], [86, 128, 0.9],
];

/** Galaxy livery: a nebula swirl and scattered stars. */
function StarsLivery() {
  return (
    <G>
      <Path d="M10 40 C40 60 30 90 70 100 C90 104 92 130 80 150" stroke="#c084fc" strokeWidth={14} strokeOpacity={0.28} fill="none" strokeLinecap="round" />
      <Path d="M88 30 C60 50 70 80 36 96 C16 106 14 130 30 160" stroke="#38bdf8" strokeWidth={9} strokeOpacity={0.22} fill="none" strokeLinecap="round" />
      {STARS.map(([x, y, r], i) => (
        <Circle key={i} cx={x} cy={y} r={r} fill="#f8fafc" opacity={0.9} />
      ))}
      <Path d="M58 48 L59 52 L63 53 L59 54 L58 58 L57 54 L53 53 L57 52 Z" fill="#fef9c3" />
      <Path d="M30 120 L30.8 123 L34 124 L30.8 125 L30 128 L29.2 125 L26 124 L29.2 123 Z" fill="#fef9c3" />
    </G>
  );
}

/** Inferno livery: hot-rod flames licking back from the nose over the hood and sides. */
function FlamesLivery() {
  const flame =
    'M14 4 L86 4 L86 40 C80 58 76 44 72 62 C68 46 64 70 58 52 C54 74 50 50 46 72 C42 52 38 70 33 48 C29 66 24 44 20 60 C16 46 14 52 14 40 Z';
  return (
    <G>
      <Path d={flame} fill="#ea580c" />
      <Path d={flame} fill="#facc15" transform="translate(50 6) scale(0.72) translate(-50 0)" />
      <Path d="M12 80 C16 96 12 110 18 128 C14 112 20 98 14 82 Z" fill="#f97316" opacity={0.9} />
      <Path d="M88 80 C84 96 88 110 82 128 C86 112 80 98 86 82 Z" fill="#f97316" opacity={0.9} />
    </G>
  );
}

/** Golden cookie badge that replaces the hood scoop. */
function CookieEmblem({ id }: { id: string }) {
  return (
    <G>
      <Circle cx={50} cy={32} r={10.5} fill="#1a0b05" opacity={0.5} />
      <Circle cx={50} cy={31} r={10} fill={`url(#${id})`} stroke="#fde68a" strokeWidth={1.2} />
      <Chip x={46} y={28} r={1.8} />
      <Chip x={54} y={30} r={1.6} />
      <Chip x={48} y={35} r={1.5} />
      <Chip x={54.5} y={35.5} r={1.1} />
      <Path d="M43 26 C45 23 48 22 51 22" stroke="#fff7d6" strokeWidth={1} strokeLinecap="round" fill="none" opacity={0.8} />
    </G>
  );
}

export const SportsCarArt = memo(function SportsCarArt({
  width,
  height,
  skin = CLASSIC_SKIN,
}: SizeProps & { skin?: SkinStyle }) {
  const ids = useCarIds('sport');
  const body =
    'M50 3 C64 3 76 6 80 14 L84 30 C86 36 86 44 85 50 C84 60 82 66 82 72 C82 84 88 96 90 108 L91 150 C91 164 84 172 70 173 L30 173 C16 172 9 164 9 150 L10 108 C12 96 18 84 18 72 C18 66 16 60 15 50 C14 44 14 36 16 30 L20 14 C24 6 36 3 50 3 Z';
  const color = skin.body;
  const dark = shade(color, -0.55);
  const stripe = skin.stripe;
  const wing = skin.accent;
  const cookie = skin.pattern === 'cookie';
  const xmas = skin.pattern === 'xmas';
  const glaze = `${ids.body}cg`;
  const glazeHi = '#a0683f';
  const emblem = `${ids.body}ce`;

  return (
    <Svg width={width} height={height} viewBox={VB} preserveAspectRatio="none">
      <CarDefs ids={ids} color={color} body={body} tail={skin.tail} led={skin.led} />
      {cookie && (
        <Defs>
          <LinearGradient id={glaze} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1f0d05" />
            <Stop offset="0.35" stopColor="#5a2d14" />
            <Stop offset="0.5" stopColor="#6b3a1c" />
            <Stop offset="0.7" stopColor="#4a2410" />
            <Stop offset="1" stopColor="#1f0d05" />
          </LinearGradient>
          <RadialGradient id={emblem} cx="40%" cy="35%" r="70%">
            <Stop offset="0" stopColor="#fde68a" />
            <Stop offset="0.55" stopColor="#e0a14a" />
            <Stop offset="1" stopColor="#8a5222" />
          </RadialGradient>
        </Defs>
      )}
      <Wheels front={24} rear={118} inset={6} w={10} h={30} />
      <Mirror x={17} y={60} color={skin.stripeStyle === 'side' ? skin.accent : color} />
      <Mirror x={83} y={60} color={skin.stripeStyle === 'side' ? skin.accent : color} flip />

      <Body ids={ids} d={body}>
        {/* Roof panel, then stripes over the whole length */}
        <Path d="M28 80 C40 77 60 77 72 80 L72 110 C60 112 40 112 28 110 Z" fill={shade(color, -0.12)} />
        <Stripes skin={skin} />
        {cookie && <CookieLivery glaze={glaze} glazeHi={glazeHi} />}
        {xmas && <XmasLivery />}
        {skin.pattern === 'stars' && <StarsLivery />}
        {skin.pattern === 'flames' && <FlamesLivery />}
        {/* Hood bulge highlight */}
        <Ellipse cx={50} cy={30} rx={20} ry={16} fill={`url(#${ids.sheen})`} />
        <Ellipse cx={50} cy={94} rx={18} ry={14} fill={`url(#${ids.sheen})`} />
        {/* Rear fender intakes */}
        <Path d="M12 96 L18 92 L19 108 L12 110 Z" fill="#0b0d12" />
        <Path d="M88 96 L82 92 L81 108 L88 110 Z" fill="#0b0d12" />
        {/* Front fender vents */}
        <G stroke="#0b0d12" strokeWidth={1.4} strokeLinecap="round">
          <Path d="M16 54 L20 52 M16 58 L20 56 M16 62 L20 60" />
          <Path d="M84 54 L80 52 M84 58 L80 56 M84 62 L80 60" />
        </G>
      </Body>

      {/* Front splitter */}
      <Path d="M21 11 C34 5 66 5 79 11 L80 14 C70 10 30 10 20 14 Z" fill="#0b0d12" />
      {/* Hood scoop */}
      {cookie ? (
        <CookieEmblem id={emblem} />
      ) : xmas ? (
        <XmasBow />
      ) : (
        <>
          <Path d="M42 26 L58 26 L56.5 41 L43.5 41 Z" fill={skin.stripeStyle === 'single' ? shade(stripe, -0.4) : dark} />
          <G stroke="#000" strokeOpacity={0.55} strokeWidth={1}>
            <Path d="M44 30 L56 30 M44 33.5 L56 33.5 M44.5 37 L55.5 37" />
          </G>
        </>
      )}
      {/* Panel seams */}
      <Path d="M17 52 C35 48 65 48 83 52" stroke="#000" strokeOpacity={0.35} strokeWidth={0.7} fill="none" />
      <Path d="M20 132 C38 129 62 129 80 132" stroke="#000" strokeOpacity={0.35} strokeWidth={0.7} fill="none" />

      <Headlight ids={ids} d="M19 17 L35 10.5 L37.5 16.5 L22 24.5 Z" led="M22.5 20 L34.5 14" halo={skin.led} />
      <Headlight ids={ids} d="M81 17 L65 10.5 L62.5 16.5 L78 24.5 Z" led="M77.5 20 L65.5 14" halo={skin.led} />
      {skin.strobes && (
        // Hidden grille strobes of an unmarked interceptor.
        <G>
          <Rect x={39} y={6.5} width={8} height={2.6} rx={1.2} fill="#ef4444" />
          <Rect x={53} y={6.5} width={8} height={2.6} rx={1.2} fill="#3b82f6" />
          <Rect x={39} y={6.5} width={8} height={2.6} rx={1.2} fill="#fecaca" opacity={0.5} />
          <Rect x={53} y={6.5} width={8} height={2.6} rx={1.2} fill="#bfdbfe" opacity={0.5} />
        </G>
      )}

      {/* Greenhouse */}
      <Path d="M23 57 C37 51 63 51 77 57 L72.5 80 C60 77 40 77 27.5 80 Z" fill={`url(#${ids.glass})`} />
      <GlassStreaks x1={27} y1={53} x2={73} y2={79} />
      <Path d="M23 61 L27.5 80 L27.5 110 L24.5 122 L21.5 118 L20.5 65 Z" fill={`url(#${ids.glassSide})`} />
      <Path d="M77 61 L72.5 80 L72.5 110 L75.5 122 L78.5 118 L79.5 65 Z" fill={`url(#${ids.glassSide})`} />
      <Rect x={45} y={82} width={10} height={7} rx={2} fill={dark} />
      <Path d="M27.5 110 C40 112.5 60 112.5 72.5 110 L75.5 126 C60 130 40 130 24.5 126 Z" fill={`url(#${ids.glass})`} />
      <G stroke={skin.tail} strokeOpacity={0.25} strokeWidth={0.5}>
        <Path d="M30 116 L70 116 M29 120 L71 120 M28 124 L72 124" />
      </G>

      {/* Engine-cover vents */}
      <G fill="#0b0d12">
        <Rect x={30} y={134} width={8} height={1.6} rx={0.8} />
        <Rect x={30} y={137.5} width={8} height={1.6} rx={0.8} />
        <Rect x={62} y={134} width={8} height={1.6} rx={0.8} />
        <Rect x={62} y={137.5} width={8} height={1.6} rx={0.8} />
      </G>

      {/* Rear wing */}
      <Rect x={7} y={140} width={5} height={18} rx={1.5} fill="#111318" />
      <Rect x={88} y={140} width={5} height={18} rx={1.5} fill="#111318" />
      <Path d="M8 145 L92 145 L91 154 L9 154 Z" fill={wing} />
      <Path d="M9 145.6 L91 145.6" stroke="#ffffff" strokeOpacity={0.3} strokeWidth={1} />
      {skin.stripeStyle !== 'side' && <Stripes skin={skin} y={145} h={9} opacity={0.85} />}
      {skin.stripeStyle === 'side' && <Path d="M9 152.5 L91 152.5" stroke={stripe} strokeWidth={1.4} />}
      {cookie && (
        <Path
          d="M10 147 L16 152 L22 147 L28 152 L34 147 L40 152 L46 147 L52 152 L58 147 L64 152 L70 147 L76 152 L82 147 L88 152"
          stroke={CREAM}
          strokeWidth={1.3}
          strokeLinejoin="round"
          fill="none"
        />
      )}

      {/* Light bar + diffuser + exhausts */}
      <Path d="M15 164 L85 164 L83 169 L17 169 Z" fill={`url(#${ids.tail})`} />
      <Path d="M18 166.3 L82 166.3" stroke={shade(skin.tail, 0.7)} strokeWidth={0.9} />
      <Path d="M24 170 L76 170 L74 175 L26 175 Z" fill="#0b0d12" />
      <Ellipse cx={42} cy={172} rx={3} ry={1.8} fill={`url(#${ids.chrome})`} />
      <Ellipse cx={58} cy={172} rx={3} ry={1.8} fill={`url(#${ids.chrome})`} />
      <Ellipse cx={42} cy={172} rx={1.8} ry={1} fill="#111" />
      <Ellipse cx={58} cy={172} rx={1.8} ry={1} fill="#111" />
    </Svg>
  );
});

// ---------------------------------------------------------------------------
// Police interceptor: black-and-white livery, push bar, LED light bar, roof number.

export const PoliceCarArt = memo(function PoliceCarArt({ width, height }: SizeProps) {
  const ids = useCarIds('pol');
  const body =
    'M20 7 C34 3 66 3 80 7 C88 10 90 17 90 27 L91 60 C92 90 92 120 91 150 C91 164 86 172 74 173 L26 173 C14 172 9 164 9 150 C8 120 8 90 9 60 L10 27 C10 17 12 10 20 7 Z';
  const white = '#eef2f7';

  return (
    <Svg width={width} height={height} viewBox={VB} preserveAspectRatio="none">
      <CarDefs ids={ids} color={white} body={body} />
      <Wheels front={26} rear={122} inset={6} w={9} h={28} />
      <Mirror x={14} y={58} color="#1f2937" />
      <Mirror x={86} y={58} color="#1f2937" flip />

      <Body ids={ids} d={body}>
        {/* Black hood and trunk with a sheen */}
        <Rect x={0} y={0} width={100} height={47} fill="#0f141c" />
        <Rect x={0} y={137} width={100} height={40} fill="#0f141c" />
        <Ellipse cx={50} cy={24} rx={26} ry={14} fill={`url(#${ids.sheen})`} />
        {/* Blue door stripes */}
        <Rect x={8} y={52} width={6} height={80} fill="#1d4ed8" />
        <Rect x={86} y={52} width={6} height={80} fill="#1d4ed8" />
        <Rect x={14} y={52} width={1.5} height={80} fill="#facc15" />
        <Rect x={84.5} y={52} width={1.5} height={80} fill="#facc15" />
      </Body>

      {/* Push bar */}
      <Rect x={22} y={0.5} width={56} height={5} rx={2} fill="#1f2937" />
      <G stroke="#374151" strokeWidth={1.4}>
        <Path d="M30 1 L30 6 M40 1 L40 6 M50 1 L50 6 M60 1 L60 6 M70 1 L70 6" />
      </G>
      <Rect x={33} y={1.5} width={5} height={2.5} rx={1} fill="#ef4444" />
      <Rect x={62} y={1.5} width={5} height={2.5} rx={1} fill="#3b82f6" />

      <Headlight ids={ids} d="M15 11 L32 9 L32 17 L15 18 Z" led="M17.5 14 L29.5 12.5" />
      <Headlight ids={ids} d="M85 11 L68 9 L68 17 L85 18 Z" led="M82.5 14 L70.5 12.5" />
      <SvgText x={50} y={32} fontSize={8.5} fontWeight="bold" fill="#f8fafc" textAnchor="middle" letterSpacing={1}>
        POLICJA
      </SvgText>
      <Path d="M14 46 C35 43 65 43 86 46" stroke="#000" strokeOpacity={0.5} strokeWidth={0.7} fill="none" />

      {/* Glass */}
      <Path d="M20 50 C36 45 64 45 80 50 L76 72 C60 69 40 69 24 72 Z" fill={`url(#${ids.glass})`} />
      <GlassStreaks x1={24} y1={47} x2={76} y2={71} />
      <Circle cx={21} cy={56} r={2.2} fill={`url(#${ids.chrome})`} />
      <Path d="M20 54 L24 72 L24 112 L21 126 L18 122 L17 58 Z" fill={`url(#${ids.glassSide})`} />
      <Path d="M80 54 L76 72 L76 112 L79 126 L82 122 L83 58 Z" fill={`url(#${ids.glassSide})`} />
      <Rect x={24} y={72} width={52} height={40} fill={white} />
      <Ellipse cx={50} cy={92} rx={22} ry={16} fill={`url(#${ids.sheen})`} />

      {/* LED light bar */}
      <Rect x={15} y={85} width={70} height={14} rx={4} fill="#111827" />
      {[0, 1, 2, 3].map((i) => (
        <Rect key={`r${i}`} x={17.5 + i * 8} y={87.5} width={6.5} height={9} rx={1.5} fill="#b91c1c" />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Rect key={`b${i}`} x={51 + i * 8} y={87.5} width={6.5} height={9} rx={1.5} fill="#1d4ed8" />
      ))}
      <Rect x={16} y={86} width={68} height={2.5} rx={1.2} fill="#ffffff" opacity={0.28} />
      <SvgText x={50} y={109} fontSize={10} fontWeight="bold" fill="#1e3a8a" textAnchor="middle">
        07
      </SvgText>

      <Path d="M24 112 C40 115 60 115 76 112 L79 128 C60 132 40 132 21 128 Z" fill={`url(#${ids.glass})`} />
      <Path d="M70 142 L76 160" stroke="#9ca3af" strokeWidth={0.8} />
      <Path d="M16 164 L36 166 L36 170 L18 169 Z" fill={`url(#${ids.tail})`} />
      <Path d="M84 164 L64 166 L64 170 L82 169 Z" fill={`url(#${ids.tail})`} />
    </Svg>
  );
});

// ---------------------------------------------------------------------------
// Civilian traffic.

export type TrafficVariant = 'sedan' | 'hatch' | 'suv' | 'pickup' | 'taxi' | 'van';

interface TrafficProps extends SizeProps {
  color: string;
  variant: TrafficVariant;
}

const SEDAN_BODY =
  'M22 7 C34 3 66 3 78 7 C86 10 89 17 89 28 L90 60 C91 90 91 120 90 148 C90 164 85 172 74 173 L26 173 C15 172 10 164 10 148 C9 120 9 90 10 60 L11 28 C11 17 14 10 22 7 Z';
const HATCH_BODY =
  'M24 14 C35 10 65 10 76 14 C85 17 88 24 88 34 L89 64 C90 90 90 120 89 146 C89 158 85 164 74 165 L26 165 C15 164 11 158 11 146 C10 120 10 90 11 64 L12 34 C12 24 15 17 24 14 Z';
const SUV_BODY =
  'M16 8 C30 4 70 4 84 8 C90 10 92 16 92 26 L92 156 C92 168 88 173 78 173 L22 173 C12 173 8 168 8 156 L8 26 C8 16 10 10 16 8 Z';

function Taillights({ ids, y = 164 }: { ids: CarIds; y?: number }) {
  return (
    <>
      <Path d={`M15 ${y} L33 ${y + 2} L33 ${y + 6} L17 ${y + 5} Z`} fill={`url(#${ids.tail})`} />
      <Path d={`M85 ${y} L67 ${y + 2} L67 ${y + 6} L83 ${y + 5} Z`} fill={`url(#${ids.tail})`} />
    </>
  );
}

function Sedan({ ids, color, variant }: { ids: CarIds; color: string; variant: 'sedan' | 'taxi' }) {
  return (
    <>
      <Wheels />
      <Mirror x={14} y={58} color={color} />
      <Mirror x={86} y={58} color={color} flip />
      <Body ids={ids} d={SEDAN_BODY}>
        <Ellipse cx={50} cy={26} rx={26} ry={16} fill={`url(#${ids.sheen})`} />
        <Rect x={24} y={73} width={52} height={41} fill={shade(color, -0.1)} />
        <Ellipse cx={50} cy={92} rx={22} ry={16} fill={`url(#${ids.sheen})`} />
        {variant === 'taxi' && (
          <G>
            {Array.from({ length: 10 }, (_, i) => (
              <Rect key={i} x={9} y={56 + i * 7} width={4} height={3.5} fill={i % 2 ? '#111' : '#f8fafc'} />
            ))}
            {Array.from({ length: 10 }, (_, i) => (
              <Rect key={`r${i}`} x={87} y={56 + i * 7} width={4} height={3.5} fill={i % 2 ? '#111' : '#f8fafc'} />
            ))}
          </G>
        )}
      </Body>
      <Path d="M44 9 L56 9 L55 13 L45 13 Z" fill="#111827" />
      <Headlight ids={ids} d="M15 12 L32 9 L33 16 L15 18 Z" led="M18 14.5 L30 12.5" />
      <Headlight ids={ids} d="M85 12 L68 9 L67 16 L85 18 Z" led="M82 14.5 L70 12.5" />
      <Path d="M15 46 C35 43 65 43 85 46" stroke="#000" strokeOpacity={0.35} strokeWidth={0.7} fill="none" />
      <Path d="M21 51 C36 46 64 46 79 51 L75.5 73 C60 70 40 70 24.5 73 Z" fill={`url(#${ids.glass})`} />
      <GlassStreaks x1={25} y1={48} x2={75} y2={72} />
      <Path d="M20.5 55 L24.5 73 L24.5 114 L21.5 127 L18.5 123 L17.5 59 Z" fill={`url(#${ids.glassSide})`} />
      <Path d="M79.5 55 L75.5 73 L75.5 114 L78.5 127 L81.5 123 L82.5 59 Z" fill={`url(#${ids.glassSide})`} />
      <Path d="M24.5 114 C40 117 60 117 75.5 114 L78.5 130 C60 134 40 134 21.5 130 Z" fill={`url(#${ids.glass})`} />
      <Path d="M14 140 C35 137 65 137 86 140" stroke="#000" strokeOpacity={0.35} strokeWidth={0.7} fill="none" />
      {variant === 'taxi' && (
        <G>
          <Rect x={33} y={86} width={34} height={12} rx={3} fill="#111827" />
          <Rect x={34.5} y={87.5} width={31} height={9} rx={2} fill="#fef9c3" />
          <SvgText x={50} y={95} fontSize={7.5} fontWeight="bold" fill="#111827" textAnchor="middle">
            TAXI
          </SvgText>
        </G>
      )}
      <Taillights ids={ids} />
    </>
  );
}

function Hatch({ ids, color }: { ids: CarIds; color: string }) {
  return (
    <>
      <Wheels front={30} rear={118} />
      <Mirror x={15} y={62} color={color} />
      <Mirror x={85} y={62} color={color} flip />
      <Body ids={ids} d={HATCH_BODY}>
        <Ellipse cx={50} cy={32} rx={26} ry={14} fill={`url(#${ids.sheen})`} />
        <Rect x={25} y={76} width={50} height={52} fill={shade(color, -0.1)} />
        <Ellipse cx={50} cy={98} rx={22} ry={18} fill={`url(#${ids.sheen})`} />
      </Body>
      <Headlight ids={ids} d="M16 19 L32 16 L33 23 L16 25 Z" led="M19 21.5 L30 19.5" />
      <Headlight ids={ids} d="M84 19 L68 16 L67 23 L84 25 Z" led="M81 21.5 L70 19.5" />
      <Path d="M21 54 C36 49 64 49 79 54 L75 76 C60 73 40 73 25 76 Z" fill={`url(#${ids.glass})`} />
      <GlassStreaks x1={25} y1={51} x2={75} y2={75} />
      <Path d="M20.5 58 L25 76 L25 128 L21 140 L18.5 136 L17.5 62 Z" fill={`url(#${ids.glassSide})`} />
      <Path d="M79.5 58 L75 76 L75 128 L79 140 L81.5 136 L82.5 62 Z" fill={`url(#${ids.glassSide})`} />
      {/* Roof spoiler + steep rear glass */}
      <Rect x={24} y={126} width={52} height={5} rx={2} fill={shade(color, -0.45)} />
      <Path d="M24 131 L76 131 L79 150 L21 150 Z" fill={`url(#${ids.glass})`} />
      <Taillights ids={ids} y={152} />
    </>
  );
}

function Suv({ ids, color }: { ids: CarIds; color: string }) {
  return (
    <>
      <Wheels inset={4} w={10} h={30} />
      <Mirror x={10} y={56} color={color} />
      <Mirror x={90} y={56} color={color} flip />
      <Body ids={ids} d={SUV_BODY}>
        <Ellipse cx={50} cy={24} rx={28} ry={14} fill={`url(#${ids.sheen})`} />
        <Rect x={20} y={70} width={60} height={72} fill={shade(color, -0.12)} />
      </Body>
      {/* Grille */}
      <Rect x={34} y={6} width={32} height={7} rx={2} fill="#111827" />
      <G stroke="#4b5563" strokeWidth={0.8}>
        <Path d="M36 9.5 L64 9.5" />
      </G>
      <Headlight ids={ids} d="M12 11 L30 9 L30 17 L12 18 Z" led="M14.5 14 L27.5 12.5" />
      <Headlight ids={ids} d="M88 11 L70 9 L70 17 L88 18 Z" led="M85.5 14 L72.5 12.5" />
      <Path d="M17 49 C35 44 65 44 83 49 L80 70 C60 67 40 67 20 70 Z" fill={`url(#${ids.glass})`} />
      <GlassStreaks x1={20} y1={46} x2={80} y2={69} />
      <Path d="M16 53 L20 70 L20 142 L16 150 L13 146 L13 57 Z" fill={`url(#${ids.glassSide})`} />
      <Path d="M84 53 L80 70 L80 142 L84 150 L87 146 L87 57 Z" fill={`url(#${ids.glassSide})`} />
      {/* Sunroof + rails */}
      <Rect x={32} y={78} width={36} height={26} rx={3} fill={`url(#${ids.glass})`} />
      <GlassStreaks x1={32} y1={78} x2={68} y2={104} />
      <G stroke="#1f2937" strokeWidth={2.6} strokeLinecap="round">
        <Path d="M24 76 L24 138 M76 76 L76 138" />
      </G>
      <G stroke="#9ca3af" strokeWidth={0.8} strokeLinecap="round">
        <Path d="M24 76 L24 138 M76 76 L76 138" />
      </G>
      <Path d="M20 142 L80 142 L82 158 L18 158 Z" fill={`url(#${ids.glass})`} />
      <Taillights ids={ids} y={162} />
    </>
  );
}

function Pickup({ ids, color }: { ids: CarIds; color: string }) {
  const cab =
    'M16 8 C30 4 70 4 84 8 C90 10 91 16 91 26 L91 92 L9 92 L9 26 C9 16 10 10 16 8 Z';
  return (
    <>
      <Wheels inset={4} w={10} h={30} rear={124} />
      <Mirror x={11} y={54} color={color} />
      <Mirror x={89} y={54} color={color} flip />
      <Body ids={ids} d={cab}>
        <Ellipse cx={50} cy={24} rx={28} ry={14} fill={`url(#${ids.sheen})`} />
        <Rect x={21} y={70} width={58} height={22} fill={shade(color, -0.12)} />
      </Body>
      <Rect x={33} y={6} width={34} height={8} rx={2} fill="#111827" />
      <Rect x={33} y={8.6} width={34} height={1.4} fill={`url(#${ids.chrome})`} />
      <Headlight ids={ids} d="M13 11 L30 9 L30 17 L13 18 Z" led="M15.5 14 L27.5 12.5" />
      <Headlight ids={ids} d="M87 11 L70 9 L70 17 L87 18 Z" led="M84.5 14 L72.5 12.5" />
      <Path d="M17 47 C35 42 65 42 83 47 L80 70 C60 67 40 67 20 70 Z" fill={`url(#${ids.glass})`} />
      <GlassStreaks x1={20} y1={44} x2={80} y2={69} />
      <Path d="M21 88 L79 88 L79 92 L21 92 Z" fill={`url(#${ids.glass})`} />
      {/* Bed */}
      <Path d="M9 95 L91 95 L91 162 C91 170 87 173 80 173 L20 173 C13 173 9 170 9 162 Z" fill={shade(color, -0.25)} />
      <Rect x={15} y={99} width={70} height={66} rx={3} fill="#1b1e24" />
      <G stroke="#2c3038" strokeWidth={2}>
        {Array.from({ length: 6 }, (_, i) => (
          <Path key={i} d={`M${22 + i * 11.2} 102 L${22 + i * 11.2} 162`} />
        ))}
      </G>
      <Rect x={9} y={95} width={4} height={74} fill={shade(color, 0.1)} />
      <Rect x={87} y={95} width={4} height={74} fill={shade(color, -0.4)} />
      <Rect x={10} y={166} width={80} height={6} rx={2} fill={shade(color, -0.1)} />
      <Rect x={13} y={167} width={14} height={4} rx={1} fill={`url(#${ids.tail})`} />
      <Rect x={73} y={167} width={14} height={4} rx={1} fill={`url(#${ids.tail})`} />
    </>
  );
}

function Van({ ids, color }: { ids: CarIds; color: string }) {
  const cab = 'M16 6 C30 2 70 2 84 6 C90 9 91 15 91 26 L91 50 L9 50 L9 26 C9 15 10 9 16 6 Z';
  return (
    <>
      <Wheels inset={4} w={10} h={30} />
      <Mirror x={10} y={34} color={color} />
      <Mirror x={90} y={34} color={color} flip />
      <Body ids={ids} d={cab}>
        <Ellipse cx={50} cy={16} rx={30} ry={10} fill={`url(#${ids.sheen})`} />
      </Body>
      <Headlight ids={ids} d="M13 9 L30 7 L30 14 L13 15 Z" led="M15.5 11.5 L27.5 10" />
      <Headlight ids={ids} d="M87 9 L70 7 L70 14 L87 15 Z" led="M84.5 11.5 L72.5 10" />
      <Path d="M15 24 C35 19 65 19 85 24 L83 44 L17 44 Z" fill={`url(#${ids.glass})`} />
      <GlassStreaks x1={17} y1={21} x2={83} y2={44} />
      {/* Cargo box */}
      <Rect x={6} y={52} width={88} height={121} rx={4} fill="#d6dbe2" />
      <Rect x={6} y={52} width={88} height={121} rx={4} fill={`url(#${ids.light})`} />
      <Rect x={6} y={52} width={6} height={121} rx={3} fill="#ffffff" opacity={0.35} />
      <Rect x={88} y={52} width={6} height={121} rx={3} fill="#000" opacity={0.2} />
      <G stroke="#9aa3ae" strokeWidth={1}>
        {Array.from({ length: 7 }, (_, i) => (
          <Path key={i} d={`M8 ${66 + i * 15} L92 ${66 + i * 15}`} />
        ))}
      </G>
      <Rect x={20} y={100} width={60} height={22} rx={3} fill={color} />
      <SvgText x={50} y={115} fontSize={9} fontWeight="bold" fill="#f8fafc" textAnchor="middle">
        EXPRES
      </SvgText>
      <Rect x={8} y={168} width={14} height={4} rx={1} fill={`url(#${ids.tail})`} />
      <Rect x={78} y={168} width={14} height={4} rx={1} fill={`url(#${ids.tail})`} />
    </>
  );
}

export const TrafficCarArt = memo(function TrafficCarArt({ width, height, color, variant }: TrafficProps) {
  const ids = useCarIds('car');
  const clipBody =
    variant === 'hatch' ? HATCH_BODY : variant === 'suv' || variant === 'pickup' || variant === 'van' ? SUV_BODY : SEDAN_BODY;
  const paint = variant === 'taxi' ? '#facc15' : color;
  return (
    <Svg width={width} height={height} viewBox={VB} preserveAspectRatio="none">
      <CarDefs ids={ids} color={paint} body={clipBody} />
      {(variant === 'sedan' || variant === 'taxi') && <Sedan ids={ids} color={paint} variant={variant} />}
      {variant === 'hatch' && <Hatch ids={ids} color={paint} />}
      {variant === 'suv' && <Suv ids={ids} color={paint} />}
      {variant === 'pickup' && <Pickup ids={ids} color={paint} />}
      {variant === 'van' && <Van ids={ids} color={paint} />}
    </Svg>
  );
});

// ---------------------------------------------------------------------------
// Road hazards.

/** Traffic cone seen from above: rubber base, cone with reflective bands. */
export const ConeArt = memo(function ConeArt({ size }: { size: number }) {
  const id = useSvgId('cone');
  return (
    <Svg width={size} height={size} viewBox="-4 -4 48 48">
      <Defs>
        <LinearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fb923c" />
          <Stop offset="1" stopColor="#9a3412" />
        </LinearGradient>
        <RadialGradient id={`${id}c`} cx="38%" cy="34%" r="70%">
          <Stop offset="0" stopColor="#fed7aa" />
          <Stop offset="0.35" stopColor="#fb923c" />
          <Stop offset="0.8" stopColor="#ea580c" />
          <Stop offset="1" stopColor="#9a3412" />
        </RadialGradient>
        <LinearGradient id={`${id}w`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ffffff" />
          <Stop offset="0.6" stopColor="#e2e8f0" />
          <Stop offset="1" stopColor="#94a3b8" />
        </LinearGradient>
        <RadialGradient id={`${id}s`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#000" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {/* Contact shadow */}
      <Ellipse cx={23} cy={24} rx={24} ry={24} fill={`url(#${id}s)`} />
      {/* Base */}
      <Rect x={3} y={3} width={34} height={34} rx={8} fill="#431407" />
      <Rect x={3.5} y={3.5} width={33} height={33} rx={7.5} fill={`url(#${id}b)`} opacity={0.9} />
      <Path d="M8 5 L32 5" stroke="#fff" strokeOpacity={0.35} strokeWidth={1} strokeLinecap="round" />
      <Circle cx={6} cy={6} r={1} fill="#431407" />
      <Circle cx={34} cy={34} r={1} fill="#431407" />
      {/* Cone body, offset slightly to fake height */}
      <Circle cx={20.5} cy={21} r={15.5} fill="#000" opacity={0.3} />
      <Circle cx={19} cy={19} r={15} fill={`url(#${id}c)`} />
      <Circle cx={19} cy={19} r={10.2} fill="none" stroke={`url(#${id}w)`} strokeWidth={3.6} />
      <Circle cx={18.6} cy={18.6} r={5.8} fill="none" stroke={`url(#${id}w)`} strokeWidth={2} />
      <Circle cx={18.3} cy={18.3} r={2.6} fill="#fdba74" />
      <Circle cx={17.5} cy={17.4} r={1.1} fill="#fff" opacity={0.85} />
      <Path d="M10 12 A12 12 0 0 1 16 7.5" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.2} fill="none" strokeLinecap="round" />
    </Svg>
  );
});

/** Road barricade: A-frame legs, reflective chevron board and two warning lamps. */
export const BarrierArt = memo(function BarrierArt({ width, height }: SizeProps) {
  const id = useSvgId('bar');
  const stripes = Array.from({ length: 12 }, (_, i) => {
    const x = i * 11 - 10;
    return `${x},23 ${x + 9},7 ${x + 15},7 ${x + 6},23`;
  });
  return (
    <Svg width={width} height={height} viewBox="0 0 105 30" preserveAspectRatio="none">
      <Defs>
        <ClipPath id={`${id}c`}>
          <Rect x={3} y={7} width={99} height={16} rx={3} />
        </ClipPath>
        <LinearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffffff" />
          <Stop offset="1" stopColor="#cbd5e1" />
        </LinearGradient>
        <LinearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#f87171" />
          <Stop offset="1" stopColor="#b91c1c" />
        </LinearGradient>
        <LinearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#6b7280" />
          <Stop offset="0.5" stopColor="#d1d5db" />
          <Stop offset="1" stopColor="#4b5563" />
        </LinearGradient>
      </Defs>
      {/* Shadow */}
      <Rect x={5} y={10} width={99} height={19} rx={4} fill="#000" opacity={0.35} />
      {/* A-frame legs */}
      {[10, 89].map((x) => (
        <G key={x}>
          <Rect x={x - 1} y={1} width={8} height={28} rx={1.5} fill="#1f2937" />
          <Rect x={x} y={2} width={6} height={26} rx={1} fill={`url(#${id}m)`} />
          <Rect x={x - 2} y={0} width={10} height={3} rx={1} fill="#111827" />
          <Rect x={x - 2} y={27} width={10} height={3} rx={1} fill="#111827" />
        </G>
      ))}
      {/* Board */}
      <Rect x={3} y={7} width={99} height={16} rx={3} fill={`url(#${id}w)`} />
      <G clipPath={`url(#${id}c)`}>
        {stripes.map((p) => (
          <Polygon key={p} points={p} fill={`url(#${id}r)`} />
        ))}
        <Rect x={3} y={7} width={99} height={3.5} fill="#fff" opacity={0.35} />
        <Rect x={3} y={20} width={99} height={3} fill="#000" opacity={0.2} />
      </G>
      <Rect x={3} y={7} width={99} height={16} rx={3} fill="none" stroke="#0f172a" strokeWidth={1.2} />
      {/* Lamp housings */}
      {[13, 92].map((x) => (
        <G key={`l${x}`}>
          <Circle cx={x} cy={5} r={4.4} fill="#1f2937" />
          <Circle cx={x} cy={5} r={3.2} fill="#d97706" />
          <Circle cx={x - 1} cy={4} r={1.1} fill="#fef3c7" opacity={0.8} />
        </G>
      ))}
    </Svg>
  );
});
