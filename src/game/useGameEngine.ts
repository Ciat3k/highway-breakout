import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Easing,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import {
  BASE_SPEED,
  DOUBLE_ROW_AFTER_M,
  DOUBLE_ROW_CHANCE,
  FIRST_SPAWN_PX,
  GAP_RECOVERY_PER_SEC,
  HIT_GAP_PENALTY,
  HIT_INVULNERABLE_SEC,
  HIT_SLOW_SEC,
  HIT_SLOWDOWN,
  HUD_INTERVAL_SEC,
  JUMP_COOLDOWN,
  JUMP_DURATION,
  LANE_CHANGE_MS,
  LANE_COUNT,
  MAX_SPEED,
  PX_PER_METER,
  SPEED_PER_METER,
  createObstaclePool,
  obstacleSize,
} from './constants';
import {
  GameStatus,
  type GameLayout,
  type GamePhase,
  type HudState,
  type ObstacleKind,
  type ObstacleSlot,
  type RunResult,
} from './types';

/** Shared values the views read from; everything here lives on the UI thread. */
export interface GameSharedState {
  layout: SharedValue<GameLayout>;
  status: SharedValue<number>;
  lane: SharedValue<number>;
  playerX: SharedValue<number>;
  policeX: SharedValue<number>;
  policeGap: SharedValue<number>;
  jumpT: SharedValue<number>;
  invulnT: SharedValue<number>;
  /** Current scroll speed in px/s. */
  speed: SharedValue<number>;
  /** Remaining screen-shake time in seconds. */
  shakeT: SharedValue<number>;
  /** Seconds since the last crash (large when there was none). */
  hitAge: SharedValue<number>;
  hitX: SharedValue<number>;
  hitY: SharedValue<number>;
  roadOffset: SharedValue<number>;
  elapsed: SharedValue<number>;
  obstacles: SharedValue<ObstacleSlot[]>;
}

export interface GameControls {
  /** Worklet: move one lane left (-1) or right (+1). */
  moveLane: (dir: number) => void;
  /** Worklet: hop over obstacles if the cooldown allows it. */
  jump: () => void;
  /** Worklet: start the run from the ready screen. */
  start: () => void;
  /** JS: reset everything and start a new run immediately. */
  restart: () => void;
}

const INITIAL_HUD: HudState = {
  distance: 0,
  kmh: Math.round((BASE_SPEED / PX_PER_METER) * 3.6),
  pressure: 0,
  jumpReady: true,
  jumpCharge: 1,
};

function pickKind(): ObstacleKind {
  'worklet';
  const r = Math.random();
  if (r < 0.35) return 'cone';
  if (r < 0.65) return 'barrier';
  return 'car';
}

export function useGameEngine(layout: GameLayout) {
  const layoutSV = useSharedValue(layout);
  useEffect(() => {
    layoutSV.value = layout;
  }, [layout, layoutSV]);

  const status = useSharedValue<number>(GameStatus.Ready);
  const lane = useSharedValue(1);
  const playerX = useSharedValue(1);
  const policeX = useSharedValue(1);
  const policeGap = useSharedValue(1);
  const jumpT = useSharedValue(0);
  const jumpCd = useSharedValue(0);
  const invulnT = useSharedValue(0);
  const slowT = useSharedValue(0);
  const distance = useSharedValue(0);
  const roadOffset = useSharedValue(0);
  const elapsed = useSharedValue(0);
  const nextSpawn = useSharedValue(FIRST_SPAWN_PX);
  const hudTimer = useSharedValue(0);
  const speedSV = useSharedValue(BASE_SPEED);
  const maxSpeed = useSharedValue(BASE_SPEED);
  const shakeT = useSharedValue(0);
  const hitAge = useSharedValue(99);
  const hitX = useSharedValue(0);
  const hitY = useSharedValue(0);
  /** Set inside obstacles.modify(); a local variable would not survive the worklet closure copy. */
  const hitThisFrame = useSharedValue(false);
  const obstacles = useSharedValue<ObstacleSlot[]>(createObstaclePool());

  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [phase, setPhase] = useState<GamePhase>('ready');
  const [result, setResult] = useState<RunResult>({ distance: 0, maxKmh: 0, newBest: false });
  const [best, setBest] = useState(0);
  const bestRef = useRef(0);

  const onStarted = useCallback(() => setPhase('running'), []);
  const onGameOver = useCallback((distanceM: number, maxKmh: number) => {
    const newBest = distanceM > bestRef.current;
    if (newBest) {
      bestRef.current = distanceM;
      setBest(distanceM);
    }
    setResult({ distance: distanceM, maxKmh, newBest });
    setPhase('over');
  }, []);

  useFrameCallback((frame) => {
    'worklet';
    const dt = Math.min((frame.timeSincePreviousFrame ?? 16) / 1000, 0.05);
    elapsed.value += dt;
    hitAge.value += dt;
    shakeT.value = Math.max(0, shakeT.value - dt);
    if (status.value !== GameStatus.Running) return;

    const L = layoutSV.value;

    // Timers.
    jumpT.value = Math.max(0, jumpT.value - dt);
    jumpCd.value = Math.max(0, jumpCd.value - dt);
    invulnT.value = Math.max(0, invulnT.value - dt);
    slowT.value = Math.max(0, slowT.value - dt);

    // Speed ramps up with distance; a crash slows the getaway car briefly.
    const target = Math.min(MAX_SPEED, BASE_SPEED + distance.value * SPEED_PER_METER);
    const speed = slowT.value > 0 ? target * HIT_SLOWDOWN : target;
    speedSV.value = speed;
    if (speed > maxSpeed.value) maxSpeed.value = speed;
    const dy = speed * dt;
    roadOffset.value += dy;
    distance.value += dy / PX_PER_METER;

    // Police follows the player's lane with a little lag and slowly drops back.
    policeX.value += (playerX.value - policeX.value) * Math.min(1, dt * 3.5);
    policeGap.value = Math.min(1, policeGap.value + GAP_RECOVERY_PER_SEC * dt);

    nextSpawn.value -= dy;
    const shouldSpawn = nextSpawn.value <= 0;
    hitThisFrame.value = false;

    obstacles.modify((arr) => {
      'worklet';
      if (shouldSpawn) {
        const rows =
          distance.value > DOUBLE_ROW_AFTER_M && Math.random() < DOUBLE_ROW_CHANCE ? 2 : 1;
        const freeLane = Math.floor(Math.random() * LANE_COUNT);
        let placed = 0;
        for (let l = 0; l < LANE_COUNT && placed < rows; l++) {
          // Always leave at least one lane open.
          const candidate = (freeLane + 1 + l) % LANE_COUNT;
          if (candidate === freeLane) continue;
          const kind = pickKind();
          // Start the search at a random slot so every traffic variant gets used.
          let slot = -1;
          const offset = Math.floor(Math.random() * arr.length);
          for (let k = 0; k < arr.length; k++) {
            const i = (offset + k) % arr.length;
            if (!arr[i].active && arr[i].kind === kind) {
              slot = i;
              break;
            }
          }
          if (slot === -1) {
            for (let i = 0; i < arr.length; i++) {
              if (!arr[i].active) {
                slot = i;
                break;
              }
            }
          }
          if (slot === -1) break;
          const size = obstacleSize(arr[slot].kind, L);
          arr[slot].active = true;
          arr[slot].lane = candidate;
          arr[slot].y = -size.h - 20 - Math.random() * 30;
          placed++;
        }
      }

      const px = L.roadLeft + (playerX.value + 0.5) * L.laneW;
      const pad = L.carW * 0.12;
      const pLeft = px - L.carW / 2 + pad;
      const pRight = px + L.carW / 2 - pad;
      const pTop = L.playerY + pad;
      const pBottom = L.playerY + L.carH - pad;
      const canCollide = jumpT.value <= 0 && invulnT.value <= 0;

      for (let i = 0; i < arr.length; i++) {
        const o = arr[i];
        if (!o.active) continue;
        o.y += dy;
        if (o.y > L.height + 40) {
          o.active = false;
          continue;
        }
        if (!canCollide || hitThisFrame.value) continue;
        const size = obstacleSize(o.kind, L);
        const ox = L.roadLeft + (o.lane + 0.5) * L.laneW;
        const oLeft = ox - size.w / 2;
        const oRight = ox + size.w / 2;
        if (pRight > oLeft && pLeft < oRight && pBottom > o.y && pTop < o.y + size.h) {
          o.active = false;
          hitThisFrame.value = true;
          hitX.value = (Math.max(pLeft, oLeft) + Math.min(pRight, oRight)) / 2;
          hitY.value = Math.max(pTop, o.y);
        }
      }
      return arr;
    });

    if (shouldSpawn) {
      const L2 = layoutSV.value;
      nextSpawn.value = L2.carH * 2.2 + 120 + Math.random() * 200;
    }

    const hit = hitThisFrame.value;
    if (hit) {
      policeGap.value -= HIT_GAP_PENALTY;
      invulnT.value = HIT_INVULNERABLE_SEC;
      slowT.value = HIT_SLOW_SEC;
      shakeT.value = 0.4;
      hitAge.value = 0;
      if (policeGap.value <= 0) {
        policeGap.value = 0;
        status.value = GameStatus.Over;
        scheduleOnRN(
          onGameOver,
          Math.floor(distance.value),
          Math.round((maxSpeed.value / PX_PER_METER) * 3.6),
        );
      }
    }

    hudTimer.value += dt;
    if (hudTimer.value >= HUD_INTERVAL_SEC || hit) {
      hudTimer.value = 0;
      scheduleOnRN(setHud, {
        distance: Math.floor(distance.value),
        kmh: Math.round((speed / PX_PER_METER) * 3.6),
        pressure: 1 - policeGap.value,
        jumpReady: jumpCd.value <= 0,
        jumpCharge: 1 - jumpCd.value / JUMP_COOLDOWN,
      });
    }
  });

  const moveLane = (dir: number) => {
    'worklet';
    if (status.value !== GameStatus.Running) return;
    const next = Math.max(0, Math.min(LANE_COUNT - 1, lane.value + dir));
    if (next === lane.value) return;
    lane.value = next;
    playerX.value = withTiming(next, {
      duration: LANE_CHANGE_MS,
      easing: Easing.out(Easing.cubic),
    });
  };

  const jump = () => {
    'worklet';
    if (status.value !== GameStatus.Running) return;
    if (jumpCd.value > 0 || jumpT.value > 0) return;
    jumpT.value = JUMP_DURATION;
    jumpCd.value = JUMP_COOLDOWN;
  };

  const start = () => {
    'worklet';
    if (status.value !== GameStatus.Ready) return;
    status.value = GameStatus.Running;
    scheduleOnRN(onStarted);
  };

  const restart = useCallback(() => {
    // Keep the loop paused while values are reset, then resume.
    status.value = GameStatus.Over;
    lane.value = 1;
    playerX.value = 1;
    policeX.value = 1;
    policeGap.value = 1;
    jumpT.value = 0;
    jumpCd.value = 0;
    invulnT.value = 0;
    slowT.value = 0;
    distance.value = 0;
    roadOffset.value = 0;
    nextSpawn.value = FIRST_SPAWN_PX;
    hudTimer.value = 0;
    speedSV.value = BASE_SPEED;
    maxSpeed.value = BASE_SPEED;
    shakeT.value = 0;
    hitAge.value = 99;
    obstacles.value = createObstaclePool();
    setHud(INITIAL_HUD);
    setPhase('running');
    status.value = GameStatus.Running;
  }, [
    status, lane, playerX, policeX, policeGap, jumpT, jumpCd, invulnT, slowT,
    distance, roadOffset, nextSpawn, hudTimer, obstacles, speedSV, maxSpeed, shakeT, hitAge,
  ]);

  const shared: GameSharedState = {
    layout: layoutSV,
    status,
    lane,
    playerX,
    policeX,
    policeGap,
    jumpT,
    invulnT,
    speed: speedSV,
    shakeT,
    hitAge,
    hitX,
    hitY,
    roadOffset,
    elapsed,
    obstacles,
  };

  const controls: GameControls = { moveLane, jump, start, restart };

  return { shared, controls, hud, phase, result, best };
}
