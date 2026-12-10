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

export const SirenWash = memo(function SirenWash({ game, layout }: EffectProps) {
  const { policeVis, siren } = game;
  const w = layout.width * 0.32;

  // Danger is rounded to steps of 0.1, so the native opacity is updated only when it visibly changes.
  const red = useAnimatedStyle(() => {
    const danger = Math.round((1 - policeVis.value) * 10) / 10;
    return { opacity: (0.12 + danger * 0.88) * (siren.value & 1 ? 1 : 0.15) };
  });
  const blue = useAnimatedStyle(() => {
    const danger = Math.round((1 - policeVis.value) * 10) / 10;
    return { opacity: (0.12 + danger * 0.88) * (siren.value & 2 ? 1 : 0.15) };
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
});

// ---------------------------------------------------------------------------
// Speed streaks that fade in as the car approaches top speed.

const STREAKS = Array.from({ length: 10 }, (_, i) => ({
  xFrac: ((i * 0.618) % 1) * 0.94 + 0.03,
  phase: (i * 0.37) % 1,
  len: 60 + ((i * 53) % 90),
}));

/** All streaks in one static layer, drawn twice (one span apart) so it wraps seamlessly. */
const StreakLayer = memo(function StreakLayer({ width, span, color }: { width: number; span: number; color: string }) {
  return (
    <>
      {[0, span].map((off) =>
        STREAKS.map((s, i) => (
          <View
            key={`${off}-${i}`}
            style={[styles.streak, { left: s.xFrac * width, top: off + s.phase * span, height: s.len, backgroundColor: color }]}
          />
        )),
      )}
    </>
  );
});

/**
 * Speed streaks that fade in near top speed (orange and longer during nitro).
 * Two layers with one style each, instead of one style per streak.
 */
export const SpeedLines = memo(function SpeedLines({ game, layout }: EffectProps) {
  const { roadOffset, speed, nitroT } = game;
  const span = layout.height + 200;
  const white = useAnimatedStyle(() => {
    const k = Math.max(0, Math.min(1, (speed.value - BASE_SPEED * 1.5) / (MAX_SPEED - BASE_SPEED * 1.5)));
    const opacity = nitroT.value > 0 ? 0 : Math.round(k * 10) / 10 * 0.45;
    if (opacity === 0) return { opacity: 0, transform: [{ translateY: 0 }, { scaleY: 1 }] };
    return { opacity, transform: [{ translateY: ((roadOffset.value * 1.8) % span) - span - 150 }, { scaleY: 1 }] };
  });
  const orange = useAnimatedStyle(() => {
    if (nitroT.value <= 0) return { opacity: 0, transform: [{ translateY: 0 }, { scaleY: 1 }] };
    return { opacity: 0.75, transform: [{ translateY: ((roadOffset.value * 2.2) % span) - span - 150 }, { scaleY: 1.6 }] };
  });
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.streakLayer, { height: span * 2 }, white]}>
        <StreakLayer width={layout.width} span={span} color="#e2e8f0" />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.streakLayer, { height: span * 2 }, orange]}>
        <StreakLayer width={layout.width} span={span} color="#fdba74" />
      </Animated.View>
    </>
  );
});

// ---------------------------------------------------------------------------
// Crash: burst of sparks and debris plus a white flash.

// 10 sparks (was 16); their styles do work only for half a second after a crash.
const SPARKS = Array.from({ length: 10 }, (_, i) => ({
  angle: (i / 10) * Math.PI * 2 + (i % 3) * 0.35,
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
      style={[styles.spark, { width: p.size * 2.2, height: p.size, backgroundColor: p.color }, style]}
    />
  );
}

export const CrashSparks = memo(function CrashSparks({ game }: { game: GameSharedState }) {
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
});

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
  streak: { position: 'absolute', width: 2, borderRadius: 1 },
  streakLayer: { position: 'absolute', left: 0, right: 0, top: 0 },
  spark: { position: 'absolute', left: 0, top: 0, borderRadius: 2 },
  flash: { backgroundColor: '#fff' },
});
