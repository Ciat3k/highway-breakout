import Svg, { Circle, Defs, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import type { PickupKind } from '../game/types';
import { useSvgId } from './svgId';

export const PICKUP_COLORS: Record<PickupKind, { main: string; light: string; dark: string }> = {
  nitro: { main: '#f97316', light: '#fed7aa', dark: '#7c2d12' },
  shield: { main: '#38bdf8', light: '#e0f2fe', dark: '#0c4a6e' },
  bonus: { main: '#facc15', light: '#fef9c3', dark: '#713f12' },
};

/** Glossy orb with an icon: double chevron (nitro), shield, or star (bonus). */
export function PickupArt({ kind, size }: { kind: PickupKind; size: number }) {
  const id = useSvgId(`pk-${kind}`);
  const c = PICKUP_COLORS[kind];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={id} cx="38%" cy="32%" r="70%">
          <Stop offset="0" stopColor={c.light} />
          <Stop offset="0.45" stopColor={c.main} />
          <Stop offset="1" stopColor={c.dark} />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={50} r={46} fill={`url(#${id})`} stroke={c.light} strokeWidth={3} />
      <Circle cx={50} cy={50} r={38} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={2} />
      {kind === 'nitro' && (
        <Path
          d="M30 52 L50 32 L70 52 M30 70 L50 50 L70 70"
          stroke="#fff"
          strokeWidth={9}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
      {kind === 'shield' && (
        <Path
          d="M50 22 L74 31 C74 54 66 68 50 78 C34 68 26 54 26 31 Z"
          fill="#fff"
          stroke={c.dark}
          strokeWidth={2}
        />
      )}
      {kind === 'bonus' && (
        <Polygon
          points="50,20 58.8,38 78.5,40.7 64.2,54.5 67.6,74.3 50,65 32.4,74.3 35.8,54.5 21.5,40.7 41.2,38"
          fill="#fff"
          stroke={c.dark}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      )}
      <Path d="M28 30 C34 20 46 16 56 18" stroke="rgba(255,255,255,0.75)" strokeWidth={5} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
