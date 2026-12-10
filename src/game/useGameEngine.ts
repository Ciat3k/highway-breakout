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
  BONUS_METERS,
  COIN_TRAIL_CHANCE,
  GATE_COINS,
  GATE_EVERY_MIN_M,
  GATE_EVERY_RAND_M,
  GATE_FIRST_M,
  GATE_GAP_BONUS,
  GATE_GAP_PENALTY,
  SECRET_COOKIE_AFTER_M,
  SECRET_COOKIE_CHANCE,
  BRAKE_FACTOR,
  BRAKE_GAP_PENALTY,
  CHAIN_HIT_FACTOR,
  CHAIN_HIT_WINDOW_SEC,
  DOUBLE_ROW_BASE,
  DOUBLE_ROW_MAX,
  DOUBLE_ROW_PER_LEVEL,
  RAIN_SLIP,
  SNOW_SLIP,
  SPAWN_GAP_BASE_PX,
  SPAWN_GAP_CARS,
  SPAWN_GAP_RAND_PX,
  SPAWN_GAP_SPEED_SEC,
  WEATHER_FIRST_M,
  WEATHER_SEGMENT_M,
  WEATHER_SEGMENT_RAND_M,
  BRAKE_SEC,
  CLEAN_AFTER_SEC,
  CLEAN_BONUS_GAP,
  CLEAN_BONUS_SEC,
  DOUBLE_ROW_AFTER_M,
  FIRST_SPAWN_PX,
  GAP_CLEAN_RECOVERY_PER_SEC,
  GAP_RECOVERY_PER_SEC,
  HIT_GAP_PENALTY,
  HIT_INVULNERABLE_SEC,
  HIT_SLOWDOWN,
  HUD_INTERVAL_SEC,
  NITRO_START_SEC,
  LANE_COUNT,
  LANE_SIGNAL_SEC,
  LEVEL_METERS,
  MAX_LEVEL,
  NITRO_BOOST,
  OIL_AFTER_M,
  OIL_CHANCE,
  PICKUP_AFTER_M,
  PICKUP_CHANCE,
  POLICE_CREEP_BASE,
  POLICE_CREEP_PER_LEVEL,
  PX_PER_METER,
  SHIELD_INVULNERABLE_SEC,
  SKID_SLOW_SEC,
  TRAFFIC_LANE_CHANGE_CHANCE,
  TRAFFIC_MIN_SPEED_F,
  WORKS_AFTER_M,
  WORKS_CHANCE,
  WORKS_GAP_PENALTY,
  createObstaclePool,
  isPickup,
  obstacleSize,
  speedAt,
} from './constants';
import { computeStats, STOCK_UPGRADES, type BoosterId, type CarStats } from './economy';
import { createStore, type Store } from './store';
import {
  GameStatus,
  type GameLayout,
  type GamePhase,
  type HudState,
  type ObstacleKind,
  type ObstacleSlot,
  type PickupKind,
  type RunResult,
} from './types';

/** Shared values the views read from; everything here lives on the UI thread. */
export interface GameSharedState {
  layout: SharedValue<GameLayout>;
  status: SharedValue<number>;
  lane: SharedValue<number>;
  playerX: SharedValue<number>;
  policeX: SharedValue<number>;
  /** Chase state: 1 = police far behind, 0 = caught. Drives the POŚCIG bar. */
  policeGap: SharedValue<number>;
  /** policeGap smoothed for drawing, so the police car glides instead of jumping. */
  policeVis: SharedValue<number>;
  /** Siren phase in flashes; advances faster as the police closes in. */
  sirenPhase: SharedValue<number>;
  jumpT: SharedValue<number>;
  invulnT: SharedValue<number>;
  /** Current scroll speed in px/s. */
  speed: SharedValue<number>;
  /** Remaining screen-shake strength. */
  shakeT: SharedValue<number>;
  /** Seconds since the last crash (large when there was none). */
  hitAge: SharedValue<number>;
  hitX: SharedValue<number>;
  hitY: SharedValue<number>;
  /** Remaining oil-slick spin time in seconds. */
  skidT: SharedValue<number>;
  /** Spin direction of the current skid (-1 or 1). */
  spinDir: SharedValue<number>;
  /** Remaining nitro time in seconds. */
  nitroT: SharedValue<number>;
  /** Hits the shield can still absorb (0 = none). */
  shield: SharedValue<number>;
  /** Remaining brake time in seconds. */
  brakeT: SharedValue<number>;
  /** Toggles a few times per second (lamps, beacons). Written only when it flips. */
  blink: SharedValue<number>;
  /** Faster toggle for traffic turn signals. */
  signalBlink: SharedValue<number>;
  /** Police lights: bit 1 = red on, bit 2 = blue on. */
  siren: SharedValue<number>;
  /** 0 clear, 1 rain, 2 snow. */
  weather: SharedValue<number>;
  /** Open lanes of the current gate (bit per lane); written only when a gate spawns. */
  gateMask: SharedValue<number>;
  /** Full length of the current nitro in seconds. */
  nitroFull: SharedValue<number>;
  /** Eased 0..1 strength of the rain/snow layer. */
  weatherAmt: SharedValue<number>;
  /** Last wet weather (1 rain, 2 snow), so the layer can fade out after it clears. */
  wetKind: SharedValue<number>;
  /** Handling numbers from the garage upgrades. */
  stats: SharedValue<CarStats>;
  roadOffset: SharedValue<number>;
  elapsed: SharedValue<number>;
  obstacles: SharedValue<ObstacleSlot[]>;
}

export interface GameControls {
  /** Worklet: move one lane left (-1) or right (+1). */
  moveLane: (dir: number) => void;
  /** Worklet: hop over obstacles if the cooldown allows it. */
  jump: () => void;
  /** Worklet: brake hard for a moment (swipe down). */
  brake: () => void;
  /** Worklet: start the run from the ready screen. */
  start: () => void;
  /** JS: reset everything and start a new run immediately. */
  restart: () => void;
  /** JS: reset everything and return to the start screen. */
  toMenu: () => void;
}

/**
 * Everything noteworthy the engine reports to the screen, which turns it into
 * sound, vibration and on-screen callouts. `value` carries event details.
 */
export type GameEventType =
  | 'start'
  | 'swish'
  | 'jump'
  | 'brake'
  /** value: km/h lost */
  | 'crash'
  /** value: km/h lost */
  | 'works'
  | 'skid'
  | 'shieldBreak'
  | 'smash'
  | 'nitro'
  | 'shield'
  /** value: metres added */
  | 'bonus'
  /** value: coins this run */
  | 'coin'
  /** A chase gate appeared ahead. */
  | 'gateAhead'
  /** Clean pass through a gate; value: coins awarded */
  | 'gate'
  /** Hit a gate barrier; value: km/h lost */
  | 'gateHit'
  /** The secret golden cookie was picked up. */
  | 'cookie'
  /** value: new level */
  | 'levelUp'
  /** Boosters used at the start; value: bit 1 nitro, 2 shield, 4 double coins */
  | 'boost'
  /** value: new weather (0 clear, 1 rain, 2 snow) */
  | 'weather'
  | 'clean'
  | 'danger'
  | 'gameover';

export type GameEventHandler = (type: GameEventType, value: number) => void;

const INITIAL_HUD: HudState = {
  distance: 0,
  kmh: Math.round((BASE_SPEED / PX_PER_METER) * 3.6),
  pressure: 0,
  jumpReady: true,
  jumpCharge: 1,
  level: 1,
  shield: 0,
  nitro: 0,
  brakeReady: true,
  coins: 0,
  weather: 0,
};

function pickHazard(distanceM: number, level: number): ObstacleKind {
  'worklet';
  const scale = 1 + (level - 1) * 0.1;
  const special = Math.random();
  const works = WORKS_CHANCE * scale;
  if (distanceM > WORKS_AFTER_M && special < works) return 'works';
  if (distanceM > OIL_AFTER_M && special < works + OIL_CHANCE * scale) return 'oil';
  const r = Math.random();
  if (r < 0.3) return 'cone';
  if (r < 0.58) return 'barrier';
  return 'car';
}

function pickPickup(hasShield: boolean): PickupKind {
  'worklet';
  const r = Math.random();
  if (r < 0.35) return 'nitro';
  if (r < 0.65 && !hasShield) return 'shield';
  return 'bonus';
}

/** Free slot of the given kind, starting at a random index so every variant gets used. */
function findSlot(arr: ObstacleSlot[], kind: ObstacleKind, allowOther: boolean): number {
  'worklet';
  const offset = Math.floor(Math.random() * arr.length);
  for (let k = 0; k < arr.length; k++) {
    const i = (offset + k) % arr.length;
    if (!arr[i].active && arr[i].kind === kind) return i;
  }
  if (!allowOther) return -1;
  for (let i = 0; i < arr.length; i++) {
    if (!arr[i].active && !isPickup(arr[i].kind) && arr[i].kind !== 'gate') return i;
  }
  return -1;
}

/** Activates a slot; returns the extra spacing the next row needs. */
function placeSlot(o: ObstacleSlot, lane: number, y: number): number {
  'worklet';
  o.active = true;
  o.lane = lane;
  o.laneF = lane;
  o.y = y;
  o.signalT = 0;
  o.signalDir = 0;
  o.laneChanged = false;
  o.speedF = o.kind === 'car' ? TRAFFIC_MIN_SPEED_F + Math.random() * (1 - TRAFFIC_MIN_SPEED_F) : 1;
  // A slow car drifts back towards the next row; reserve room for that.
  return (1 - o.speedF) * 900;
}

/** What the player ran into this frame. */
const HIT_NONE = 0;
const HIT_CRASH = 1;
const HIT_WORKS = 2;
const HIT_OIL = 3;
const HIT_SHIELD = 4;
const HIT_GATE = 5;

const PICK_NONE = 0;
const PICK_NITRO = 1;
const PICK_SHIELD = 2;
const PICK_BONUS = 3;
const PICK_COIN = 4;
const PICK_COOKIE = 5;

/** Weather: 0 = clear, 1 = rain, 2 = snow. */
export const Weather = { Clear: 0, Rain: 1, Snow: 2 } as const;
/** 'auto' changes the weather every few hundred metres; the others fix it (testing). */
export type WeatherMode = 'auto' | 'clear' | 'rain' | 'snow';
const WEATHER_MODE_CODE: Record<WeatherMode, number> = { auto: -1, clear: 0, rain: 1, snow: 2 };

export interface EngineOptions {
  weatherMode?: WeatherMode;
  /** Christmas mode: snow instead of rain in auto weather. */
  festive?: boolean;
  /** Upgrade-derived handling; applied from the next frame. */
  stats?: CarStats;
  /** Saved record, used to flag a new best. */
  best?: number;
  /** Whether the secret cookie may spawn (the skin is still locked). */
  secretAvailable?: boolean;
  /** Called as a run starts: boosters bought for it (they are used up). */
  takeBoosters?: () => BoosterId[];
  onEvent?: GameEventHandler;
}

const STOCK_STATS = computeStats(STOCK_UPGRADES);

export function useGameEngine(
  layout: GameLayout,
  {
    stats = STOCK_STATS,
    best = 0,
    secretAvailable = false,
    weatherMode = 'auto',
    festive = false,
    takeBoosters,
    onEvent,
  }: EngineOptions = {},
) {
  // Worklets need a stable JS function to call back into; it forwards to the latest handler.
  const eventRef = useRef(onEvent);
  useEffect(() => {
    eventRef.current = onEvent;
  }, [onEvent]);
  const emit = useCallback((type: GameEventType, value: number) => eventRef.current?.(type, value), []);

  const statsSV = useSharedValue(stats);
  useEffect(() => {
    statsSV.set(stats);
  }, [stats, statsSV]);
  const weatherModeSV = useSharedValue(WEATHER_MODE_CODE[weatherMode]);
  useEffect(() => {
    weatherModeSV.set(WEATHER_MODE_CODE[weatherMode]);
  }, [weatherMode, weatherModeSV]);
  const festiveSV = useSharedValue(festive);
  useEffect(() => {
    festiveSV.set(festive);
  }, [festive, festiveSV]);
  const secretSV = useSharedValue(secretAvailable);
  useEffect(() => {
    secretSV.set(secretAvailable);
  }, [secretAvailable, secretSV]);
  const boostersRef = useRef(takeBoosters);
  useEffect(() => {
    boostersRef.current = takeBoosters;
  }, [takeBoosters]);
  const bestRef = useRef(best);
  useEffect(() => {
    bestRef.current = best;
  }, [best]);

  const layoutSV = useSharedValue(layout);
  useEffect(() => {
    layoutSV.set(layout);
  }, [layout, layoutSV]);

  const status = useSharedValue<number>(GameStatus.Ready);
  const lane = useSharedValue(1);
  const playerX = useSharedValue(1);
  const policeX = useSharedValue(1);
  const policeGap = useSharedValue(1);
  const policeVis = useSharedValue(1);
  const sirenPhase = useSharedValue(0);
  const jumpT = useSharedValue(0);
  const jumpCd = useSharedValue(0);
  const invulnT = useSharedValue(0);
  const slowT = useSharedValue(0);
  const brakeT = useSharedValue(0);
  const brakeCd = useSharedValue(0);
  const nitroT = useSharedValue(0);
  const shield = useSharedValue(0);
  const cleanT = useSharedValue(0);
  const cleanBonusT = useSharedValue(0);
  const level = useSharedValue(1);
  const dangerArmed = useSharedValue(true);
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
  // Set inside obstacles.modify(); a local variable would not survive the worklet closure copy.
  const hitKind = useSharedValue(HIT_NONE);
  const pickKind = useSharedValue(PICK_NONE);
  const smashed = useSharedValue(0);
  const nextGateM = useSharedValue(GATE_FIRST_M);
  const weather = useSharedValue<number>(Weather.Clear);
  /** Eased 0..1 intensity of the current rain/snow, for the visuals. */
  const weatherAmt = useSharedValue(0);
  const nextWeatherM = useSharedValue(WEATHER_FIRST_M);
  /** Discrete blink states: views that read only these re-run when they flip, not every frame. */
  const blink = useSharedValue(0);
  const signalBlink = useSharedValue(0);
  /** Siren lights: bit 1 = red on, bit 2 = blue on. */
  const siren = useSharedValue(0);
  /** Current road slipperiness 0..~0.55, already reduced by the grip upgrade. */
  const slipSV = useSharedValue(0);
  const gateMask = useSharedValue(0);
  /** Length of the current nitro (pickup or start booster), for the HUD bar and flames. */
  const nitroFull = useSharedValue(3);
  /** 2 with the double-coins booster. */
  const coinMul = useSharedValue(1);
  const wetKind = useSharedValue<number>(Weather.Rain);
  const gatePassed = useSharedValue(0);
  const gateSpawned = useSharedValue(0);
  const coins = useSharedValue(0);
  const cleanStreaks = useSharedValue(0);
  const rowSpace = useSharedValue(0);
  const skidT = useSharedValue(0);
  const spinDir = useSharedValue(1);
  const obstacles = useSharedValue<ObstacleSlot[]>(createObstaclePool());

  // HUD numbers go to a store, not React state: only the HUD re-renders, not the whole screen.
  const [hudStore] = useState(() => createStore<HudState>(INITIAL_HUD));
  const setHud = useCallback((h: HudState) => hudStore.set(h), [hudStore]);
  const [phase, setPhase] = useState<GamePhase>('ready');
  const [result, setResult] = useState<RunResult>({
    id: 0,
    distance: 0,
    maxKmh: 0,
    newBest: false,
    coins: 0,
    cleanStreaks: 0,
  });
  const runId = useRef(0);

  const onStarted = useCallback(() => setPhase('running'), []);
  const onGameOver = useCallback((distanceM: number, maxKmh: number, coinCount: number, streaks: number) => {
    const newBest = distanceM > bestRef.current;
    runId.current += 1;
    setResult({ id: runId.current, distance: distanceM, maxKmh, newBest, coins: coinCount, cleanStreaks: streaks });
    setPhase('over');
    eventRef.current?.('gameover', distanceM);
  }, []);

  useFrameCallback((frame) => {
    'worklet';
    const dt = Math.min((frame.timeSincePreviousFrame ?? 16) / 1000, 0.05);
    elapsed.value += dt;
    // Performance: a shared value that is written notifies every view reading it, so timers
    // that are already at rest are not written at all.
    if (hitAge.value < 2) hitAge.value += dt;
    if (shakeT.value > 0) shakeT.value = Math.max(0, shakeT.value - dt);
    // The siren keeps flashing on the ready and game-over screens too.
    sirenPhase.value += dt * (2.2 + 3 * (1 - policeVis.value));
    const t = sirenPhase.value % 1;
    const tb = (sirenPhase.value + 0.5) % 1;
    const sirenNow =
      (t < 0.12 || (t > 0.2 && t < 0.32) ? 1 : 0) | (tb < 0.12 || (tb > 0.2 && tb < 0.32) ? 2 : 0);
    if (sirenNow !== siren.value) siren.value = sirenNow;
    const blinkNow = Math.floor(elapsed.value * 3.2) % 2;
    if (blinkNow !== blink.value) blink.value = blinkNow;
    const signalNow = Math.floor(elapsed.value * 6) % 2;
    if (signalNow !== signalBlink.value) signalBlink.value = signalNow;
    if (status.value !== GameStatus.Running) return;

    const L = layoutSV.value;
    const S = statsSV.value;

    // Timers (only written while running down).
    if (jumpT.value > 0) jumpT.value = Math.max(0, jumpT.value - dt);
    if (jumpCd.value > 0) jumpCd.value = Math.max(0, jumpCd.value - dt);
    if (invulnT.value > 0) invulnT.value = Math.max(0, invulnT.value - dt);
    if (slowT.value > 0) slowT.value = Math.max(0, slowT.value - dt);
    if (skidT.value > 0) skidT.value = Math.max(0, skidT.value - dt);
    if (brakeT.value > 0) brakeT.value = Math.max(0, brakeT.value - dt);
    if (brakeCd.value > 0) brakeCd.value = Math.max(0, brakeCd.value - dt);
    if (nitroT.value > 0) nitroT.value = Math.max(0, nitroT.value - dt);

    // Weather: fixed from the menu, or changing every few hundred metres.
    const mode = weatherModeSV.value;
    let wNow = weather.value;
    if (mode >= 0) {
      wNow = mode;
    } else if (distance.value >= nextWeatherM.value) {
      nextWeatherM.value = distance.value + WEATHER_SEGMENT_M + Math.random() * WEATHER_SEGMENT_RAND_M;
      const wet = festiveSV.value ? Weather.Snow : Weather.Rain;
      wNow = wNow === Weather.Clear ? wet : Math.random() < 0.6 ? Weather.Clear : wet;
    }
    if (wNow !== weather.value) {
      weather.value = wNow;
      if (wNow !== Weather.Clear) wetKind.value = wNow;
      scheduleOnRN(emit, 'weather', wNow);
    }
    const wTarget = wNow === Weather.Clear ? 0 : 1;
    if (weatherAmt.value !== wTarget) {
      const step = dt * 0.5;
      weatherAmt.value =
        Math.abs(wTarget - weatherAmt.value) <= step ? wTarget : weatherAmt.value + Math.sign(wTarget - weatherAmt.value) * step;
    }
    // Slippery road: rain a bit, snow clearly; better grip upgrades cancel part of it.
    const slip =
      (wNow === Weather.Snow ? SNOW_SLIP : wNow === Weather.Rain ? RAIN_SLIP : 0) *
      weatherAmt.value *
      (1 - S.weatherRelief);
    if (Math.abs(slip - slipSV.value) > 0.01 || (slip === 0 && slipSV.value !== 0)) slipSV.value = slip;

    // Difficulty level.
    const lvl = Math.min(MAX_LEVEL, 1 + Math.floor(distance.value / LEVEL_METERS));
    if (lvl > level.value) {
      level.value = lvl;
      scheduleOnRN(emit, 'levelUp', lvl);
    }

    // Speed ramps up with distance; crashes and brakes slow down, nitro boosts.
    // The actual speed eases towards the target so every change reads smoothly.
    const base = speedAt(distance.value, S.speedMul);
    let factor = 1;
    if (slowT.value > 0) factor *= HIT_SLOWDOWN;
    // On a slippery road the brakes bite less.
    if (brakeT.value > 0) factor *= Math.min(0.9, BRAKE_FACTOR + slip * 0.3);
    if (nitroT.value > 0) factor *= NITRO_BOOST;
    const target = base * factor;
    // Slow-downs ease in instead of cutting the speed at once.
    const rate = target < speedSV.value ? 5 : S.recoverRate;
    speedSV.value += (target - speedSV.value) * Math.min(1, dt * rate);
    const speed = speedSV.value;
    if (speed > maxSpeed.value) maxSpeed.value = speed;
    const dy = speed * dt;
    roadOffset.value += dy;
    distance.value += dy / PX_PER_METER;

    // Chase: the police creeps closer all the time; clean driving pushes it back.
    cleanT.value += dt;
    cleanBonusT.value += dt;
    let gapRate =
      (cleanT.value > CLEAN_AFTER_SEC ? GAP_CLEAN_RECOVERY_PER_SEC * S.cleanMul : GAP_RECOVERY_PER_SEC) -
      (POLICE_CREEP_BASE + POLICE_CREEP_PER_LEVEL * (level.value - 1)) * S.creepMul;
    if (nitroT.value > 0) gapRate += 0.08;
    policeGap.value = Math.min(1, policeGap.value + gapRate * dt);
    if (cleanBonusT.value >= CLEAN_BONUS_SEC) {
      cleanBonusT.value = 0;
      policeGap.value = Math.min(1, policeGap.value + CLEAN_BONUS_GAP);
      cleanStreaks.value += 1;
      scheduleOnRN(emit, 'clean', 0);
    }
    policeVis.value += (policeGap.value - policeVis.value) * Math.min(1, dt * 2.4);
    // Closer police reacts faster to the player's lane changes.
    policeX.value += (playerX.value - policeX.value) * Math.min(1, dt * (2.5 + (1 - policeVis.value) * 4));

    nextSpawn.value -= dy;
    const shouldSpawn = nextSpawn.value <= 0;
    hitKind.value = HIT_NONE;
    pickKind.value = PICK_NONE;
    smashed.value = 0;
    gatePassed.value = 0;
    gateSpawned.value = 0;
    const distM = distance.value;
    const curLevel = level.value;
    const hasShield = shield.value > 0;
    const cookieMayAppear = secretSV.value && distance.value > SECRET_COOKIE_AFTER_M;
    const nitroOn = nitroT.value > 0;

    obstacles.modify((arr) => {
      'worklet';
      if (shouldSpawn) {
        rowSpace.value = 0;
        const freeLane = Math.floor(Math.random() * LANE_COUNT);
        const y0 = -L.carH * 2 - 20;
        const pattern = Math.random();
        const gateSlot = distM >= nextGateM.value ? findSlot(arr, 'gate', false) : -1;
        if (gateSlot !== -1) {
          // Chase gate: the whole row. 1 open lane from level 3 on (sometimes), otherwise 2.
          nextGateM.value = distM + GATE_EVERY_MIN_M + Math.random() * GATE_EVERY_RAND_M;
          const openCount = curLevel >= 3 && Math.random() < 0.5 ? 1 : 2;
          // The main open lane is the one with the most room in front of the gate.
          let openLane = freeLane;
          let bestRoom = -1;
          for (let l = 0; l < LANE_COUNT; l++) {
            let room = 1e9;
            for (let j = 0; j < arr.length; j++) {
              const q = arr[j];
              if (!q.active || isPickup(q.kind) || (q.lane !== l && Math.round(q.laneF) !== l)) continue;
              room = Math.min(room, Math.abs(q.y - y0));
            }
            if (room > bestRoom) {
              bestRoom = room;
              openLane = l;
            }
          }
          let mask = 1 << openLane;
          if (openCount === 2) {
            const second = (openLane + 1 + Math.floor(Math.random() * 2)) % LANE_COUNT;
            mask |= 1 << second;
          }
          const g = arr[gateSlot];
          // Set back from the previous row, so there is time to line up for the open lane.
          const gy = y0 - L.carH * 1.4;
          placeSlot(g, 1, gy);
          g.mask = mask;
          g.gateState = 0;
          gateMask.value = mask;
          // Room for the gantry above the barriers, and a clear run-out behind it.
          rowSpace.value = L.carH * 1.6 + L.carH * 1.4;
          gateSpawned.value = 1;
          // A few coins in the open lane, behind the gantry.
          for (let c = 0; c < 3; c++) {
            const i = findSlot(arr, 'coin', false);
            if (i === -1) break;
            placeSlot(arr[i], openLane, gy - L.carH * 1.1 - c * L.laneW * 0.42);
          }
        } else if (curLevel >= 2 && pattern < 0.14) {
          // Lane closure: a line of cones, sometimes with a car alongside.
          const coneLane = (freeLane + 1 + Math.floor(Math.random() * 2)) % LANE_COUNT;
          const step = L.carH * 0.75;
          for (let c = 0; c < 3; c++) {
            const i = findSlot(arr, 'cone', false);
            if (i === -1) break;
            placeSlot(arr[i], coneLane, y0 - c * step);
          }
          rowSpace.value = step * 2 + L.carH * 0.5;
          if (Math.random() < 0.5) {
            const carLane = 3 - freeLane - coneLane;
            const i = findSlot(arr, 'car', false);
            if (i !== -1) {
              rowSpace.value += placeSlot(arr[i], carLane, y0 - step);
            }
          }
        } else {
          const doubleChance = Math.min(DOUBLE_ROW_MAX, DOUBLE_ROW_BASE + DOUBLE_ROW_PER_LEVEL * curLevel);
          const rows = distM > DOUBLE_ROW_AFTER_M && Math.random() < doubleChance ? 2 : 1;
          let placed = 0;
          for (let l = 0; l < LANE_COUNT && placed < rows; l++) {
            // Always leave at least one lane open.
            const candidate = (freeLane + 1 + l) % LANE_COUNT;
            if (candidate === freeLane) continue;
            const i = findSlot(arr, pickHazard(distM, curLevel), true);
            if (i === -1) break;
            const size = obstacleSize(arr[i].kind, L);
            const extra = placeSlot(arr[i], candidate, -size.h - 20 - Math.random() * 30);
            rowSpace.value = Math.max(rowSpace.value, size.h - L.carH + extra);
            placed++;
          }
        }
        // Power-ups sit in the open lane, as a reward for taking it. Very rarely: the secret cookie.
        const isGateRow = gateSpawned.value === 1;
        const cookieSlot =
          !isGateRow && cookieMayAppear && Math.random() < SECRET_COOKIE_CHANCE ? findSlot(arr, 'cookie', false) : -1;
        if (cookieSlot !== -1) {
          placeSlot(arr[cookieSlot], freeLane, y0 + L.carH * 0.6);
        } else if (!isGateRow && distM > PICKUP_AFTER_M && Math.random() < PICKUP_CHANCE) {
          const i = findSlot(arr, pickPickup(hasShield), false);
          if (i !== -1) placeSlot(arr[i], freeLane, y0 + L.carH * 0.6);
        }
        // Coin trail along the open lane, ahead of (above) any power-up.
        if (!isGateRow && Math.random() < COIN_TRAIL_CHANCE) {
          const count = 3 + Math.floor(Math.random() * 3);
          const step = L.laneW * 0.42;
          for (let c = 0; c < count; c++) {
            const i = findSlot(arr, 'coin', false);
            if (i === -1) break;
            placeSlot(arr[i], freeLane, y0 - L.carH * 0.2 - c * step);
          }
        }
      }

      const px = L.roadLeft + (playerX.value + 0.5) * L.laneW;
      const pad = L.carW * 0.12;
      const pLeft = px - L.carW / 2 + pad;
      const pRight = px + L.carW / 2 - pad;
      const pTop = L.playerY + pad;
      const pBottom = L.playerY + L.carH - pad;
      const canCollide = jumpT.value <= 0 && invulnT.value <= 0 && skidT.value <= 0;
      // MAGNES: coins in this and the neighbouring lanes, within reach ahead, drift into the car's lane.
      const magnetTop = L.playerY - L.carH * S.magnetRange;
      const magnetPull = Math.min(1, dt * 9);
      const laneChangeChance = curLevel >= 2 ? TRAFFIC_LANE_CHANGE_CHANCE * (0.6 + curLevel * 0.1) : 0;

      for (let i = 0; i < arr.length; i++) {
        const o = arr[i];
        if (!o.active) continue;
        o.y += dy * o.speedF;
        if (o.y > L.height + 40) {
          o.active = false;
          continue;
        }
        if (
          o.kind === 'coin' &&
          S.magnetRange > 0 &&
          o.y > magnetTop &&
          o.y < L.playerY + L.carH &&
          Math.abs(o.laneF - playerX.value) < 1.2
        ) {
          o.laneF += (playerX.value - o.laneF) * magnetPull;
        }

        // Traffic: signal, then change lane (only well ahead of the player).
        if (o.kind === 'car') {
          if (o.signalDir !== 0) {
            if (o.signalT > 0) {
              o.signalT -= dt;
              if (o.signalT <= 0) {
                o.signalT = 0;
                o.lane += o.signalDir;
              }
            } else {
              const d = o.lane - o.laneF;
              const stepF = dt * 1.7;
              if (Math.abs(d) <= stepF) {
                o.laneF = o.lane;
                o.signalDir = 0;
              } else {
                o.laneF += Math.sign(d) * stepF;
              }
            }
          } else if (
            !o.laneChanged &&
            o.y > -L.carH * 0.5 &&
            o.y < L.height * 0.22 &&
            Math.random() < laneChangeChance * dt
          ) {
            let dir = Math.random() < 0.5 ? -1 : 1;
            if (o.lane + dir < 0 || o.lane + dir > LANE_COUNT - 1) dir = -dir;
            const to = o.lane + dir;
            // Only into a lane with nothing nearby, so the open lane of every row survives.
            let clear = true;
            for (let j = 0; j < arr.length; j++) {
              const q = arr[j];
              if (j === i || !q.active) continue;
              if (q.kind !== 'gate' && q.lane !== to && Math.round(q.laneF) !== to) continue;
              if (q.y > o.y - L.carH * 2.4 && q.y < o.y + L.carH * 3.4) {
                clear = false;
                break;
              }
            }
            o.laneChanged = true;
            if (clear) {
              o.signalDir = dir;
              o.signalT = LANE_SIGNAL_SEC;
            }
          }
        }
      }

      // A car that is about to hit whatever is ahead of it in its lane brakes to match it.
      for (let i = 0; i < arr.length; i++) {
        const b = arr[i];
        if (!b.active || b.kind !== 'car') continue;
        for (let j = 0; j < arr.length; j++) {
          const a = arr[j];
          // A gate spans every lane, so traffic ahead of it keeps clear of the open lane.
          if (j === i || !a.active || (a.lane !== b.lane && a.kind !== 'gate') || a.y >= b.y) continue;
          const ha = obstacleSize(a.kind, L).h;
          // Traffic keeps well ahead of a gate, so the open lane in front of it stays usable.
          const margin = a.kind === 'gate' ? L.carH * 1.8 : L.carH * 0.35;
          if (a.y + ha + margin > b.y) {
            if (a.speedF > b.speedF) b.speedF = a.speedF;
            a.y = Math.min(a.y, b.y - ha - margin);
          }
        }
      }

      for (let i = 0; i < arr.length; i++) {
        const o = arr[i];
        if (!o.active) continue;
        const size = obstacleSize(o.kind, L);
        if (o.kind === 'gate') {
          if (o.gateState === 2) continue;
          // Fully behind the player: a clean pass unless a barrier was touched.
          if (o.y > pBottom) {
            if (o.gateState === 0) gatePassed.value = 1;
            o.gateState = 2;
            continue;
          }
          if (!(pBottom > o.y && pTop < o.y + size.h)) continue;
          for (let l = 0; l < LANE_COUNT; l++) {
            if (o.mask & (1 << l)) continue;
            const bLeft = L.roadLeft + l * L.laneW + L.laneW * 0.04;
            const bRight = bLeft + L.laneW * 0.92;
            if (!(pRight > bLeft && pLeft < bRight)) continue;
            // Any contact with a barrier voids the reward; it only hurts when the car can collide.
            o.gateState = 1;
            if (nitroOn) {
              smashed.value = 1;
              hitX.value = (Math.max(pLeft, bLeft) + Math.min(pRight, bRight)) / 2;
              hitY.value = o.y;
            } else if (canCollide && hitKind.value === HIT_NONE) {
              hitX.value = (Math.max(pLeft, bLeft) + Math.min(pRight, bRight)) / 2;
              hitY.value = Math.max(pTop, o.y);
              hitKind.value = hasShield ? HIT_SHIELD : HIT_GATE;
            }
            break;
          }
          continue;
        }
        const ox = L.roadLeft + (o.laneF + 0.5) * L.laneW;
        const oLeft = ox - size.w / 2;
        const oRight = ox + size.w / 2;
        if (!(pRight > oLeft && pLeft < oRight && pBottom > o.y && pTop < o.y + size.h)) continue;

        if (isPickup(o.kind)) {
          o.active = false;
          if (o.kind === 'cookie') {
            pickKind.value = PICK_COOKIE;
            continue;
          }
          if (o.kind === 'coin') {
            coins.value += coinMul.value;
            if (pickKind.value === PICK_NONE) pickKind.value = PICK_COIN;
            continue;
          }
          pickKind.value = o.kind === 'nitro' ? PICK_NITRO : o.kind === 'shield' ? PICK_SHIELD : PICK_BONUS;
          continue;
        }
        if (nitroOn) {
          // Nitro ploughs through everything except oil, which it simply skims over.
          if (o.kind !== 'oil') {
            o.active = false;
            smashed.value = 1;
            hitX.value = ox;
            hitY.value = Math.max(pTop, o.y);
          }
          continue;
        }
        if (!canCollide || hitKind.value !== HIT_NONE) continue;
        hitX.value = (Math.max(pLeft, oLeft) + Math.min(pRight, oRight)) / 2;
        hitY.value = Math.max(pTop, o.y);
        if (hasShield) {
          if (o.kind !== 'oil') o.active = false;
          hitKind.value = HIT_SHIELD;
          continue;
        }
        if (o.kind === 'oil') {
          // The slick stays on the road; the skid makes the car immune for a moment.
          hitKind.value = HIT_OIL;
          continue;
        }
        o.active = false;
        hitKind.value = o.kind === 'works' ? HIT_WORKS : HIT_CRASH;
      }
      return arr;
    });

    if (shouldSpawn) {
      const L2 = layoutSV.value;
      // Long obstacles and slow traffic push the next row further back so a lane stays reachable.
      // The gap also grows with speed, so the reaction time does not shrink as fast as the road speeds up.
      nextSpawn.value =
        L2.carH * SPAWN_GAP_CARS +
        SPAWN_GAP_BASE_PX +
        Math.random() * SPAWN_GAP_RAND_PX +
        speed * SPAWN_GAP_SPEED_SEC +
        Math.max(0, rowSpace.value);
    }

    // Power-ups.
    const picked = pickKind.value;
    if (picked === PICK_NITRO) {
      nitroT.value = S.nitroSec;
      nitroFull.value = S.nitroSec;
      policeGap.value = Math.min(1, policeGap.value + S.nitroGapBonus);
      shakeT.value = Math.max(shakeT.value, 0.12);
      scheduleOnRN(emit, 'nitro', 0);
    } else if (picked === PICK_SHIELD) {
      shield.value = S.shieldHits;
      scheduleOnRN(emit, 'shield', 0);
    } else if (picked === PICK_BONUS) {
      distance.value += BONUS_METERS;
      scheduleOnRN(emit, 'bonus', BONUS_METERS);
    } else if (picked === PICK_COOKIE) {
      // One per run is enough; the screen unlocks the skin.
      secretSV.set(false);
      shakeT.value = Math.max(shakeT.value, 0.15);
      scheduleOnRN(emit, 'cookie', 0);
    } else if (picked === PICK_COIN) {
      scheduleOnRN(emit, 'coin', coins.value);
    }
    if (smashed.value) {
      hitAge.value = 0;
      shakeT.value = Math.max(shakeT.value, 0.2);
      scheduleOnRN(emit, 'smash', 0);
    }

    const kindHit = hitKind.value;
    const kmhLost = Math.round(((speed * (1 - HIT_SLOWDOWN)) / PX_PER_METER) * 3.6);
    // Chain protection: a second hit right after the first costs less, so one mistake
    // does not snowball into a lost run.
    const chain = cleanT.value < CHAIN_HIT_WINDOW_SEC ? CHAIN_HIT_FACTOR : 1;
    // PANCERZ softens real crashes (not oil, which is a grip matter).
    const armor = chain * S.hitPenaltyMul;
    if (kindHit === HIT_SHIELD) {
      shield.value = Math.max(0, shield.value - 1);
      invulnT.value = SHIELD_INVULNERABLE_SEC;
      hitAge.value = 0;
      shakeT.value = 0.2;
      scheduleOnRN(emit, 'shieldBreak', 0);
    } else if (kindHit === HIT_OIL) {
      policeGap.value -= S.oilPenalty * (1 + slip * 0.5) * chain;
      skidT.value = S.skidSec * (1 + slip * 0.6);
      slowT.value = SKID_SLOW_SEC;
      shakeT.value = 0.2;
      cleanT.value = 0;
      cleanBonusT.value = 0;
      let dir = Math.random() < 0.5 ? -1 : 1;
      if (lane.value + dir < 0 || lane.value + dir > LANE_COUNT - 1) dir = -dir;
      spinDir.value = dir;
      lane.value = lane.value + dir;
      playerX.value = withTiming(lane.value, {
        duration: skidT.value * 600,
        easing: Easing.inOut(Easing.quad),
      });
      scheduleOnRN(emit, 'skid', 0);
    } else if (kindHit === HIT_GATE) {
      policeGap.value -= GATE_GAP_PENALTY * armor;
      invulnT.value = HIT_INVULNERABLE_SEC;
      slowT.value = S.hitSlowSec * (1 + slip * 0.3);
      shakeT.value = 0.55;
      hitAge.value = 0;
      cleanT.value = 0;
      cleanBonusT.value = 0;
      scheduleOnRN(emit, 'gateHit', kmhLost);
    } else if (kindHit === HIT_CRASH || kindHit === HIT_WORKS) {
      const works = kindHit === HIT_WORKS;
      policeGap.value -= (works ? WORKS_GAP_PENALTY : HIT_GAP_PENALTY) * armor;
      invulnT.value = HIT_INVULNERABLE_SEC;
      slowT.value = S.hitSlowSec * (1 + slip * 0.3);
      shakeT.value = works ? 0.6 : 0.45;
      hitAge.value = 0;
      cleanT.value = 0;
      cleanBonusT.value = 0;
      scheduleOnRN(emit, works ? 'works' : 'crash', kmhLost);
    }

    if (gateSpawned.value) scheduleOnRN(emit, 'gateAhead', 0);
    if (gatePassed.value) {
      policeGap.value = Math.min(1, policeGap.value + GATE_GAP_BONUS);
      const gateCoins = Math.round(GATE_COINS * S.rewardMul) * coinMul.value;
      coins.value += gateCoins;
      scheduleOnRN(emit, 'gate', gateCoins);
    }

    if (policeGap.value < 0.3 && dangerArmed.value && policeGap.value > 0) {
      dangerArmed.value = false;
      scheduleOnRN(emit, 'danger', 0);
    } else if (policeGap.value > 0.5) {
      dangerArmed.value = true;
    }

    const over = policeGap.value <= 0;
    if (over) {
      policeGap.value = 0;
      status.value = GameStatus.Over;
      scheduleOnRN(
        onGameOver,
        Math.floor(distance.value),
        Math.round((maxSpeed.value / PX_PER_METER) * 3.6),
        coins.value,
        cleanStreaks.value,
      );
    }

    hudTimer.value += dt;
    if (
      hudTimer.value >= HUD_INTERVAL_SEC ||
      kindHit !== HIT_NONE ||
      picked !== PICK_NONE ||
      gatePassed.value === 1 ||
      over
    ) {
      hudTimer.value = 0;
      scheduleOnRN(setHud, {
        distance: Math.floor(distance.value),
        kmh: Math.round((speed / PX_PER_METER) * 3.6),
        pressure: 1 - policeGap.value,
        jumpReady: jumpCd.value <= 0,
        jumpCharge: 1 - jumpCd.value / S.jumpCooldown,
        level: level.value,
        shield: shield.value,
        nitro: nitroT.value / nitroFull.value,
        brakeReady: brakeCd.value <= 0,
        coins: coins.value,
        weather: weather.value,
      });
    }
  });

  const moveLane = (dir: number) => {
    'worklet';
    if (status.value !== GameStatus.Running || skidT.value > 0) return;
    const next = Math.max(0, Math.min(LANE_COUNT - 1, lane.value + dir));
    if (next === lane.value) return;
    lane.set(next);
    scheduleOnRN(emit, 'swish', 0);
    // On a slippery road the car reacts later and slides past the lane line before settling.
    const slip = slipSV.value;
    playerX.set(withTiming(next, {
      duration: statsSV.value.laneChangeMs * (1 + slip * 1.2),
      easing: slip > 0.05 ? Easing.out(Easing.back(1 + slip * 4)) : Easing.out(Easing.cubic),
    }));
  };

  const jump = () => {
    'worklet';
    if (status.value !== GameStatus.Running || skidT.value > 0) return;
    if (jumpCd.value > 0 || jumpT.value > 0) return;
    jumpT.set(statsSV.value.jumpSec);
    jumpCd.set(statsSV.value.jumpCooldown);
    scheduleOnRN(emit, 'jump', 0);
  };

  const brake = () => {
    'worklet';
    if (status.value !== GameStatus.Running || skidT.value > 0) return;
    if (brakeCd.value > 0 || nitroT.value > 0) return;
    brakeT.set(BRAKE_SEC);
    brakeCd.set(statsSV.value.brakeCooldown);
    policeGap.set(Math.max(0.02, policeGap.value - BRAKE_GAP_PENALTY));
    scheduleOnRN(emit, 'brake', 0);
  };

  const start = () => {
    'worklet';
    if (status.value !== GameStatus.Ready) return;
    status.set(GameStatus.Running);
    scheduleOnRN(emit, 'start', 0);
    scheduleOnRN(onStarted);
  };

  /** Weather at the start line: fixed mode, or snow in festive auto mode, otherwise clear. */
  const startWeather = useCallback(() => {
    const code = WEATHER_MODE_CODE[weatherMode];
    const w = code >= 0 ? code : festive ? Weather.Snow : Weather.Clear;
    weather.set(w);
    if (w !== Weather.Clear) wetKind.set(w);
    weatherAmt.set(w === Weather.Clear ? 0 : 1);
    slipSV.set(0);
    nextWeatherM.set(WEATHER_FIRST_M);
    setHud({ ...hudStore.get(), weather: w });
  }, [weatherMode, festive, weather, weatherAmt, wetKind, slipSV, nextWeatherM, setHud, hudStore]);
  // Menu changes apply right away on the start screen (mid-run, fixed modes switch live).
  useEffect(() => {
    if (status.get() !== GameStatus.Running) startWeather();
  }, [startWeather, status]);
  const startWeatherRef = useRef(startWeather);
  useEffect(() => {
    startWeatherRef.current = startWeather;
  }, [startWeather]);

  /** Resets the run; then either drives off again or goes back to the start screen. */
  const reset = useCallback((toMenu: boolean) => {
    // Keep the loop paused while values are reset, then resume.
    status.set(GameStatus.Over);
    lane.set(1);
    playerX.set(1);
    policeX.set(1);
    policeGap.set(1);
    policeVis.set(1);
    jumpT.set(0);
    jumpCd.set(0);
    invulnT.set(0);
    slowT.set(0);
    brakeT.set(0);
    brakeCd.set(0);
    nitroT.set(0);
    shield.set(0);
    cleanT.set(0);
    cleanBonusT.set(0);
    level.set(1);
    dangerArmed.set(true);
    distance.set(0);
    roadOffset.set(0);
    nextSpawn.set(FIRST_SPAWN_PX);
    hudTimer.set(0);
    speedSV.set(BASE_SPEED);
    maxSpeed.set(BASE_SPEED);
    shakeT.set(0);
    hitAge.set(99);
    skidT.set(0);
    coins.set(0);
    cleanStreaks.set(0);
    nextGateM.set(GATE_FIRST_M);
    obstacles.set(createObstaclePool());
    setHud(INITIAL_HUD);
    startWeatherRef.current();
    if (toMenu) {
      setPhase('ready');
      status.set(GameStatus.Ready);
      return;
    }
    setPhase('running');
    eventRef.current?.('start', 0);
    // Boosters bought in the garage, plus TARCZA+'s chance of a free starting shield.
    const S = statsSV.get();
    const boosters = boostersRef.current?.() ?? [];
    let used = 0;
    nitroFull.set(S.nitroSec);
    coinMul.set(1);
    if (boosters.includes('nitroStart')) {
      nitroT.set(NITRO_START_SEC);
      nitroFull.set(NITRO_START_SEC);
      used |= 1;
    }
    if (boosters.includes('shieldStart') || Math.random() < S.startShieldChance) {
      shield.set(S.shieldHits);
      if (boosters.includes('shieldStart')) used |= 2;
    }
    if (boosters.includes('doubleCoins')) {
      coinMul.set(2);
      used |= 4;
    }
    if (used) eventRef.current?.('boost', used);
    status.set(GameStatus.Running);
  }, [
    status, lane, playerX, policeX, policeGap, policeVis, jumpT, jumpCd, invulnT, slowT,
    brakeT, brakeCd, nitroT, shield, cleanT, cleanBonusT, level, dangerArmed,
    distance, roadOffset, nextSpawn, hudTimer, obstacles, speedSV, maxSpeed, shakeT, hitAge, skidT,
    coins, cleanStreaks, nextGateM, setHud, statsSV, nitroFull, coinMul,
  ]);
  const restart = useCallback(() => reset(false), [reset]);
  const toMenu = useCallback(() => reset(true), [reset]);

  // Stable object (shared values never change identity), so memoised views do not re-render.
  const [shared] = useState<GameSharedState>(() => ({
    layout: layoutSV,
    status,
    lane,
    playerX,
    policeX,
    policeGap,
    policeVis,
    sirenPhase,
    jumpT,
    invulnT,
    speed: speedSV,
    shakeT,
    hitAge,
    hitX,
    hitY,
    skidT,
    spinDir,
    nitroT,
    shield,
    brakeT,
    blink,
    signalBlink,
    siren,
    weather,
    weatherAmt,
    wetKind,
    gateMask,
    nitroFull,
    stats: statsSV,
    roadOffset,
    elapsed,
    obstacles,
  }));

  const controls: GameControls = { moveLane, jump, brake, start, restart, toMenu };

  return { shared, controls, hudStore: hudStore as Store<HudState>, phase, result };
}
