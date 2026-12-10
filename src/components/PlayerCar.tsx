import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { JUMP_DURATION } from '../game/constants';
import type { GameLayout } from '../game/types';
import type { GameSharedState } from '../game/useGameEngine';
import { Car } from './Car';

interface PlayerCarProps {
  game: GameSharedState;
  layout: GameLayout;
}

/** The getaway car: slides between lanes, tilts while steering and hops on jump. */
export function PlayerCar({ game, layout: L }: PlayerCarProps) {
  const { playerX, lane, jumpT, invulnT, elapsed } = game;

  const carStyle = useAnimatedStyle(() => {
    const l = L;
    const x = l.roadLeft + (playerX.value + 0.5) * l.laneW - l.carW / 2;
    const jumpPhase = jumpT.value > 0 ? 1 - jumpT.value / JUMP_DURATION : 0;
    const lift = Math.sin(jumpPhase * Math.PI);
    const tilt = (lane.value - playerX.value) * 14;
    const blink = invulnT.value > 0 && Math.floor(elapsed.value * 14) % 2 === 0;
    return {
      opacity: blink ? 0.35 : 1,
      transform: [
        { translateX: x },
        { translateY: l.playerY - lift * l.carH * 0.25 },
        { rotate: `${tilt}deg` },
        { scale: 1 + lift * 0.35 },
      ],
    };
  });

  const shadowStyle = useAnimatedStyle(() => {
    const l = L;
    const x = l.roadLeft + (playerX.value + 0.5) * l.laneW - l.carW / 2;
    const jumpPhase = jumpT.value > 0 ? 1 - jumpT.value / JUMP_DURATION : 0;
    const lift = Math.sin(jumpPhase * Math.PI);
    return {
      opacity: 0.25 + 0.15 * (1 - lift),
      transform: [{ translateX: x + 4 }, { translateY: l.playerY + 6 }, { scale: 1 - lift * 0.15 }],
    };
  });

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[styles.abs, styles.shadow, { width: L.carW, height: L.carH, borderRadius: L.carW * 0.22 }, shadowStyle]}
      />
      <Animated.View pointerEvents="none" style={[styles.abs, { width: L.carW, height: L.carH }, carStyle]}>
        <Car width={L.carW} height={L.carH} color="#f43f5e" roofColor="#be123c" />
        {/* Racing stripe */}
        <View style={[styles.stripe, { left: L.carW * 0.44, width: L.carW * 0.12, height: L.carH }]} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  shadow: { backgroundColor: '#000' },
  stripe: { position: 'absolute', top: 0, backgroundColor: 'rgba(255,255,255,0.55)' },
});
