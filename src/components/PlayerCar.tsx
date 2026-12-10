import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Glow, SoftShadow } from '../art/Glow';
import { HeadlightBeams } from '../art/HeadlightBeams';
import { SportsCarArt } from '../art/Vehicles';
import type { SkinStyle } from '../game/economy';
import { JUMP_DURATION } from '../game/constants';
import type { GameLayout } from '../game/types';
import type { GameSharedState } from '../game/useGameEngine';

interface PlayerCarProps {
  game: GameSharedState;
  layout: GameLayout;
  skin: SkinStyle;
}

/** The getaway car: slides between lanes, tilts while steering and hops on jump. */
export function PlayerCar({ game, layout: L, skin }: PlayerCarProps) {
  const { playerX, lane, jumpT, invulnT, elapsed, skidT, spinDir, nitroT, shield, brakeT, stats } = game;
  const beamW = L.carW * 2.1;
  const beamH = L.carH * 2.3;

  const carStyle = useAnimatedStyle(() => {
    const x = L.roadLeft + (playerX.value + 0.5) * L.laneW - L.carW / 2;
    const jumpPhase = jumpT.value > 0 ? 1 - jumpT.value / JUMP_DURATION : 0;
    const lift = Math.sin(jumpPhase * Math.PI);
    const skid = skidT.value > 0 ? 1 - skidT.value / stats.value.skidSec : 0;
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
    const skid = skidT.value > 0 ? 1 - skidT.value / stats.value.skidSec : 0;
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

  // Brake lights flare while braking (swipe down).
  const brakeStyle = useAnimatedStyle(() => ({ opacity: brakeT.value > 0 ? 1 : 0.55 }));

  // Nitro: flickering flames out of both exhausts.
  const flameStyle = useAnimatedStyle(() => {
    const on = nitroT.value > 0;
    // Fade in fast, fade out over the last 0.3 s.
    const k = Math.min(1, nitroT.value / 0.3, (stats.value.nitroSec - nitroT.value) / 0.08);
    const flicker = 0.75 + 0.25 * Math.sin(elapsed.value * 61) * Math.sin(elapsed.value * 23);
    return { opacity: on ? k : 0, transform: [{ scaleY: on ? flicker * k : 0.01 }] };
  });

  // Shield bubble: a pulsing ring around the car.
  const shieldStyle = useAnimatedStyle(() => ({
    opacity: shield.value * (0.65 + 0.25 * Math.sin(elapsed.value * 5)),
    transform: [{ scale: 1 + 0.04 * Math.sin(elapsed.value * 5) }],
  }));
  const bubble = L.carH * 1.25;
  const flameW = L.carW * 0.2;
  const flameH = L.carH * 0.45;

  return (
    <>
      {/* Lights and shadow stay on the road */}
      <Animated.View pointerEvents="none" style={[styles.abs, { width: L.carW, height: L.carH }, groundStyle]}>
        <View style={{ position: 'absolute', left: (L.carW - beamW) / 2, top: -beamH + L.carH * 0.08 }}>
          <HeadlightBeams width={beamW} height={beamH} intensity={0.3} />
        </View>
        {skin.underglow && (
          // Neon underglow of the skin.
          <View style={{ position: 'absolute', left: -L.carW * 0.45, top: -L.carH * 0.1 }}>
            <Glow width={L.carW * 1.9} height={L.carH * 1.2} color={skin.underglow} intensity={0.9} />
          </View>
        )}
        <Animated.View style={[{ position: 'absolute', left: -L.carW * 0.4, top: L.carH * 0.82, width: L.carW * 1.8, height: L.carH * 0.5 }, brakeStyle]}>
          <Glow width={L.carW * 1.8} height={L.carH * 0.5} color="#ff2020" intensity={0.9} />
        </Animated.View>
        {[0, 1, 2].map((i) => (
          <ExhaustPuff key={i} index={i} game={game} crumbs={skin.pattern === 'cookie'} size={puff} left={L.carW * 0.3 - puff / 2} top={L.carH - puff * 0.2} travel={L.carH * 0.5} />
        ))}
        <Animated.View
          style={[styles.shadow, { left: -L.carW * 0.15, top: -L.carH * 0.07 }, shadowStyle]}
        >
          <SoftShadow width={L.carW} height={L.carH} />
        </Animated.View>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[styles.abs, { width: L.carW, height: L.carH }, carStyle]}>
        {[0.3, 0.7].map((fx) => (
          <Animated.View
            key={fx}
            style={[styles.flame, { left: L.carW * fx - flameW / 2, top: L.carH * 0.95, width: flameW, height: flameH, borderRadius: flameW / 2 }, flameStyle]}
          >
            <View style={[styles.flameCore, { width: flameW * 0.5, height: flameH * 0.55, borderRadius: flameW / 4 }]} />
          </Animated.View>
        ))}
        <View style={{ position: 'absolute', left: (L.carW - L.carW * 2.4) / 2, top: L.carH * 0.9 }}>
          <Animated.View style={flameStyle}>
            <Glow width={L.carW * 2.4} height={L.carH * 0.8} color="#ff8a00" intensity={0.6} />
          </Animated.View>
        </View>
        <SportsCarArt width={L.carW} height={L.carH} skin={skin} />
        <Animated.View
          style={[styles.bubble, { left: (L.carW - bubble) / 2, top: (L.carH - bubble) / 2, width: bubble, height: bubble, borderRadius: bubble / 2 }, shieldStyle]}
        />
      </Animated.View>
    </>
  );
}

interface PuffProps {
  index: number;
  /** CIAST3K skin: golden cookie crumbs instead of grey smoke. */
  crumbs: boolean;
  game: GameSharedState;
  size: number;
  left: number;
  top: number;
  travel: number;
}

/** Exhaust smoke cycling behind the car; faster at higher speed, thick tyre smoke in a skid. */
function ExhaustPuff({ index, game, size, left, top, travel, crumbs }: PuffProps) {
  const { elapsed, speed, skidT, brakeT } = game;
  const style = useAnimatedStyle(() => {
    const rate = 2 + speed.value / 300;
    const phase = (elapsed.value * rate + index / 3) % 1;
    const smoke = Math.max(skidT.value > 0 ? 1 : 0, brakeT.value > 0 ? 0.5 : 0);
    return {
      opacity: (1 - phase) * (crumbs ? 0.9 : 0.18 + smoke * 0.4),
      transform: [
        { translateX: (index - 1) * (4 + smoke * 14) + Math.sin(phase * 6 + index) * 3 },
        { translateY: phase * travel * (1 - smoke * 0.4) },
        // Crumbs tumble and shrink; smoke grows.
        { rotate: crumbs ? `${phase * 400 + index * 70}deg` : '0deg' },
        { scale: crumbs ? 1 - phase * 0.5 : 0.5 + phase * (1.3 + smoke * 1.6) },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.puff,
        { width: size, height: size, borderRadius: size / 2, left, top },
        crumbs && styles.crumb,
        crumbs && { width: size * 0.45, height: size * 0.4, borderRadius: size * 0.12 },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  shadow: { position: 'absolute' },
  puff: { position: 'absolute', backgroundColor: '#cbd5e1' },
  crumb: { backgroundColor: '#e0a85a', borderWidth: 1, borderColor: '#7a4417' },
  flame: {
    position: 'absolute',
    backgroundColor: '#f97316',
    alignItems: 'center',
    transformOrigin: 'top',
    shadowColor: '#ff8a00',
    shadowOpacity: 1,
    shadowRadius: 10,
  },
  flameCore: { marginTop: 1, backgroundColor: '#fef3c7' },
  bubble: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: '#67e8f9',
    backgroundColor: 'rgba(56,189,248,0.14)',
    shadowColor: '#22d3ee',
    shadowOpacity: 1,
    shadowRadius: 14,
  },
});
