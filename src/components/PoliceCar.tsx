import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Glow, SoftShadow } from '../art/Glow';
import { HeadlightBeams } from '../art/HeadlightBeams';
import { PoliceCarArt } from '../art/Vehicles';
import type { GameLayout } from '../game/types';
import type { GameSharedState } from '../game/useGameEngine';

interface PoliceCarProps {
  game: GameSharedState;
  layout: GameLayout;
}

/** Police cruiser behind the player; the smaller the gap, the closer it rides. */
export function PoliceCar({ game, layout: L }: PoliceCarProps) {
  const { policeX, policeGap, elapsed } = game;

  const carStyle = useAnimatedStyle(() => {
    const x = L.roadLeft + (policeX.value + 0.5) * L.laneW - L.carW / 2;
    const y = L.playerY + L.carH + 14 + policeGap.value * L.policeRange;
    // Shakes harder the closer it gets to the player's bumper.
    const shake = (1 - policeGap.value) * Math.sin(elapsed.value * 40) * 1.8;
    const steer = (policeX.value - Math.round(policeX.value)) * -10;
    return { transform: [{ translateX: x + shake }, { translateY: y }, { rotate: `${steer}deg` }] };
  });

  // Classic double-flash: two quick pulses per colour.
  const redStyle = useAnimatedStyle(() => {
    const t = (elapsed.value * 2.2) % 1;
    const on = (t < 0.12) || (t > 0.2 && t < 0.32);
    return { opacity: on ? 1 : 0.08 };
  });
  const blueStyle = useAnimatedStyle(() => {
    const t = (elapsed.value * 2.2 + 0.5) % 1;
    const on = (t < 0.12) || (t > 0.2 && t < 0.32);
    return { opacity: on ? 1 : 0.08 };
  });

  const glowW = L.laneW * 2.6;
  const glowH = L.carH * 1.7;
  const beamW = L.carW * 2;
  const beamH = L.carH * 1.6;

  return (
    <Animated.View pointerEvents="none" style={[styles.abs, { width: L.carW, height: L.carH }, carStyle]}>
      <View style={{ position: 'absolute', left: (L.carW - beamW) / 2, top: -beamH + L.carH * 0.06 }}>
        <HeadlightBeams width={beamW} height={beamH} intensity={0.16} />
      </View>
      <Animated.View
        style={[styles.abs, { left: L.carW * 0.3 - glowW / 2, top: L.carH * 0.5 - glowH / 2 }, redStyle]}
      >
        <Glow width={glowW} height={glowH} color="#ff1f3d" intensity={0.55} />
      </Animated.View>
      <Animated.View
        style={[styles.abs, { left: L.carW * 0.7 - glowW / 2, top: L.carH * 0.5 - glowH / 2 }, blueStyle]}
      >
        <Glow width={glowW} height={glowH} color="#2f6bff" intensity={0.55} />
      </Animated.View>
      <View style={[styles.shadow, { left: -L.carW * 0.1, top: -L.carH * 0.03 }]}>
        <SoftShadow width={L.carW} height={L.carH} />
      </View>
      <PoliceCarArt width={L.carW} height={L.carH} />
      {/* Bright light-bar flashes on top of the art */}
      <Animated.View
        style={[styles.flash, { left: L.carW * 0.175, top: L.carH * 0.497, width: L.carW * 0.315, height: L.carH * 0.051, backgroundColor: '#ff6b7d', shadowColor: '#ff1f3d' }, redStyle]}
      />
      <Animated.View
        style={[styles.flash, { left: L.carW * 0.51, top: L.carH * 0.497, width: L.carW * 0.315, height: L.carH * 0.051, backgroundColor: '#7aa2ff', shadowColor: '#2f6bff' }, blueStyle]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  shadow: { position: 'absolute' },
  flash: { position: 'absolute', borderRadius: 3, shadowOpacity: 1, shadowRadius: 8, elevation: 0 },
});
