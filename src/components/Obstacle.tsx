import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { TRAFFIC_COLORS, obstacleSize } from '../game/constants';
import type { GameLayout, ObstacleKind, ObstacleSlot } from '../game/types';
import { Car } from './Car';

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

  return (
    <Animated.View style={[styles.slot, { width: w, height: h }, style]} pointerEvents="none">
      {kind === 'cone' && <Cone size={w} />}
      {kind === 'barrier' && <Barrier width={w} height={h} />}
      {kind === 'car' && (
        <Car width={w} height={h} color={TRAFFIC_COLORS[index % TRAFFIC_COLORS.length]} />
      )}
    </Animated.View>
  );
}

function Cone({ size }: { size: number }) {
  return (
    <View style={[styles.cone, { width: size, height: size, borderRadius: size * 0.2 }]}>
      <View style={[styles.coneRing, { width: size * 0.6, height: size * 0.6, borderRadius: size * 0.3 }]}>
        <View style={{ width: size * 0.28, height: size * 0.28, borderRadius: size * 0.14, backgroundColor: '#f97316' }} />
      </View>
    </View>
  );
}

function Barrier({ width, height }: { width: number; height: number }) {
  const stripes = 6;
  return (
    <View style={[styles.barrier, { width, height, borderRadius: height * 0.25 }]}>
      {Array.from({ length: stripes }, (_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: i % 2 === 0 ? '#dc2626' : '#f8fafc' }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', left: 0, top: 0 },
  cone: { backgroundColor: '#ea580c', alignItems: 'center', justifyContent: 'center' },
  coneRing: { backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center' },
  barrier: { flexDirection: 'row', overflow: 'hidden', borderWidth: 2, borderColor: '#1f2937' },
});
