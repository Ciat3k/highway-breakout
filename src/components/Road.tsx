import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { LANE_COUNT } from '../game/constants';
import type { GameLayout } from '../game/types';

const DASH_SPACING = 90;
const DASH_LENGTH = 46;
const CURB_SEGMENT = 36;
const GRASS_STRIPE = 140;

interface RoadProps {
  layout: GameLayout;
  roadOffset: SharedValue<number>;
}

function useScroll(roadOffset: SharedValue<number>, period: number) {
  return useAnimatedStyle(() => ({
    transform: [{ translateY: (roadOffset.value % period) - period }],
  }));
}

/** Scrolling highway: grass, curbs and dashed lane dividers. */
export function Road({ layout, roadOffset }: RoadProps) {
  const { width, height, roadLeft, roadWidth, laneW } = layout;
  const dashStyle = useScroll(roadOffset, DASH_SPACING);
  const curbStyle = useScroll(roadOffset, CURB_SEGMENT * 2);
  const grassStyle = useScroll(roadOffset, GRASS_STRIPE * 2);

  const dashCount = Math.ceil(height / DASH_SPACING) + 2;
  const curbCount = Math.ceil(height / CURB_SEGMENT) + 3;
  const grassCount = Math.ceil(height / GRASS_STRIPE) + 3;
  const curbW = 8;

  return (
    <View style={[StyleSheet.absoluteFill, styles.grass]} pointerEvents="none">
      {/* Grass stripes */}
      <Animated.View style={[styles.column, { left: 0, width, height: height + GRASS_STRIPE * 2 }, grassStyle]}>
        {Array.from({ length: grassCount }, (_, i) => (
          <View
            key={i}
            style={{ height: GRASS_STRIPE, backgroundColor: i % 2 === 0 ? '#2e7d32' : '#33873a' }}
          />
        ))}
      </Animated.View>

      {/* Asphalt */}
      <View style={[styles.asphalt, { left: roadLeft, width: roadWidth, height }]} />

      {/* Curbs */}
      {[roadLeft - curbW, roadLeft + roadWidth].map((left) => (
        <Animated.View
          key={left}
          style={[styles.column, { left, width: curbW, height: height + CURB_SEGMENT * 2 }, curbStyle]}
        >
          {Array.from({ length: curbCount }, (_, i) => (
            <View
              key={i}
              style={{ height: CURB_SEGMENT, backgroundColor: i % 2 === 0 ? '#e11d48' : '#f8fafc' }}
            />
          ))}
        </Animated.View>
      ))}

      {/* Lane dividers */}
      {Array.from({ length: LANE_COUNT - 1 }, (_, d) => (
        <Animated.View
          key={d}
          style={[
            styles.column,
            { left: roadLeft + laneW * (d + 1) - 2, width: 4, height: height + DASH_SPACING * 2 },
            dashStyle,
          ]}
        >
          {Array.from({ length: dashCount }, (_, i) => (
            <View key={i} style={{ height: DASH_SPACING }}>
              <View style={styles.dash} />
            </View>
          ))}
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grass: { backgroundColor: '#2e7d32', overflow: 'hidden' },
  column: { position: 'absolute', top: 0 },
  asphalt: { position: 'absolute', top: 0, backgroundColor: '#3b3d45' },
  dash: { height: DASH_LENGTH, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 2 },
});
