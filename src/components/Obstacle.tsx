import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Glow } from '../art/Glow';
import { BarrierArt, ConeArt, TrafficCarArt, type TrafficVariant } from '../art/Vehicles';
import { obstacleSize } from '../game/constants';
import type { GameLayout, ObstacleKind, ObstacleSlot } from '../game/types';

const TRAFFIC: { color: string; variant: TrafficVariant }[] = [
  { color: '#2563eb', variant: 'sedan' },
  { color: '#16a34a', variant: 'suv' },
  { color: '#0f766e', variant: 'van' },
  { color: '#ca8a04', variant: 'sedan' },
  { color: '#7c3aed', variant: 'suv' },
];

interface ObstacleProps {
  index: number;
  kind: ObstacleKind;
  layout: GameLayout;
  obstacles: SharedValue<ObstacleSlot[]>;
}

/** Renders one pooled obstacle slot; its position is driven from the UI thread. */
export function Obstacle({ index, kind, layout, obstacles }: ObstacleProps) {
  const { w, h } = obstacleSize(kind, layout);

  const style = useAnimatedStyle(() => {
    const o = obstacles.value[index];
    if (!o || !o.active) {
      return { opacity: 0, transform: [{ translateX: -9999 }, { translateY: -9999 }] };
    }
    const x = layout.roadLeft + (o.lane + 0.5) * layout.laneW - w / 2;
    return { opacity: 1, transform: [{ translateX: x }, { translateY: o.y }] };
  });

  const traffic = TRAFFIC[index % TRAFFIC.length];

  return (
    <Animated.View style={[styles.slot, { width: w, height: h }, style]} pointerEvents="none">
      {/* Drop shadow */}
      <View
        style={[
          styles.shadow,
          { left: w * 0.08, top: h * 0.06, width: w, height: h, borderRadius: Math.min(w, h) * 0.25 },
        ]}
      />
      {kind === 'car' && (
        <>
          <View style={{ position: 'absolute', left: -w * 0.35, top: h * 0.78, width: w * 1.7, height: h * 0.55 }}>
            <Glow width={w * 1.7} height={h * 0.55} color="#ff2020" intensity={0.45} />
          </View>
          <View style={{ position: 'absolute', left: -w * 0.15, top: -h * 0.55, width: w * 1.3, height: h * 0.7 }}>
            <Glow width={w * 1.3} height={h * 0.7} color="#fff3c4" intensity={0.22} />
          </View>
          <TrafficCarArt width={w} height={h} color={traffic.color} variant={traffic.variant} />
        </>
      )}
      {kind === 'cone' && <ConeArt size={w} />}
      {kind === 'barrier' && (
        <>
          <View style={{ position: 'absolute', left: -w * 0.1, top: -h * 1.2, width: w * 1.2, height: h * 3.4 }}>
            <Glow width={w * 1.2} height={h * 3.4} color="#f59e0b" intensity={0.18} />
          </View>
          <BarrierArt width={w} height={h} />
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', left: 0, top: 0 },
  shadow: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.35)' },
});
