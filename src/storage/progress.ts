import {
  BOOSTER_IDS,
  MAX_UPGRADE_LEVEL,
  STOCK_UPGRADES,
  SKINS,
  UPGRADE_IDS,
  type BoosterId,
  type SkinId,
  type UpgradeLevels,
} from '../game/economy';

export type WeatherSetting = 'auto' | 'clear' | 'rain' | 'snow';
const WEATHER_SETTINGS: WeatherSetting[] = ['auto', 'clear', 'rain', 'snow'];

/** Everything saved between sessions. */
export interface Progress {
  cash: number;
  best: number;
  upgrades: UpgradeLevels;
  skins: SkinId[];
  skin: SkinId;
  /** Christmas event on/off (snow, winter road, event skin). */
  festive: boolean;
  /** Weather: auto changes every few hundred metres; the rest fix it (testing). */
  weather: WeatherSetting;
  /** Boosters bought for the next run (used up when it starts). */
  boosters: BoosterId[];
}

export const DEFAULT_PROGRESS: Progress = {
  cash: 0,
  best: 0,
  upgrades: { ...STOCK_UPGRADES },
  skins: ['classic'],
  skin: 'classic',
  festive: false,
  weather: 'auto',
  boosters: [],
};

const KEY = 'highway-breakout/progress/v1';

interface KeyValueStore {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

/** Used when the native storage module is missing, so the game still runs (without saving). */
const memory = new Map<string, string>();
const memoryStore: KeyValueStore = {
  getItem: async (key) => memory.get(key) ?? null,
  setItem: async (key, value) => {
    memory.set(key, value);
  },
};

let store: KeyValueStore | null = null;

function getStore(): KeyValueStore {
  if (store) return store;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-async-storage/async-storage');
    const candidate: KeyValueStore | undefined = mod?.default ?? mod;
    store = candidate && typeof candidate.getItem === 'function' ? candidate : memoryStore;
  } catch {
    store = memoryStore;
  }
  return store;
}

const SKIN_IDS = new Set<string>(SKINS.map((s) => s.id));

function clampLevel(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(v))) : 0;
}

/** Accepts anything parsed from storage and returns a valid Progress. */
function sanitize(raw: unknown): Progress {
  if (!raw || typeof raw !== 'object') return DEFAULT_PROGRESS;
  const r = raw as Record<string, unknown>;
  const up = (r.upgrades ?? {}) as Record<string, unknown>;
  const skins = Array.isArray(r.skins)
    ? (r.skins.filter((s): s is SkinId => typeof s === 'string' && SKIN_IDS.has(s)) as SkinId[])
    : [];
  if (!skins.includes('classic')) skins.unshift('classic');
  const skin = typeof r.skin === 'string' && skins.includes(r.skin as SkinId) ? (r.skin as SkinId) : 'classic';
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  return {
    cash: num(r.cash),
    best: num(r.best),
    // Unknown or missing upgrades (older saves) start at 0.
    upgrades: UPGRADE_IDS.reduce(
      (acc, id) => ({ ...acc, [id]: clampLevel(up[id]) }),
      { ...STOCK_UPGRADES },
    ),
    skins,
    skin,
    festive: r.festive === true,
    boosters: Array.isArray(r.boosters)
      ? BOOSTER_IDS.filter((id) => (r.boosters as unknown[]).includes(id))
      : [],
    weather: WEATHER_SETTINGS.includes(r.weather as WeatherSetting) ? (r.weather as WeatherSetting) : 'auto',
  };
}

export async function loadProgress(): Promise<Progress> {
  try {
    const text = await getStore().getItem(KEY);
    return text ? sanitize(JSON.parse(text)) : DEFAULT_PROGRESS;
  } catch {
    // Native module missing or corrupt data: fall back to memory for this session.
    store = memoryStore;
    return DEFAULT_PROGRESS;
  }
}

export async function saveProgress(progress: Progress): Promise<void> {
  try {
    await getStore().setItem(KEY, JSON.stringify(progress));
  } catch {
    store = memoryStore;
    await memoryStore.setItem(KEY, JSON.stringify(progress));
  }
}
