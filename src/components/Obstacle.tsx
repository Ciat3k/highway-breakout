import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Glow, SoftShadow } from '../art/Glow';
import { OilSlickArt, RoadworksArt, WORKS_LAMPS } from '../art/Hazards';
import { GantryArt, LaneSignArt, OpenZoneArt } from '../art/Gate';
import { CoinArt, CookieArt, PICKUP_COLORS, PickupArt } from '../art/Pickups';
import { BarrierArt, ConeArt, TrafficCarArt, type TrafficVariant } from '../art/Vehicles';
import { OBSTACLE_POOL_KINDS, isPickup, obstacleSize } from '../game/constants';
import type { GameLayout, ObstacleKind } from '../game/types';
import type { GameSharedState } from '../game/useGameEngine';

/*
 * Performance notes (Android):
 * - The obstacle array changes every frame, so every animated style that reads it re-runs every
 *   frame. Each slot therefore has ONE such style (position; pickups also bob in it), plus one for
 *   a traffic car's turn signal.
 * - Lamps and beacons read the discrete `blink` value, which flips ~3 times a second, so their
 *   styles run only then. Gate lanes read `gateMask`, which changes only when a gate spawns.
 * - Each kind is its own component, so a slot only creates the hooks it needs.
 * - Static art is rasterised once (renderToHardwareTextureAndroid) and only moved afterwards.
 */

type Game = GameSharedState;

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

interface BodyProps {
  index: number;
  game: Game;
  w: number;
  h: number;
}

/** Amber blinker lamps of a traffic car; one style moves them to the signalled side. */
function TurnSignals({ index, game, w, h }: BodyProps) {
  const { obstacles, signalBlink } = game;
  const size = w * 0.55;
  const style = useAnimatedStyle(() => {
    const o = obstacles.value[index];
    const dir = o && o.active ? o.signalDir : 0;
    return {
      opacity: dir !== 0 && signalBlink.value === 1 ? 1 : 0,
      transform: [{ translateX: dir > 0 ? w * 0.84 : 0 }],
    };
  });
  return (
    <Animated.View style={[styles.abs, { left: w * 0.08 - size / 2, top: 0, width: size, height: h }, style]}>
      <View style={[styles.abs, { top: h * 0.08 - size / 2 }]}>
        <Glow width={size} height={size} color="#ffb020" intensity={1} />
      </View>
      <View style={[styles.abs, { top: h * 0.92 - size / 2 }]}>
        <Glow width={size} height={size} color="#ffb020" intensity={1} />
      </View>
    </Animated.View>
  );
}

function CarBody({ index, game, w, h }: BodyProps) {
  const traffic = TRAFFIC[carOrdinal(index) % TRAFFIC.length];
  return (
    <>
      <View style={[styles.abs, { left: -w * 0.1, top: -h * 0.03 }]} renderToHardwareTextureAndroid>
        <SoftShadow width={w} height={h} />
      </View>
      {/* One tail-light glow (the headlight glow was dropped: barely visible, costly to blend). */}
      <View style={[styles.abs, { left: -w * 0.25, top: h * 0.82 }]}>
        <Glow width={w * 1.5} height={h * 0.45} color="#ff2020" intensity={0.45} />
      </View>
      <View renderToHardwareTextureAndroid>
        <TrafficCarArt width={w} height={h} color={traffic.color} variant={traffic.variant} />
      </View>
      <TurnSignals index={index} game={game} w={w} h={h} />
    </>
  );
}

/** Two blinking amber lamps; the pair alternates with neighbouring slots. */
function useLampStyles(game: Game, index: number) {
  const { blink } = game;
  const phase = index % 2;
  const a = useAnimatedStyle(() => ({ opacity: blink.value === phase ? 1 : 0.15 }));
  const b = useAnimatedStyle(() => ({ opacity: blink.value === phase ? 0.15 : 1 }));
  return [a, b] as const;
}

function BarrierBody({ index, game, w, h }: BodyProps) {
  const [lamp] = useLampStyles(game, index);
  return (
    <>
      <View renderToHardwareTextureAndroid>
        <BarrierArt width={w} height={h} />
      </View>
      {[13 / 105, 92 / 105].map((fx) => (
        <Animated.View
          key={fx}
          style={[styles.abs, { left: fx * w - h * 0.9, top: (5 / 30) * h - h * 0.9 }, lamp]}
        >
          <Glow width={h * 1.8} height={h * 1.8} color="#fbbf24" intensity={0.9} />
        </Animated.View>
      ))}
    </>
  );
}

function WorksBody({ index, game, w, h }: BodyProps) {
  const [lampA, lampB] = useLampStyles(game, index);
  const size = w * 0.42;
  return (
    <>
      <View renderToHardwareTextureAndroid>
        <RoadworksArt width={w} height={h} />
      </View>
      {WORKS_LAMPS.map((l, i) => (
        <Animated.View
          key={i}
          style={[
            styles.abs,
            { left: (l.x / 100) * w - size / 2, top: (l.y / 190) * h - size / 2 },
            i % 2 === 0 ? lampA : lampB,
          ]}
        >
          <Glow width={size} height={size} color="#fbbf24" intensity={0.9} />
        </Animated.View>
      ))}
    </>
  );
}

function CoinBody({ w }: { w: number }) {
  // Static coin with a soft glow: the spin animation cost a per-frame style on 12 slots.
  return (
    <View renderToHardwareTextureAndroid>
      <View style={[styles.abs, { left: -w * 0.5, top: -w * 0.5 }]}>
        <Glow width={w * 2} height={w * 2} color="#facc15" intensity={0.45} />
      </View>
      <CoinArt size={w} />
    </View>
  );
}

function CookieBody({ game, w }: { game: Game; w: number }) {
  const { elapsed } = game;
  // Only one cookie slot exists, so its slow turn is cheap; the halo is static.
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${elapsed.value * 40}deg` }] }));
  return (
    <>
      <View style={[styles.abs, { left: -w * 0.9, top: -w * 0.9 }]}>
        <Glow width={w * 2.8} height={w * 2.8} color="#fbbf24" intensity={0.85} />
      </View>
      <Animated.View style={turn}>
        <CookieArt size={w} />
      </Animated.View>
    </>
  );
}

function PickupBody({ kind, w }: { kind: 'nitro' | 'shield' | 'bonus'; w: number }) {
  return (
    <View renderToHardwareTextureAndroid>
      <View style={[styles.abs, { left: -w * 0.6, top: -w * 0.6 }]}>
        <Glow width={w * 2.2} height={w * 2.2} color={PICKUP_COLORS[kind].main} intensity={0.7} />
      </View>
      <PickupArt kind={kind} size={w} />
    </View>
  );
}

interface GateLaneProps {
  lane: number;
  layout: GameLayout;
  h: number;
  signSize: number;
  signTop: number;
  game: Game;
  /** Ground layer (zone, barrier, lamps) or the sign hanging on the gantry. */
  part: 'ground' | 'sign';
}

/** One lane of a chase gate: barrier + red cross when closed, green zone + arrow when open. */
function GateLane({ lane, layout, h, signSize, signTop, game, part }: GateLaneProps) {
  const { gateMask, blink } = game;
  const bit = 1 << lane;
  const openStyle = useAnimatedStyle(() => ({
    opacity: (gateMask.value & bit) !== 0 ? (blink.value === 1 ? 1 : 0.6) : 0,
  }));
  const openSign = useAnimatedStyle(() => ({ opacity: (gateMask.value & bit) !== 0 ? 1 : 0 }));
  const closedStyle = useAnimatedStyle(() => ({ opacity: (gateMask.value & bit) === 0 ? 1 : 0 }));
  const lampStyle = useAnimatedStyle(() => {
    const closed = (gateMask.value & bit) === 0;
    return { opacity: closed ? (blink.value === lane % 2 ? 1 : 0.2) : 0 };
  });
  const L = layout;
  const x = lane * L.laneW;
  const bw = L.laneW * 0.92;
  const lamp = h * 2;
  if (part === 'sign') {
    return (
      <>
        <Animated.View style={[styles.abs, { left: x + (L.laneW - signSize) / 2, top: signTop }, closedStyle]}>
          <LaneSignArt size={signSize} open={false} />
        </Animated.View>
        <Animated.View style={[styles.abs, { left: x + (L.laneW - signSize) / 2, top: signTop }, openSign]}>
          <LaneSignArt size={signSize} open />
        </Animated.View>
      </>
    );
  }
  return (
    <>
      <Animated.View style={[styles.abs, { left: x, top: -h * 1.8 }, openStyle]}>
        <OpenZoneArt width={L.laneW} height={h * 4.6} />
      </Animated.View>
      <Animated.View style={[styles.abs, { left: x + L.laneW * 0.04, top: 0 }, closedStyle]}>
        <BarrierArt width={bw} height={h} />
      </Animated.View>
      {[0.12, 0.88].map((fx) => (
        <Animated.View
          key={fx}
          style={[styles.abs, { left: x + L.laneW * fx - lamp / 2, top: -lamp * 0.35 }, lampStyle]}
        >
          <Glow width={lamp} height={lamp} color="#ef4444" intensity={0.9} />
        </Animated.View>
      ))}
    </>
  );
}

/**
 * Chase gate. The ground layer (barriers, green zone) is drawn with the other obstacles;
 * the overhead layer (gantry, signs, strobes) is drawn above the cars, which drive under it.
 */
function Gate({ layout: L, h, game, layer }: { layout: GameLayout; h: number; game: Game; layer: 'ground' | 'overhead' }) {
  const { siren } = game;
  const gantryH = L.laneW * 0.55;
  const gantryW = L.roadWidth + L.laneW * 0.5;
  const gantryTop = -gantryH - h * 1.4;
  const signSize = gantryH * 0.86;
  const signTop = gantryTop + (gantryH - signSize) / 2;
  const strobe = gantryH * 2.2;
  const red = useAnimatedStyle(() => ({ opacity: siren.value & 1 ? 1 : 0.1 }));
  const blue = useAnimatedStyle(() => ({ opacity: siren.value & 2 ? 1 : 0.1 }));
  if (layer === 'ground') {
    return (
      <>
        {/* Shadow of the gantry on the asphalt */}
        <View
          style={[
            styles.abs,
            styles.gateShadow,
            { left: -L.laneW * 0.25, top: gantryTop + gantryH * 0.75, width: gantryW, height: gantryH * 0.5 },
          ]}
        />
        {[0, 1, 2].map((lane) => (
          <GateLane key={lane} part="ground" lane={lane} layout={L} h={h} signSize={signSize} signTop={signTop} game={game} />
        ))}
      </>
    );
  }
  return (
    <>
      <View style={[styles.abs, { left: -L.laneW * 0.25, top: gantryTop }]} pointerEvents="none" renderToHardwareTextureAndroid>
        <GantryArt width={gantryW} height={gantryH} />
      </View>
      {[0, 1, 2].map((lane) => (
        <GateLane key={lane} part="sign" lane={lane} layout={L} h={h} signSize={signSize} signTop={signTop} game={game} />
      ))}
      {/* Red/blue police strobes on the posts */}
      {[
        { x: -L.laneW * 0.25 + gantryH * 0.45, style: red, color: '#ff1f3d' },
        { x: -L.laneW * 0.25 + gantryW - gantryH * 0.45, style: blue, color: '#2f6bff' },
      ].map((s) => (
        <Animated.View
          key={s.color}
          style={[styles.abs, { left: s.x - strobe / 2, top: gantryTop + gantryH / 2 - strobe / 2 }, s.style]}
        >
          <Glow width={strobe} height={strobe} color={s.color} intensity={1} />
        </Animated.View>
      ))}
    </>
  );
}

const HIDDEN = { opacity: 0, transform: [{ translateX: -9999 }, { translateY: -9999 }, { rotate: '0deg' }] };

/** Overhead part of the gate in pool slot `index`, rendered after the cars. */
export const GateOverhead = memo(function GateOverhead({
  index,
  layout,
  game,
}: {
  index: number;
  layout: GameLayout;
  game: Game;
}) {
  const { obstacles } = game;
  const { w, h } = obstacleSize('gate', layout);
  const style = useAnimatedStyle(() => {
    const o = obstacles.value[index];
    if (!o || !o.active) return HIDDEN;
    return { opacity: 1, transform: [{ translateX: layout.roadLeft }, { translateY: o.y }, { rotate: '0deg' }] };
  });
  return (
    <Animated.View style={[styles.slot, { width: w, height: h }, style]} pointerEvents="none">
      <Gate layout={layout} h={h} game={game} layer="overhead" />
    </Animated.View>
  );
});

interface ObstacleProps {
  index: number;
  kind: ObstacleKind;
  layout: GameLayout;
  game: Game;
}

/** Renders one pooled obstacle slot; its position is driven from the UI thread. */
export const Obstacle = memo(function Obstacle({ index, kind, layout, game }: ObstacleProps) {
  const { obstacles, elapsed } = game;
  const { w, h } = obstacleSize(kind, layout);
  const bobs = kind === 'nitro' || kind === 'shield' || kind === 'bonus' || kind === 'cookie';
  const isCar = kind === 'car';
  const isGate = kind === 'gate';

  const style = useAnimatedStyle(() => {
    const o = obstacles.value[index];
    if (!o || !o.active) return HIDDEN;
    const x = isGate ? layout.roadLeft : layout.roadLeft + (o.laneF + 0.5) * layout.laneW - w / 2;
    // Traffic leans into its lane change; power-ups bob so they read as collectable.
    const steer = isCar ? (o.lane - o.laneF) * 14 : 0;
    const bob = bobs ? Math.sin(elapsed.value * 4 + index) * w * 0.08 : 0;
    return { opacity: 1, transform: [{ translateX: x }, { translateY: o.y + bob }, { rotate: `${steer}deg` }] };
  });

  let body: React.ReactNode = null;
  switch (kind) {
    case 'car':
      body = <CarBody index={index} game={game} w={w} h={h} />;
      break;
    case 'gate':
      body = <Gate layout={layout} h={h} game={game} layer="ground" />;
      break;
    case 'barrier':
      body = <BarrierBody index={index} game={game} w={w} h={h} />;
      break;
    case 'works':
      body = <WorksBody index={index} game={game} w={w} h={h} />;
      break;
    case 'cone':
      body = (
        <View renderToHardwareTextureAndroid>
          <ConeArt size={w} />
        </View>
      );
      break;
    case 'oil':
      body = (
        <View renderToHardwareTextureAndroid>
          <OilSlickArt width={w} height={h} />
        </View>
      );
      break;
    case 'coin':
      body = <CoinBody w={w} />;
      break;
    case 'cookie':
      body = <CookieBody game={game} w={w} />;
      break;
    default:
      if (isPickup(kind)) body = <PickupBody kind={kind as 'nitro' | 'shield' | 'bonus'} w={w} />;
  }

  return (
    <Animated.View style={[styles.slot, { width: w, height: h }, style]} pointerEvents="none">
      {body}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  slot: { position: 'absolute', left: 0, top: 0 },
  abs: { position: 'absolute' },
  gateShadow: { backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 8 },
});
