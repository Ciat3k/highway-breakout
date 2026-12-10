import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Glow, SoftShadow } from '../art/Glow';
import { OilSlickArt, RoadworksArt, WORKS_LAMPS } from '../art/Hazards';
import { CoinArt, CookieArt, PICKUP_COLORS, PickupArt } from '../art/Pickups';
import { BarrierArt, ConeArt, TrafficCarArt, type TrafficVariant } from '../art/Vehicles';
import { OBSTACLE_POOL_KINDS, obstacleSize } from '../game/constants';
import type { GameLayout, ObstacleKind, ObstacleSlot } from '../game/types';

const TRAFFIC: { color: string; variant: TrafficVariant }[] = [
  { color: '#2563eb', variant: 'sedan' },
  { color: '#16a34a', variant: 'hatch' },
  { color: '#475569', variant: 'suv' },
  { color: '#b45309', variant: 'pickup' },
  { color: '#facc15', variant: 'taxi' },
  { color: '#0f766e', variant: 'van' },
];

/** Index of this slot among the pool's car slots, so each car slot gets its own model. */
function carOrdinal(index: number): number {
  let n = 0;
  for (let i = 0; i < index; i++) if (OBSTACLE_POOL_KINDS[i] === 'car') n++;
  return n;
}

interface ObstacleProps {
  index: number;
  kind: ObstacleKind;
  layout: GameLayout;
  obstacles: SharedValue<ObstacleSlot[]>;
  elapsed: SharedValue<number>;
}

/** Renders one pooled obstacle slot; its position is driven from the UI thread. */
export function Obstacle({ index, kind, layout, obstacles, elapsed }: ObstacleProps) {
  const { w, h } = obstacleSize(kind, layout);

  const style = useAnimatedStyle(() => {
    const o = obstacles.value[index];
    if (!o || !o.active) {
      return { opacity: 0, transform: [{ translateX: -9999 }, { translateY: -9999 }] };
    }
    const x = layout.roadLeft + (o.laneF + 0.5) * layout.laneW - w / 2;
    // Traffic leans into its lane change.
    const steer = (o.lane - o.laneF) * 14;
    return { opacity: 1, transform: [{ translateX: x }, { translateY: o.y }, { rotate: `${steer}deg` }] };
  });

  // Amber turn signals before and during a traffic lane change.
  const blinkLeft = useAnimatedStyle(() => {
    const o = obstacles.value[index];
    const on = !!o && o.signalDir < 0 && (elapsed.value * 3) % 1 < 0.5;
    return { opacity: on ? 1 : 0 };
  });
  const blinkRight = useAnimatedStyle(() => {
    const o = obstacles.value[index];
    const on = !!o && o.signalDir > 0 && (elapsed.value * 3) % 1 < 0.5;
    return { opacity: on ? 1 : 0 };
  });

  // Coins spin around their vertical axis.
  const spinStyle = useAnimatedStyle(() => {
    const c = Math.cos(elapsed.value * 5 + index * 0.6);
    return { transform: [{ scaleX: Math.max(0.12, Math.abs(c)) }] };
  });

  // The secret cookie slowly turns and its halo breathes.
  const cookieStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: Math.sin(elapsed.value * 3) * w * 0.06 },
      { rotate: `${elapsed.value * 40}deg` },
      { scale: 1 + Math.sin(elapsed.value * 6) * 0.05 },
    ],
  }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.6 + 0.4 * Math.sin(elapsed.value * 4),
    transform: [{ scale: 1 + 0.15 * Math.sin(elapsed.value * 4) }],
  }));

  // Power-ups bob and pulse so they read as collectable, not as hazards.
  const bobStyle = useAnimatedStyle(() => {
    const t = elapsed.value * 4 + index;
    return { transform: [{ translateY: Math.sin(t) * w * 0.08 }, { scale: 1 + Math.sin(t * 1.5) * 0.06 }] };
  });

  // Barrier warning lamps blink, each barrier slightly out of phase.
  const lampStyle = useAnimatedStyle(() => {
    const t = (elapsed.value * 1.6 + index * 0.37) % 1;
    return { opacity: t < 0.5 ? 1 : 0.15 };
  });

  const lampStyleAlt = useAnimatedStyle(() => {
    const t = (elapsed.value * 1.6 + index * 0.37 + 0.5) % 1;
    return { opacity: t < 0.5 ? 1 : 0.15 };
  });

  const traffic = TRAFFIC[carOrdinal(index) % TRAFFIC.length];

  return (
    <Animated.View style={[styles.slot, { width: w, height: h }, style]} pointerEvents="none">
      {kind === 'car' && (
        <>
          <View style={[styles.abs, { left: -w * 0.1, top: -h * 0.03 }]}>
            <SoftShadow width={w} height={h} />
          </View>
          <View style={{ position: 'absolute', left: -w * 0.35, top: h * 0.8, width: w * 1.7, height: h * 0.55 }}>
            <Glow width={w * 1.7} height={h * 0.55} color="#ff2020" intensity={0.5} />
          </View>
          <View style={{ position: 'absolute', left: -w * 0.15, top: -h * 0.5, width: w * 1.3, height: h * 0.65 }}>
            <Glow width={w * 1.3} height={h * 0.65} color="#fff3c4" intensity={0.2} />
          </View>
          <TrafficCarArt width={w} height={h} color={traffic.color} variant={traffic.variant} />
          {[0.08, 0.92].map((fy) =>
            [
              { fx: 0.08, style: blinkLeft },
              { fx: 0.92, style: blinkRight },
            ].map(({ fx, style: blink }) => {
              const size = w * 0.55;
              return (
                <Animated.View
                  key={`${fx}-${fy}`}
                  style={[styles.abs, { left: fx * w - size / 2, top: fy * h - size / 2, width: size, height: size }, blink]}
                >
                  <Glow width={size} height={size} color="#ffb020" intensity={1} />
                </Animated.View>
              );
            }),
          )}
        </>
      )}
      {kind === 'cookie' && (
        <>
          <Animated.View style={[styles.abs, { left: -w * 0.9, top: -w * 0.9 }, haloStyle]}>
            <Glow width={w * 2.8} height={w * 2.8} color="#fbbf24" intensity={0.85} />
          </Animated.View>
          <Animated.View style={cookieStyle}>
            <CookieArt size={w} />
          </Animated.View>
        </>
      )}
      {kind === 'coin' && (
        <>
          <View style={[styles.abs, { left: -w * 0.5, top: -w * 0.5 }]}>
            <Glow width={w * 2} height={w * 2} color="#facc15" intensity={0.45} />
          </View>
          <Animated.View style={spinStyle}>
            <CoinArt size={w} />
          </Animated.View>
        </>
      )}
      {(kind === 'nitro' || kind === 'shield' || kind === 'bonus') && (
        <Animated.View style={bobStyle}>
          <View style={[styles.abs, { left: -w * 0.6, top: -w * 0.6 }]}>
            <Glow width={w * 2.2} height={w * 2.2} color={PICKUP_COLORS[kind].main} intensity={0.7} />
          </View>
          <PickupArt kind={kind} size={w} />
        </Animated.View>
      )}
      {kind === 'cone' && <ConeArt size={w} />}
      {kind === 'oil' && <OilSlickArt width={w} height={h} />}
      {kind === 'works' && (
        <>
          <RoadworksArt width={w} height={h} />
          {WORKS_LAMPS.map((l, i) => {
            const size = w * 0.42;
            return (
              <Animated.View
                key={i}
                style={[
                  styles.abs,
                  { left: (l.x / 100) * w - size / 2, top: (l.y / 190) * h - size / 2, width: size, height: size },
                  i % 2 === 0 ? lampStyle : lampStyleAlt,
                ]}
              >
                <Glow width={size} height={size} color="#fbbf24" intensity={0.9} />
              </Animated.View>
            );
          })}
        </>
      )}
      {kind === 'barrier' && (
        <>
          <BarrierArt width={w} height={h} />
          {[13 / 105, 92 / 105].map((fx) => (
            <Animated.View
              key={fx}
              style={[
                styles.abs,
                { left: fx * w - h * 0.9, top: (5 / 30) * h - h * 0.9, width: h * 1.8, height: h * 1.8 },
                lampStyle,
              ]}
            >
              <Glow width={h * 1.8} height={h * 1.8} color="#fbbf24" intensity={0.9} />
            </Animated.View>
          ))}
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', left: 0, top: 0 },
  abs: { position: 'absolute' },
});
