import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { GameLayout } from '../game/types';
import type { GameSharedState } from '../game/useGameEngine';

/*
 * Cheap weather: every drop and flake is a plain static View, laid out once in a tile that is
 * drawn twice (one tile apart) so it wraps. Each layer is moved by a single animated style,
 * and when the weather is clear the styles return a constant, so nothing is sent to the view.
 */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Particle {
  x: number;
  y: number;
  s: number;
}

function makeParticles(seed: number, count: number): Particle[] {
  const rand = mulberry32(seed);
  return Array.from({ length: count }, () => ({ x: rand(), y: rand(), s: rand() }));
}

const RAIN = makeParticles(7, 34);
const SNOW_NEAR = makeParticles(11, 18);
const SNOW_FAR = makeParticles(23, 26);

const ParticleTile = memo(function ParticleTile({
  width,
  span,
  kind,
  particles,
}: {
  width: number;
  span: number;
  kind: 'rain' | 'snowNear' | 'snowFar';
  particles: Particle[];
}) {
  return (
    <>
      {[0, span].map((off) =>
        particles.map((p, i) => {
          const left = p.x * width;
          const top = off + p.y * span;
          if (kind === 'rain') {
            const len = 18 + p.s * 22;
            return <View key={`${off}-${i}`} style={[styles.drop, { left, top, height: len }]} />;
          }
          const r = kind === 'snowNear' ? 2.6 + p.s * 2.2 : 1.4 + p.s * 1.4;
          return (
            <View
              key={`${off}-${i}`}
              style={[styles.flake, { left, top, width: r * 2, height: r * 2, borderRadius: r, opacity: kind === 'snowNear' ? 0.95 : 0.6 }]}
            />
          );
        }),
      )}
    </>
  );
});

const OFF = { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }] };

/** Rain or snow over the road, plus a wet sheen / snowy tint on the asphalt. */
export const WeatherLayer = memo(function WeatherLayer({ game, layout }: { game: GameSharedState; layout: GameLayout }) {
  const { weatherAmt, wetKind, elapsed, roadOffset } = game;
  const span = layout.height + 120;
  const W = layout.width;

  const rain = useAnimatedStyle(() => {
    const amt = weatherAmt.value;
    if (amt <= 0 || wetKind.value !== 1) return OFF;
    // Drops fall fast and are carried down by the road speed as well.
    const y = ((elapsed.value * 900 + roadOffset.value * 0.6) % span) - span;
    return { opacity: Math.round(amt * 10) / 10 * 0.55, transform: [{ translateX: 0 }, { translateY: y }] };
  });
  const snowNear = useAnimatedStyle(() => {
    const amt = weatherAmt.value;
    if (amt <= 0 || wetKind.value !== 2) return OFF;
    const t = elapsed.value;
    const y = ((t * 120 + roadOffset.value * 0.5) % span) - span;
    return { opacity: Math.round(amt * 10) / 10, transform: [{ translateX: Math.sin(t * 0.9) * 14 }, { translateY: y }] };
  });
  const snowFar = useAnimatedStyle(() => {
    const amt = weatherAmt.value;
    if (amt <= 0 || wetKind.value !== 2) return OFF;
    const t = elapsed.value;
    const y = ((t * 60 + roadOffset.value * 0.3) % span) - span;
    return { opacity: Math.round(amt * 10) / 10, transform: [{ translateX: Math.sin(t * 0.6 + 1) * 9 }, { translateY: y }] };
  });

  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.layer, { height: span * 2 }, snowFar]}>
        <ParticleTile width={W} span={span} kind="snowFar" particles={SNOW_FAR} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.layer, styles.rainLayer, { height: span * 2 }, rain]}>
        <ParticleTile width={W} span={span} kind="rain" particles={RAIN} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.layer, { height: span * 2 }, snowNear]}>
        <ParticleTile width={W} span={span} kind="snowNear" particles={SNOW_NEAR} />
      </Animated.View>
    </>
  );
});

/** Wet or snowy tint on the asphalt, drawn just above the road and under the cars. */
export const RoadTint = memo(function RoadTint({ game, layout }: { game: GameSharedState; layout: GameLayout }) {
  const { weatherAmt, wetKind } = game;
  const wet = useAnimatedStyle(() => ({
    opacity: wetKind.value === 1 ? Math.round(weatherAmt.value * 10) / 10 * 0.35 : 0,
  }));
  const snowy = useAnimatedStyle(() => ({
    opacity: wetKind.value === 2 ? Math.round(weatherAmt.value * 10) / 10 * 0.22 : 0,
  }));
  const box = { left: layout.roadLeft, width: layout.roadWidth, height: layout.height };
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.tint, styles.wet, box, wet]} />
      <Animated.View pointerEvents="none" style={[styles.tint, styles.snowy, box, snowy]} />
    </>
  );
});

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, top: 0 },
  // Slanted rain.
  rainLayer: { transformOrigin: 'center' },
  drop: { position: 'absolute', width: 1.5, borderRadius: 1, backgroundColor: '#bae6fd', transform: [{ rotate: '12deg' }] },
  flake: { position: 'absolute', backgroundColor: '#f8fafc' },
  tint: { position: 'absolute', top: 0 },
  wet: { backgroundColor: '#1e3a5f' },
  snowy: { backgroundColor: '#e2e8f0' },
});
