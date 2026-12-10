import type { GameLayout, ObstacleKind, ObstacleSlot } from './types';

export const LANE_COUNT = 3;

// Speed and distance (pixels per second / pixels per metre).
export const PX_PER_METER = 20;
export const BASE_SPEED = 320;
export const MAX_SPEED = 900;
/**
 * Speed eases towards MAX_SPEED: about 30 % of the way after 600 m, 55 % after 1.5 km,
 * 80 % after 3 km. (It used to be linear and reached top speed after ~1.2 km.)
 */
export const SPEED_CURVE_M = 1900;

export function speedAt(distanceM: number, mul: number): number {
  'worklet';
  return (BASE_SPEED + (MAX_SPEED - BASE_SPEED) * (1 - Math.exp(-distanceM / SPEED_CURVE_M))) * mul;
}

// Controls.
export const LANE_CHANGE_MS = 140;
export const SWIPE_THRESHOLD = 28;
export const JUMP_DURATION = 0.65;
export const JUMP_COOLDOWN = 1.4;

// Brake (swipe down): a short slowdown that buys time, at a small chase cost.
export const BRAKE_SEC = 0.6;
export const BRAKE_COOLDOWN = 2;
export const BRAKE_FACTOR = 0.6;
export const BRAKE_GAP_PENALTY = 0.03;

// Chase. policeGap: 1 = police far behind, 0 = caught.
export const HIT_GAP_PENALTY = 0.3;
/** The police creeps closer all the time; faster on higher levels. */
export const POLICE_CREEP_BASE = 0.006;
export const POLICE_CREEP_PER_LEVEL = 0.003;
/** Recovery while the driving is not yet "clean". */
export const GAP_RECOVERY_PER_SEC = 0.012;
/** Recovery after CLEAN_AFTER_SEC without a hit. */
export const GAP_CLEAN_RECOVERY_PER_SEC = 0.05;
export const CLEAN_AFTER_SEC = 3;
/** Every CLEAN_BONUS_SEC of clean driving: a callout and a push back. */
export const CLEAN_BONUS_SEC = 10;
export const CLEAN_BONUS_GAP = 0.08;
export const HIT_INVULNERABLE_SEC = 1.1;
export const HIT_SLOW_SEC = 0.7;
export const HIT_SLOWDOWN = 0.55;
/** Road works are a bigger crash than a cone or a car. */
export const WORKS_GAP_PENALTY = 0.46;

// Oil slick: no crash, but a spin that pushes the car one lane over.
export const OIL_GAP_PENALTY = 0.12;
export const SKID_SEC = 0.75;
export const SKID_SLOW_SEC = 0.5;

// Power-ups.
export const NITRO_SEC = 3;
export const NITRO_BOOST = 1.35;
export const NITRO_GAP_BONUS = 0.22;
export const BONUS_METERS = 50;
export const SHIELD_INVULNERABLE_SEC = 0.8;
export const PICKUP_AFTER_M = 70;
export const PICKUP_CHANCE = 0.2;

// Difficulty.
export const LEVEL_METERS = 250;
export const MAX_LEVEL = 9;

// Traffic.
export const TRAFFIC_MIN_SPEED_F = 0.86;
export const LANE_SIGNAL_SEC = 0.55;
export const TRAFFIC_LANE_CHANGE_CHANCE = 0.25;

// Secret golden cookie: rare, only after this distance, only until the skin is unlocked.
export const SECRET_COOKIE_AFTER_M = 700;
export const SECRET_COOKIE_CHANCE = 0.04;

// Chase gates: a gantry with 1-2 lanes closed; a clean pass pushes the police back.
export const GATE_FIRST_M = 180;
export const GATE_EVERY_MIN_M = 300;
export const GATE_EVERY_RAND_M = 200;
export const GATE_GAP_BONUS = 0.2;
export const GATE_COINS = 5;
export const GATE_GAP_PENALTY = 0.38;

// Coins: short trails in the open lane.
export const COIN_TRAIL_CHANCE = 0.5;

// Spawning.
export const FIRST_SPAWN_PX = 420;
export const DOUBLE_ROW_AFTER_M = 120;
export const DOUBLE_ROW_CHANCE = 0.45;
export const OIL_AFTER_M = 60;
export const OIL_CHANCE = 0.14;
export const WORKS_AFTER_M = 200;
export const WORKS_CHANCE = 0.12;

export const HUD_INTERVAL_SEC = 0.1;

/** Fixed pool: each slot keeps its kind so views never change structure. */
const POOL_KINDS: ObstacleKind[] = [
  'cone', 'cone', 'cone', 'cone', 'cone', 'cone', 'cone',
  'barrier', 'barrier', 'barrier', 'barrier',
  'car', 'car', 'car', 'car', 'car', 'car',
  'oil', 'oil', 'oil',
  'works', 'works',
  'nitro', 'nitro',
  'shield', 'shield',
  'bonus', 'bonus',
  'coin', 'coin', 'coin', 'coin', 'coin', 'coin', 'coin', 'coin', 'coin', 'coin', 'coin', 'coin',
  'cookie',
  'gate',
];

export function isPickup(kind: ObstacleKind): boolean {
  'worklet';
  return kind === 'nitro' || kind === 'shield' || kind === 'bonus' || kind === 'coin' || kind === 'cookie';
}

export function createObstaclePool(): ObstacleSlot[] {
  return POOL_KINDS.map((kind) => ({
    kind,
    active: false,
    lane: 0,
    laneF: 0,
    y: -1000,
    speedF: 1,
    signalT: 0,
    signalDir: 0,
    laneChanged: false,
    mask: 0,
    gateState: 0,
  }));
}

export const OBSTACLE_POOL_KINDS = POOL_KINDS;

export function computeLayout(width: number, height: number): GameLayout {
  const roadWidth = Math.min(width * 0.78, 500);
  const roadLeft = (width - roadWidth) / 2;
  const laneW = roadWidth / LANE_COUNT;
  const carW = laneW * 0.6;
  const carH = carW * 1.75;
  const playerY = height * 0.62;
  const policeTop = playerY + carH + 14;
  const policeRange = Math.max(60, height - policeTop - carH * 0.6);
  return { width, height, roadLeft, roadWidth, laneW, carW, carH, playerY, policeRange };
}

export function obstacleSize(kind: ObstacleKind, layout: GameLayout): { w: number; h: number } {
  'worklet';
  switch (kind) {
    case 'cone':
      return { w: layout.laneW * 0.34, h: layout.laneW * 0.34 };
    case 'barrier':
      return { w: layout.laneW * 0.84, h: layout.laneW * 0.24 };
    case 'oil':
      return { w: layout.laneW * 0.66, h: layout.laneW * 0.5 };
    case 'works':
      return { w: layout.laneW * 0.92, h: layout.carH * 1.7 };
    case 'coin':
      return { w: layout.laneW * 0.3, h: layout.laneW * 0.3 };
    case 'gate':
      // Collision band of the barriers; the gantry above it is decoration.
      return { w: layout.roadWidth, h: layout.laneW * 0.36 };
    case 'cookie':
      return { w: layout.laneW * 0.56, h: layout.laneW * 0.56 };
    case 'nitro':
    case 'shield':
    case 'bonus':
      return { w: layout.laneW * 0.5, h: layout.laneW * 0.5 };
    case 'car':
    default:
      return { w: layout.carW, h: layout.carH };
  }
}
