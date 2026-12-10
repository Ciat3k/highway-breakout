/** 'gate' is the chase gate: a gantry over the road with 1-2 lanes closed by barriers. */
export type HazardKind = 'cone' | 'barrier' | 'car' | 'oil' | 'works' | 'gate';
export type PickupKind = 'nitro' | 'shield' | 'bonus';
/** 'cookie' is the rare secret pickup that unlocks the CIAST3K skin. */
export type CollectKind = PickupKind | 'coin' | 'cookie';
export type ObstacleKind = HazardKind | CollectKind;

/** One reusable obstacle in the fixed-size pool simulated on the UI thread. */
export interface ObstacleSlot {
  kind: ObstacleKind;
  active: boolean;
  /** Lane the object occupies (or is moving into). */
  lane: number;
  /** Lane position used for drawing and collisions; follows `lane` during a lane change. */
  laneF: number;
  /** Top edge in screen pixels. */
  y: number;
  /** Fraction of the road speed the object scrolls at (traffic is a bit slower than 1). */
  speedF: number;
  /** Seconds left of the turn signal before a traffic car changes lane. */
  signalT: number;
  /** -1/+1 while signalling or changing lane, 0 otherwise. */
  signalDir: number;
  /** A car changes lane at most once. */
  laneChanged: boolean;
  /** Gate only: bit i set = lane i is open. */
  mask: number;
  /** Gate only: 0 = not passed yet, 1 = touched (no reward), 2 = resolved. */
  gateState: number;
}

export const GameStatus = {
  Ready: 0,
  Running: 1,
  Over: 2,
} as const;
export type GameStatusValue = (typeof GameStatus)[keyof typeof GameStatus];

export type GamePhase = 'ready' | 'running' | 'over';

/** Screen geometry derived from the window size. All values in pixels. */
export interface GameLayout {
  width: number;
  height: number;
  roadLeft: number;
  roadWidth: number;
  laneW: number;
  carW: number;
  carH: number;
  /** Top edge of the player's car. */
  playerY: number;
  /** How far behind the player the police car sits when the gap is full. */
  policeRange: number;
}

export interface HudState {
  distance: number;
  kmh: number;
  /** 0 = police far away, 1 = caught. */
  pressure: number;
  jumpReady: boolean;
  /** 0 = jump just used, 1 = ready. */
  jumpCharge: number;
  /** Chase level, rises every few hundred metres. */
  level: number;
  /** Hits the shield can still absorb. */
  shield: number;
  /** Remaining nitro fraction (0 = off). */
  nitro: number;
  brakeReady: boolean;
  /** Coins picked up this run. */
  coins: number;
  /** 0 clear, 1 rain, 2 snow. */
  weather: number;
}

export interface RunResult {
  /** Increases every run, so a result is only paid out once. */
  id: number;
  distance: number;
  maxKmh: number;
  newBest: boolean;
  coins: number;
  /** Number of "CZYSTA JAZDA" bonuses earned. */
  cleanStreaks: number;
}
