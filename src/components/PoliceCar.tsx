import { memo } from 'react';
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

/**
 * Police cruiser behind the player. Its distance mirrors the POŚCIG bar: the higher the bar,
 * the closer it rides, the faster the siren flashes, and near the top it lunges at the bumper.
 */
export const PoliceCar = memo(function PoliceCar({ game, layout: L }: PoliceCarProps) {
  const { policeX, policeVis, siren, elapsed } = game;

  const carStyle = useAnimatedStyle(() => {
    const p = 1 - policeVis.value;
    const x = L.roadLeft + (policeX.value + 0.5) * L.laneW - L.carW / 2;
    // Ramming lunges once the bar is past 60 %.
    const ram = p > 0.6 ? Math.pow(Math.max(0, Math.sin(elapsed.value * 3.1)), 8) * ((p - 0.6) / 0.4) : 0;
    const y = L.playerY + L.carH + 14 + policeVis.value * L.policeRange - ram * L.carH * 0.3;
    // Shakes harder the closer it gets to the player's bumper.
    const shake = p * Math.sin(elapsed.value * 40) * 2.4;
    const steer = (policeX.value - Math.round(policeX.value)) * -10 + p * Math.sin(elapsed.value * 5) * 2;
    return {
      transform: [{ translateX: x + shake }, { translateY: y }, { rotate: `${steer}deg` }, { scale: 1 + ram * 0.05 }],
    };
  });

  // Classic double-flash (engine `siren` bits); brighter as the chase heats up. Heat is rounded
  // to 0.1 steps so the native view only changes on a flash or a visible step.
  const redStyle = useAnimatedStyle(() => {
    const heat = Math.round((1 - policeVis.value) * 10) / 10;
    return { opacity: siren.value & 1 ? 0.6 + heat * 0.4 : 0.06 };
  });
  const blueStyle = useAnimatedStyle(() => {
    const heat = Math.round((1 - policeVis.value) * 10) / 10;
    return { opacity: siren.value & 2 ? 0.6 + heat * 0.4 : 0.06 };
  });
  // The light pools on the road grow with the pressure.
  const glowScale = useAnimatedStyle(() => ({
    transform: [{ scale: 0.85 + (Math.round((1 - policeVis.value) * 10) / 10) * 0.6 }],
  }));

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
        <Animated.View style={glowScale}>
          <Glow width={glowW} height={glowH} color="#ff1f3d" intensity={0.6} />
        </Animated.View>
      </Animated.View>
      <Animated.View
        style={[styles.abs, { left: L.carW * 0.7 - glowW / 2, top: L.carH * 0.5 - glowH / 2 }, blueStyle]}
      >
        <Animated.View style={glowScale}>
          <Glow width={glowW} height={glowH} color="#2f6bff" intensity={0.6} />
        </Animated.View>
      </Animated.View>
      <View style={[styles.shadow, { left: -L.carW * 0.1, top: -L.carH * 0.03 }]} renderToHardwareTextureAndroid>
        <SoftShadow width={L.carW} height={L.carH} />
      </View>
      <View renderToHardwareTextureAndroid>
        <PoliceCarArt width={L.carW} height={L.carH} />
      </View>
      {/* Bright light-bar flashes on top of the art */}
      <Animated.View
        style={[styles.flash, { left: L.carW * 0.175, top: L.carH * 0.497, width: L.carW * 0.315, height: L.carH * 0.051, backgroundColor: '#ff6b7d', shadowColor: '#ff1f3d' }, redStyle]}
      />
      <Animated.View
        style={[styles.flash, { left: L.carW * 0.51, top: L.carH * 0.497, width: L.carW * 0.315, height: L.carH * 0.051, backgroundColor: '#7aa2ff', shadowColor: '#2f6bff' }, blueStyle]}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  shadow: { position: 'absolute' },
  flash: { position: 'absolute', borderRadius: 3, shadowOpacity: 1, shadowRadius: 8, elevation: 0 },
});
