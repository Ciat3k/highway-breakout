export type ObstacleKind = 'cone' | 'barrier' | 'car' | 'oil' | 'works';

/** One reusable obstacle in the fixed-size pool simulated on the UI thread. */
export interface ObstacleSlot {
  kind: ObstacleKind;
  active: boolean;
  lane: number;
  /** Top edge in screen pixels. */
  y: number;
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
}

export interface RunResult {
  distance: number;
  maxKmh: number;
  newBest: boolean;
}
