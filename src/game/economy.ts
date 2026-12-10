/**
 * Economy: coins, run rewards, car upgrades and skins.
 * Pure data and functions, shared by the engine, the garage and the save file.
 */

// ---------------------------------------------------------------------------
// Upgrades

export type UpgradeId = 'engine' | 'grip' | 'nitro';
export type UpgradeLevels = Record<UpgradeId, number>;

/** Every upgrade has levels 0..MAX_UPGRADE_LEVEL (0 = stock). */
export const MAX_UPGRADE_LEVEL = 3;

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  /** Short description of what one level does. */
  perk: string;
  color: string;
  /** Price of level 1, 2, 3. */
  costs: [number, number, number];
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'engine',
    name: 'SILNIK',
    perk: 'Wyższa prędkość bazowa i szybszy powrót do tempa po kraksie i poślizgu',
    color: '#f43f5e',
    costs: [60, 160, 340],
  },
  {
    id: 'grip',
    name: 'PRZYCZEPNOŚĆ',
    perk: 'Mniejszy poślizg w deszczu i na śniegu, krótszy poślizg na oleju, szybsza zmiana pasa',
    color: '#22d3ee',
    costs: [50, 140, 300],
  },
  {
    id: 'nitro',
    name: 'NITRO',
    perk: 'Dłuższe nitro i mocniejsze odpychanie radiowozu',
    color: '#fb923c',
    costs: [70, 180, 380],
  },
];

export const STOCK_UPGRADES: UpgradeLevels = { engine: 0, grip: 0, nitro: 0 };

export function upgradeCost(id: UpgradeId, level: number): number | null {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def || level >= MAX_UPGRADE_LEVEL) return null;
  return def.costs[level];
}

/** Car handling numbers the engine reads every frame (kept in a shared value). */
export interface CarStats {
  /** Multiplier on the speed curve. */
  speedMul: number;
  /** How fast the car regains speed after a slowdown (per second). */
  recoverRate: number;
  /** Seconds of slowdown after a crash. */
  hitSlowSec: number;
  /** Seconds of the oil spin. */
  skidSec: number;
  /** Chase penalty for an oil slick. */
  oilPenalty: number;
  /** Lane change animation, ms. */
  laneChangeMs: number;
  /** Seconds between brakes. */
  brakeCooldown: number;
  /** Seconds of nitro. */
  nitroSec: number;
  /** Przyczepność level 0..3: cancels part of the rain/snow slip. */
  grip: number;
  /** How far one nitro pushes the police back (fraction of the POŚCIG bar). */
  nitroGapBonus: number;
}

export function computeStats(levels: UpgradeLevels): CarStats {
  const e = levels.engine;
  const g = levels.grip;
  const n = levels.nitro;
  return {
    speedMul: 1 + e * 0.05,
    recoverRate: 2.5 * (1 + e * 0.35),
    hitSlowSec: 0.6 * (1 - e * 0.15),
    skidSec: 0.75 * (1 - g * 0.17),
    oilPenalty: 0.09 * (1 - g * 0.2),
    laneChangeMs: Math.round(140 * (1 - g * 0.12)),
    brakeCooldown: 2 - g * 0.35,
    nitroSec: 3 + n * 0.8,
    nitroGapBonus: 0.22 + n * 0.06,
    grip: g,
  };
}

// ---------------------------------------------------------------------------
// Skins

export type SkinId = 'classic' | 'drift' | 'neon' | 'interceptor' | 'gold' | 'ciast3k' | 'xmas';

export type StripeStyle = 'twin' | 'single' | 'side' | 'none';

/** Everything the player car art needs to repaint itself. */
export interface SkinStyle {
  body: string;
  stripe: string;
  stripeStyle: StripeStyle;
  /** Hood scoop, wing and mirror accents. */
  accent: string;
  /** Headlight LED colour. */
  led: string;
  /** Tail light bar colour. */
  tail: string;
  /** Neon light under the car, or null. */
  underglow: string | null;
  /** Small red/blue strobes in the grille (interceptor). */
  strobes: boolean;
  /** Special livery drawn on top of the paint. */
  pattern?: 'cookie' | 'xmas';
}

export type SkinUnlock =
  | { kind: 'free' }
  | { kind: 'cash'; price: number }
  | { kind: 'record'; meters: number }
  /** Hidden until found in a run. */
  | { kind: 'secret'; hint: string }
  /** Event skin: can be bought only while the festive mode is on. */
  | { kind: 'event'; price: number };

export interface SkinDef {
  id: SkinId;
  name: string;
  unlock: SkinUnlock;
  style: SkinStyle;
}

export const SKINS: SkinDef[] = [
  {
    id: 'classic',
    name: 'Klasyk',
    unlock: { kind: 'free' },
    style: {
      body: '#e11d48',
      stripe: '#f8fafc',
      stripeStyle: 'twin',
      accent: '#14161c',
      led: '#ffffff',
      tail: '#ff1f1f',
      underglow: null,
      strobes: false,
    },
  },
  {
    id: 'drift',
    name: 'Nocny drift',
    unlock: { kind: 'cash', price: 250 },
    style: {
      body: '#1e1b2e',
      stripe: '#a855f7',
      stripeStyle: 'side',
      accent: '#7c3aed',
      led: '#ddd6fe',
      tail: '#d946ef',
      underglow: '#a855f7',
      strobes: false,
    },
  },
  {
    id: 'neon',
    name: 'Sportowy neon',
    unlock: { kind: 'cash', price: 500 },
    style: {
      body: '#06b6d4',
      stripe: '#f0abfc',
      stripeStyle: 'twin',
      accent: '#0f172a',
      led: '#a5f3fc',
      tail: '#f472b6',
      underglow: '#22d3ee',
      strobes: false,
    },
  },
  {
    id: 'interceptor',
    name: 'Interceptor',
    unlock: { kind: 'cash', price: 900 },
    style: {
      body: '#111827',
      stripe: '#e5e7eb',
      stripeStyle: 'single',
      accent: '#1d4ed8',
      led: '#bfdbfe',
      tail: '#ef4444',
      underglow: '#2563eb',
      strobes: true,
    },
  },
  {
    id: 'gold',
    name: 'Złota legenda',
    unlock: { kind: 'record', meters: 2500 },
    style: {
      body: '#ca8a04',
      stripe: '#111827',
      stripeStyle: 'twin',
      accent: '#111827',
      led: '#fef3c7',
      tail: '#f97316',
      underglow: '#facc15',
      strobes: false,
    },
  },
  {
    id: 'ciast3k',
    name: 'CIAST3K',
    unlock: { kind: 'secret', hint: 'Po 700 m na trasie czasem leży złote ciastko…' },
    style: {
      body: '#c98a42',
      stripe: '#fff4e0',
      stripeStyle: 'none',
      accent: '#3a1c0c',
      led: '#ffe8b0',
      tail: '#ff8a1f',
      underglow: '#f59e0b',
      strobes: false,
      pattern: 'cookie',
    },
  },
  {
    id: 'xmas',
    name: 'Świąteczny drift',
    unlock: { kind: 'event', price: 300 },
    style: {
      body: '#b91c1c',
      stripe: '#f8fafc',
      stripeStyle: 'none',
      accent: '#14532d',
      led: '#fef9c3',
      tail: '#ef4444',
      underglow: '#22c55e',
      strobes: false,
      pattern: 'xmas',
    },
  },
];

/** Skins that only work with the festive mode on; with it off the car falls back to the classic one. */
export function isEventSkin(id: SkinId): boolean {
  return getSkin(id).unlock.kind === 'event';
}

export function getSkin(id: SkinId): SkinDef {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

// ---------------------------------------------------------------------------
// Rewards

/** Coins on the road are worth this much each. */
export const COIN_VALUE = 1;

export interface RunReward {
  coins: number;
  distanceBonus: number;
  cleanBonus: number;
  recordBonus: number;
  total: number;
}

/** Cash for a finished run: coins picked up, distance, clean driving and a new record. */
export function computeReward(distance: number, coins: number, cleanStreaks: number, newBest: boolean): RunReward {
  const coinCash = coins * COIN_VALUE;
  const distanceBonus = Math.floor(distance / 25);
  const cleanBonus = cleanStreaks * 5;
  const recordBonus = newBest && distance >= 200 ? 25 : 0;
  return {
    coins: coinCash,
    distanceBonus,
    cleanBonus,
    recordBonus,
    total: coinCash + distanceBonus + cleanBonus + recordBonus,
  };
}
