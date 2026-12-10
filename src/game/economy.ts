/**
 * Economy: coins, run rewards, car upgrades and skins.
 * Pure data and functions, shared by the engine, the garage and the save file.
 */

// ---------------------------------------------------------------------------
// Upgrades

export type UpgradeId =
  | 'engine'
  | 'grip'
  | 'nitro'
  | 'magnet'
  | 'armor'
  | 'jammer'
  | 'springs'
  | 'shieldplus'
  | 'business';
export type UpgradeLevels = Record<UpgradeId, number>;

/** Every upgrade has levels 0..MAX_UPGRADE_LEVEL (0 = stock). */
export const MAX_UPGRADE_LEVEL = 6;

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  /** Short description of what the upgrade does. */
  perk: string;
  color: string;
  /** Price of level 1..6. */
  costs: number[];
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'engine',
    name: 'SILNIK',
    perk: 'Wyższa prędkość bazowa i szybszy powrót do tempa po kraksie i poślizgu',
    color: '#f43f5e',
    costs: [60, 160, 340, 650, 1100, 1800],
  },
  {
    id: 'grip',
    name: 'PRZYCZEPNOŚĆ',
    perk: 'Mniejszy poślizg w deszczu i na śniegu, krótszy poślizg na oleju, szybsza zmiana pasa',
    color: '#22d3ee',
    costs: [50, 140, 300, 600, 1000, 1650],
  },
  {
    id: 'nitro',
    name: 'NITRO',
    perk: 'Dłuższe nitro i mocniejsze odpychanie radiowozu',
    color: '#fb923c',
    costs: [70, 180, 380, 700, 1150, 1900],
  },
  {
    id: 'magnet',
    name: 'MAGNES',
    perk: 'Monety z sąsiednich pasów same lecą do auta; wyższe poziomy łapią je z większej odległości',
    color: '#facc15',
    costs: [80, 200, 420, 750, 1200, 1900],
  },
  {
    id: 'armor',
    name: 'PANCERZ',
    perk: 'Kraksy, roboty drogowe i zahaczone bramki mniej przybliżają radiowóz',
    color: '#94a3b8',
    costs: [90, 220, 450, 800, 1300, 2100],
  },
  {
    id: 'jammer',
    name: 'ZAGŁUSZACZ RADIA',
    perk: 'Radiowóz wolniej się zbliża, a czysta jazda szybciej go odpycha',
    color: '#a78bfa',
    costs: [100, 250, 500, 900, 1400, 2200],
  },
  {
    id: 'springs',
    name: 'SPRĘŻYNY',
    perk: 'Skok szybciej się odnawia i trwa dłużej',
    color: '#34d399',
    costs: [60, 150, 320, 600, 1000, 1600],
  },
  {
    id: 'shieldplus',
    name: 'TARCZA+',
    perk: 'Szansa na start z tarczą; na maksymalnym poziomie tarcza wytrzymuje 2 uderzenia',
    color: '#38bdf8',
    costs: [80, 200, 420, 780, 1250, 2000],
  },
  {
    id: 'business',
    name: 'BIZNESMEN',
    perk: 'Więcej monet za dystans, czystą jazdę i bramki',
    color: '#fde047',
    costs: [120, 300, 600, 1000, 1600, 2500],
  },
];

export const UPGRADE_IDS = UPGRADES.map((u) => u.id);

export const STOCK_UPGRADES: UpgradeLevels = {
  engine: 0,
  grip: 0,
  nitro: 0,
  magnet: 0,
  armor: 0,
  jammer: 0,
  springs: 0,
  shieldplus: 0,
  business: 0,
};

export function upgradeCost(id: UpgradeId, level: number): number | null {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def || level >= MAX_UPGRADE_LEVEL) return null;
  return def.costs[level];
}

/**
 * Effective strength of an upgrade level: levels 1-3 count fully (as before),
 * levels 4-6 add less and less (0.75, 0.6, 0.5), so the top end does not break the game.
 */
const STEP = [1, 1, 1, 0.75, 0.6, 0.5];
export function upgradePower(level: number): number {
  let sum = 0;
  for (let i = 0; i < Math.min(level, STEP.length); i++) sum += STEP[i];
  return sum;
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
  /** How far one nitro pushes the police back (fraction of the POŚCIG bar). */
  nitroGapBonus: number;
  /** Share of the rain/snow slip removed by Przyczepność (0..0.9). */
  weatherRelief: number;
  /** Magnet reach in car lengths ahead of the car (0 = no magnet). */
  magnetRange: number;
  /** Multiplier on crash, road works and gate penalties. */
  hitPenaltyMul: number;
  /** Multiplier on how fast the police creeps closer. */
  creepMul: number;
  /** Multiplier on the clean-driving push-back. */
  cleanMul: number;
  /** Seconds between jumps. */
  jumpCooldown: number;
  /** Seconds in the air. */
  jumpSec: number;
  /** Chance to start a run with a shield. */
  startShieldChance: number;
  /** Hits one shield absorbs. */
  shieldHits: number;
  /** Multiplier on distance, clean and gate rewards. */
  rewardMul: number;
}

export function computeStats(levels: UpgradeLevels): CarStats {
  const e = upgradePower(levels.engine);
  const g = upgradePower(levels.grip);
  const n = upgradePower(levels.nitro);
  const m = upgradePower(levels.magnet);
  const a = upgradePower(levels.armor);
  const j = upgradePower(levels.jammer);
  const sp = upgradePower(levels.springs);
  const sh = upgradePower(levels.shieldplus);
  const b = upgradePower(levels.business);
  return {
    speedMul: 1 + e * 0.05,
    recoverRate: 2.5 * (1 + e * 0.35),
    hitSlowSec: 0.6 * Math.max(0.35, 1 - e * 0.15),
    skidSec: 0.75 * Math.max(0.3, 1 - g * 0.17),
    oilPenalty: 0.09 * Math.max(0.3, 1 - g * 0.2),
    laneChangeMs: Math.round(140 * Math.max(0.5, 1 - g * 0.12)),
    brakeCooldown: Math.max(0.7, 2 - g * 0.35),
    nitroSec: 3 + n * 0.8,
    nitroGapBonus: 0.22 + n * 0.06,
    weatherRelief: Math.min(0.9, g * 0.25),
    magnetRange: m > 0 ? 1.2 + m * 0.7 : 0,
    hitPenaltyMul: 1 - a * 0.08,
    creepMul: 1 - j * 0.07,
    cleanMul: 1 + j * 0.08,
    jumpCooldown: 1.4 * (1 - sp * 0.08),
    jumpSec: 0.65 * (1 + sp * 0.05),
    startShieldChance: Math.min(0.6, sh * 0.12),
    shieldHits: levels.shieldplus >= MAX_UPGRADE_LEVEL ? 2 : 1,
    rewardMul: 1 + b * 0.1,
  };
}

// ---------------------------------------------------------------------------
// Boosters: bought in the garage, used up at the start of the next run.

export type BoosterId = 'nitroStart' | 'shieldStart' | 'doubleCoins';

export interface BoosterDef {
  id: BoosterId;
  name: string;
  perk: string;
  color: string;
  price: number;
}

export const BOOSTERS: BoosterDef[] = [
  { id: 'nitroStart', name: 'START Z NITRO', perk: 'Pierwsze ~300 m na nitro, radiowóz zostaje w tyle', color: '#fb923c', price: 40 },
  { id: 'shieldStart', name: 'TARCZA NA START', perk: 'Zaczynasz z tarczą, która pochłania uderzenie', color: '#38bdf8', price: 30 },
  { id: 'doubleCoins', name: 'PODWÓJNE MONETY', perk: 'Każda moneta z trasy i z bramek liczy się podwójnie', color: '#facc15', price: 60 },
];

export const BOOSTER_IDS = BOOSTERS.map((b) => b.id);

// ---------------------------------------------------------------------------
// Skins

export type SkinId =
  | 'classic'
  | 'drift'
  | 'neon'
  | 'interceptor'
  | 'galaxy'
  | 'chrome'
  | 'gold'
  | 'phantom'
  | 'inferno'
  | 'ciast3k'
  | 'xmas';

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
  pattern?: 'cookie' | 'xmas' | 'stars' | 'flames';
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
    id: 'galaxy',
    name: 'Galaktyka',
    unlock: { kind: 'cash', price: 1500 },
    style: {
      body: '#312e81',
      stripe: '#f0abfc',
      stripeStyle: 'none',
      accent: '#1e1b4b',
      led: '#e0e7ff',
      tail: '#c084fc',
      underglow: '#818cf8',
      strobes: false,
      pattern: 'stars',
    },
  },
  {
    id: 'chrome',
    name: 'Chrom',
    unlock: { kind: 'cash', price: 3000 },
    style: {
      body: '#cbd5e1',
      stripe: '#0f172a',
      stripeStyle: 'single',
      accent: '#334155',
      led: '#ffffff',
      tail: '#ef4444',
      underglow: '#e2e8f0',
      strobes: false,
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
    id: 'phantom',
    name: 'Fantom',
    unlock: { kind: 'record', meters: 5000 },
    style: {
      body: '#0a0a0a',
      stripe: '#22c55e',
      stripeStyle: 'side',
      accent: '#14532d',
      led: '#bbf7d0',
      tail: '#22c55e',
      underglow: '#16a34a',
      strobes: false,
    },
  },
  {
    id: 'inferno',
    name: 'Inferno',
    unlock: { kind: 'record', meters: 10000 },
    style: {
      body: '#1c0a05',
      stripe: '#f97316',
      stripeStyle: 'none',
      accent: '#7c2d12',
      led: '#fed7aa',
      tail: '#f97316',
      underglow: '#ea580c',
      strobes: false,
      pattern: 'flames',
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
export function computeReward(
  distance: number,
  coins: number,
  cleanStreaks: number,
  newBest: boolean,
  /** BIZNESMEN upgrade. */
  rewardMul = 1,
): RunReward {
  const coinCash = coins * COIN_VALUE;
  const distanceBonus = Math.floor((distance / 25) * rewardMul);
  const cleanBonus = Math.floor(cleanStreaks * 5 * rewardMul);
  const recordBonus = newBest && distance >= 200 ? 25 : 0;
  return {
    coins: coinCash,
    distanceBonus,
    cleanBonus,
    recordBonus,
    total: coinCash + distanceBonus + cleanBonus + recordBonus,
  };
}
