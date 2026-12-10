import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useSvgId } from '../art/svgId';
import { BASE_SPEED, MAX_SPEED } from '../game/constants';
import type { GameLayout } from '../game/types';
import type { GameSharedState } from '../game/useGameEngine';

interface EffectProps {
  game: GameSharedState;
  layout: GameLayout;
}

// ---------------------------------------------------------------------------
// Siren wash: red/blue light spilling over the screen edges, stronger as the police closes in.

const EdgeGlow = memo(function EdgeGlow({
  width,
  height,
  color,
  side,
}: {
  width: number;
  height: number;
  color: string;
  side: 'left' | 'right';
}) {
  const id = useSvgId('edge');
  const fromLeft = side === 'left';
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1={fromLeft ? '0' : '1'} y1="0" x2={fromLeft ? '1' : '0'} y2="0">
          <Stop offset="0" stopColor={color} stopOpacity={0.55} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
});

export function SirenWash({ game, layout }: EffectProps) {
  const { policeVis, sirenPhase } = game;
  const w = layout.width * 0.32;

  const red = useAnimatedStyle(() => {
    const danger = 1 - policeVis.value;
    const t = sirenPhase.value % 1;
    const on = t < 0.12 || (t > 0.2 && t < 0.32);
    return { opacity: (0.12 + danger * 0.88) * (on ? 1 : 0.15) };
  });
  const blue = useAnimatedStyle(() => {
    const danger = 1 - policeVis.value;
    const t = (sirenPhase.value + 0.5) % 1;
    const on = t < 0.12 || (t > 0.2 && t < 0.32);
    return { opacity: (0.12 + danger * 0.88) * (on ? 1 : 0.15) };
  });

  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.abs, { left: 0, top: 0 }, red]}>
        <EdgeGlow width={w} height={layout.height} color="#ff1f3d" side="left" />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.abs, { left: layout.width - w, top: 0 }, blue]}>
        <EdgeGlow width={w} height={layout.height} color="#2f6bff" side="right" />
      </Animated.View>
    </>
  );
}

// ---------------------------------------------------------------------------
// Speed streaks that fade in as the car approaches top speed.

const STREAKS = Array.from({ length: 10 }, (_, i) => ({
  xFrac: ((i * 0.618) % 1) * 0.94 + 0.03,
  phase: (i * 0.37) % 1,
  len: 60 + ((i * 53) % 90),
}));

function SpeedStreak({ game, layout, index }: EffectProps & { index: number }) {
  const { roadOffset, speed, nitroT } = game;
  const s = STREAKS[index];
  const span = layout.height + 200;
  const style = useAnimatedStyle(() => {
    const k = Math.max(0, Math.min(1, (speed.value - BASE_SPEED * 1.5) / (MAX_SPEED - BASE_SPEED * 1.5)));
    const nitro = nitroT.value > 0;
    const y = ((roadOffset.value * 1.8 + s.phase * span) % span) - 150;
    return {
      opacity: nitro ? 0.75 : k * 0.45,
      backgroundColor: nitro ? '#fdba74' : '#e2e8f0',
      transform: [{ translateY: y }, { scaleY: nitro ? 1.8 : 1 }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.streak, { left: s.xFrac * layout.width, height: s.len }, style]}
    />
  );
}

export function SpeedLines(props: EffectProps) {
  return (
    <>
      {STREAKS.map((_, i) => (
        <SpeedStreak key={i} index={i} {...props} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Crash: burst of sparks and debris plus a white flash.

const SPARKS = Array.from({ length: 16 }, (_, i) => ({
  angle: (i / 16) * Math.PI * 2 + (i % 3) * 0.35,
  speed: 140 + ((i * 47) % 160),
  size: 3 + (i % 3) * 1.5,
  color: i % 4 === 0 ? '#9ca3af' : i % 2 === 0 ? '#fde047' : '#fb923c',
}));
const SPARK_LIFE = 0.55;

function Spark({ game, index }: { game: GameSharedState; index: number }) {
  const { hitAge, hitX, hitY } = game;
  const p = SPARKS[index];
  const style = useAnimatedStyle(() => {
    const age = hitAge.value;
    if (age > SPARK_LIFE) return { opacity: 0, transform: [{ translateX: -100 }, { translateY: -100 }] };
    const d = p.speed * age * (1 - age * 0.6);
    return {
      opacity: 1 - age / SPARK_LIFE,
      transform: [
        { translateX: hitX.value + Math.cos(p.angle) * d },
        { translateY: hitY.value + Math.sin(p.angle) * d },
        { rotate: `${age * 900 + index * 30}deg` },
        { scale: 1.4 - age },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.spark, { width: p.size * 2.2, height: p.size, backgroundColor: p.color, shadowColor: p.color }, style]}
    />
  );
}

export function CrashSparks({ game }: { game: GameSharedState }) {
  const { hitAge } = game;
  const flash = useAnimatedStyle(() => ({
    opacity: Math.max(0, 0.35 * (1 - hitAge.value / 0.18)),
  }));
  return (
    <>
      {SPARKS.map((_, i) => (
        <Spark key={i} index={i} game={game} />
      ))}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, flash]} />
    </>
  );
}

/** Dark gradient at the top so the HUD always stays readable. */
export const TopShade = memo(function TopShade({ width }: { width: number }) {
  const id = useSvgId('top');
  return (
    <View pointerEvents="none" style={[styles.abs, { left: 0, top: 0 }]}>
      <Svg width={width} height={170}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#020617" stopOpacity={0.85} />
            <Stop offset="1" stopColor="#020617" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={170} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  streak: { position: 'absolute', top: 0, width: 2, borderRadius: 1, backgroundColor: '#e2e8f0' },
  spark: { position: 'absolute', left: 0, top: 0, borderRadius: 2, shadowOpacity: 1, shadowRadius: 4 },
  flash: { backgroundColor: '#fff' },
});
