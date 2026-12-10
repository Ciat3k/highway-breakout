import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Glow, SoftShadow } from '../art/Glow';
import { HeadlightBeams } from '../art/HeadlightBeams';
import { SportsCarArt } from '../art/Vehicles';
import { JUMP_DURATION, SKID_SEC } from '../game/constants';
import type { GameLayout } from '../game/types';
import type { GameSharedState } from '../game/useGameEngine';

interface PlayerCarProps {
  game: GameSharedState;
  layout: GameLayout;
}

/** The getaway car: slides between lanes, tilts while steering and hops on jump. */
export function PlayerCar({ game, layout: L }: PlayerCarProps) {
  const { playerX, lane, jumpT, invulnT, elapsed, skidT, spinDir } = game;
  const beamW = L.carW * 2.1;
  const beamH = L.carH * 2.3;

  const carStyle = useAnimatedStyle(() => {
    const x = L.roadLeft + (playerX.value + 0.5) * L.laneW - L.carW / 2;
    const jumpPhase = jumpT.value > 0 ? 1 - jumpT.value / JUMP_DURATION : 0;
    const lift = Math.sin(jumpPhase * Math.PI);
    const skid = skidT.value > 0 ? 1 - skidT.value / SKID_SEC : 0;
    // Full spin on an oil slick (ease-out), otherwise a small lean into the turn.
    const tilt =
      skidT.value > 0
        ? (1 - (1 - skid) * (1 - skid)) * 360 * spinDir.value
        : (lane.value - playerX.value) * 16;
    const blink = invulnT.value > 0 && Math.floor(elapsed.value * 14) % 2 === 0;
    return {
      opacity: blink ? 0.35 : 1,
      transform: [
        { translateX: x },
        { translateY: L.playerY - lift * L.carH * 0.28 },
        { rotate: `${tilt}deg` },
        { scale: 1 + lift * 0.38 },
      ],
    };
  });

  const groundStyle = useAnimatedStyle(() => {
    const x = L.roadLeft + (playerX.value + 0.5) * L.laneW - L.carW / 2;
    const jumpPhase = jumpT.value > 0 ? 1 - jumpT.value / JUMP_DURATION : 0;
    const lift = Math.sin(jumpPhase * Math.PI);
    const skid = skidT.value > 0 ? 1 - skidT.value / SKID_SEC : 0;
    // Full spin on an oil slick (ease-out), otherwise a small lean into the turn.
    const tilt =
      skidT.value > 0
        ? (1 - (1 - skid) * (1 - skid)) * 360 * spinDir.value
        : (lane.value - playerX.value) * 16;
    return {
      transform: [{ translateX: x }, { translateY: L.playerY }, { rotate: `${tilt}deg` }],
      opacity: 1 - lift * 0.5,
    };
  });

  const shadowStyle = useAnimatedStyle(() => {
    const jumpPhase = jumpT.value > 0 ? 1 - jumpT.value / JUMP_DURATION : 0;
    const lift = Math.sin(jumpPhase * Math.PI);
    return {
      opacity: 1 - lift * 0.45,
      transform: [{ translateX: 4 + lift * 10 }, { translateY: 6 + lift * 14 }, { scale: 1 - lift * 0.12 }],
    };
  });

  const puff = L.carW * 0.22;

  return (
    <>
      {/* Lights and shadow stay on the road */}
      <Animated.View pointerEvents="none" style={[styles.abs, { width: L.carW, height: L.carH }, groundStyle]}>
        <View style={{ position: 'absolute', left: (L.carW - beamW) / 2, top: -beamH + L.carH * 0.08 }}>
          <HeadlightBeams width={beamW} height={beamH} intensity={0.3} />
        </View>
        <View style={{ position: 'absolute', left: -L.carW * 0.4, top: L.carH * 0.82, width: L.carW * 1.8, height: L.carH * 0.5 }}>
          <Glow width={L.carW * 1.8} height={L.carH * 0.5} color="#ff2020" intensity={0.5} />
        </View>
        {[0, 1, 2].map((i) => (
          <ExhaustPuff key={i} index={i} game={game} size={puff} left={L.carW * 0.3 - puff / 2} top={L.carH - puff * 0.2} travel={L.carH * 0.5} />
        ))}
        <Animated.View
          style={[styles.shadow, { left: -L.carW * 0.15, top: -L.carH * 0.07 }, shadowStyle]}
        >
          <SoftShadow width={L.carW} height={L.carH} />
        </Animated.View>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[styles.abs, { width: L.carW, height: L.carH }, carStyle]}>
        <SportsCarArt width={L.carW} height={L.carH} />
      </Animated.View>
    </>
  );
}

interface PuffProps {
  index: number;
  game: GameSharedState;
  size: number;
  left: number;
  top: number;
  travel: number;
}

/** Exhaust smoke cycling behind the car; faster at higher speed. */
function ExhaustPuff({ index, game, size, left, top, travel }: PuffProps) {
  const { elapsed, speed } = game;
  const style = useAnimatedStyle(() => {
    const rate = 2 + speed.value / 300;
    const phase = (elapsed.value * rate + index / 3) % 1;
    return {
      opacity: (1 - phase) * 0.18,
      transform: [
        { translateX: (index - 1) * 4 + Math.sin(phase * 6 + index) * 3 },
        { translateY: phase * travel },
        { scale: 0.5 + phase * 1.3 },
      ],
    };
  });
  return <Animated.View style={[styles.puff, { width: size, height: size, borderRadius: size / 2, left, top }, style]} />;
}

const styles = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  shadow: { position: 'absolute' },
  puff: { position: 'absolute', backgroundColor: '#cbd5e1' },
});
