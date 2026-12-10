import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Glow, SoftShadow } from '../art/Glow';
import { HeadlightBeams } from '../art/HeadlightBeams';
import { SportsCarArt, XMAS_BULBS } from '../art/Vehicles';
import type { SkinStyle } from '../game/economy';
import type { GameLayout } from '../game/types';
import type { GameSharedState } from '../game/useGameEngine';

interface PlayerCarProps {
  game: GameSharedState;
  layout: GameLayout;
  skin: SkinStyle;
}

/** The getaway car: slides between lanes, tilts while steering and hops on jump. */
export const PlayerCar = memo(function PlayerCar({ game, layout: L, skin }: PlayerCarProps) {
  const { playerX, lane, jumpT, invulnT, elapsed, skidT, spinDir, nitroT, nitroFull, shield, brakeT, stats } = game;
  const xmas = skin.pattern === 'xmas';
  const trail: TrailKind = skin.pattern === 'cookie' ? 'crumbs' : xmas ? 'sparkle' : 'smoke';
  const beamW = L.carW * 2.1;
  const beamH = L.carH * 2.3;

  const carStyle = useAnimatedStyle(() => {
    const x = L.roadLeft + (playerX.value + 0.5) * L.laneW - L.carW / 2;
    const jumpPhase = jumpT.value > 0 ? 1 - jumpT.value / stats.value.jumpSec : 0;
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
    const jumpPhase = jumpT.value > 0 ? 1 - jumpT.value / stats.value.jumpSec : 0;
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
    const jumpPhase = jumpT.value > 0 ? 1 - jumpT.value / stats.value.jumpSec : 0;
    const lift = Math.sin(jumpPhase * Math.PI);
    return {
      opacity: 1 - lift * 0.45,
      transform: [{ translateX: 4 + lift * 10 }, { translateY: 6 + lift * 14 }, { scale: 1 - lift * 0.12 }],
    };
  });

  const puff = L.carW * 0.22;

  // Brake lights flare while braking (swipe down).
  const brakeStyle = useAnimatedStyle(() => ({ opacity: brakeT.value > 0 ? 1 : 0.55 }));

  // Nitro: flickering flames out of both exhausts. The flicker is driven by the nitro timer
  // itself, so this style is idle (no per-frame work) whenever nitro is off.
  const flameStyle = useAnimatedStyle(() => {
    const t = nitroT.value;
    const on = t > 0;
    // Fade in fast, fade out over the last 0.3 s.
    const k = Math.min(1, t / 0.3, (nitroFull.value - t) / 0.08);
    const flicker = 0.75 + 0.25 * Math.sin(t * 61) * Math.sin(t * 23);
    return { opacity: on ? k : 0, transform: [{ scaleY: on ? flicker * k : 0.01 }] };
  });

  // Shield bubble: a steady ring (the pulse was a per-frame style for little gain).
  const shieldStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, shield.value) * (shield.value > 1 ? 1 : 0.8) }));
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
          <ExhaustPuff key={i} index={i} game={game} kind={trail} size={puff} left={L.carW * 0.3 - puff / 2} top={L.carH - puff * 0.2} travel={L.carH * 0.5} />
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
        <View renderToHardwareTextureAndroid>
          <SportsCarArt width={L.carW} height={L.carH} skin={skin} />
        </View>
        {xmas && <GarlandLights game={game} width={L.carW} height={L.carH} />}
        <Animated.View
          style={[styles.bubble, { left: (L.carW - bubble) / 2, top: (L.carH - bubble) / 2, width: bubble, height: bubble, borderRadius: bubble / 2 }, shieldStyle]}
        />
      </Animated.View>
    </>
  );
});

/** Festive skin: garland bulbs light up in two alternating sets (driven by the discrete blink). */
function GarlandLights({ game, width, height }: { game: GameSharedState; width: number; height: number }) {
  const { blink } = game;
  const a = useAnimatedStyle(() => ({ opacity: blink.value === 0 ? 1 : 0.15 }));
  const b = useAnimatedStyle(() => ({ opacity: blink.value === 1 ? 1 : 0.15 }));
  const r = width * 0.05;
  return (
    <>
      {[a, b].map((style, set) => (
        <Animated.View key={set} style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
          {XMAS_BULBS.filter((_, i) => i % 2 === set).map((bulb, i) => (
            <View
              key={i}
              style={[
                styles.bulb,
                {
                  left: (bulb.x / 100) * width - r,
                  top: (bulb.y / 176) * height - r,
                  width: r * 2,
                  height: r * 2,
                  borderRadius: r,
                  backgroundColor: bulb.color,
                },
              ]}
            />
          ))}
        </Animated.View>
      ))}
    </>
  );
}

type TrailKind = 'smoke' | 'crumbs' | 'sparkle';
const SPARKLE_COLORS = ['#fef9c3', '#bbf7d0', '#fecaca'];

interface PuffProps {
  index: number;
  /** smoke; CIAST3K: golden cookie crumbs; festive: white/green/red sparkles. */
  kind: TrailKind;
  game: GameSharedState;
  size: number;
  left: number;
  top: number;
  travel: number;
}

/** Exhaust smoke cycling behind the car; faster at higher speed, thick tyre smoke in a skid. */
function ExhaustPuff({ index, game, size, left, top, travel, kind }: PuffProps) {
  const { elapsed, speed, skidT, brakeT } = game;
  const crumbs = kind === 'crumbs';
  const sparkle = kind === 'sparkle';
  const style = useAnimatedStyle(() => {
    const rate = 2 + speed.value / 300;
    const phase = (elapsed.value * rate + index / 3) % 1;
    const smoke = Math.max(skidT.value > 0 ? 1 : 0, brakeT.value > 0 ? 0.5 : 0);
    const solid = crumbs || sparkle;
    return {
      opacity: (1 - phase) * (solid ? 0.95 : 0.18 + smoke * 0.4),
      transform: [
        { translateX: (index - 1) * (4 + smoke * 14) + Math.sin(phase * 6 + index) * (sparkle ? 7 : 3) },
        { translateY: phase * travel * (1 - smoke * 0.4) },
        // Crumbs and sparkles tumble and shrink; smoke grows.
        { rotate: solid ? `${phase * 400 + index * 70}deg` : '0deg' },
        { scale: solid ? 1 - phase * 0.6 : 0.5 + phase * (1.3 + smoke * 1.6) },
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
        sparkle && [styles.sparkle, { width: size * 0.4, height: size * 0.4, backgroundColor: SPARKLE_COLORS[index % 3] }],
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
  sparkle: { borderRadius: 2 },
  bulb: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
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
