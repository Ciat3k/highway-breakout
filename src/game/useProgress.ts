import { useCallback, useEffect, useRef, useState } from 'react';

import { DEFAULT_PROGRESS, loadProgress, saveProgress, type Progress, type WeatherSetting } from '../storage/progress';
import { BOOSTERS, SKINS, upgradeCost, getSkin, type BoosterId, type SkinId, type UpgradeId } from './economy';

/** Grants every skin whose record milestone is reached. */
function withRecordSkins(p: Progress): Progress {
  const extra = SKINS.filter(
    (s) => s.unlock.kind === 'record' && p.best >= s.unlock.meters && !p.skins.includes(s.id),
  ).map((s) => s.id);
  return extra.length ? { ...p, skins: [...p.skins, ...extra] } : p;
}

/** Saved progress (cash, record, upgrades, skins) plus the actions that change it. */
export function useProgress() {
  const [progress, setProgress] = useState<Progress>(DEFAULT_PROGRESS);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(progress);

  useEffect(() => {
    let alive = true;
    loadProgress().then((saved) => {
      if (!alive) return;
      const p = withRecordSkins(saved);
      latest.current = p;
      setProgress(p);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Every change is written through; nothing is saved before the first load finishes.
  const update = useCallback((fn: (p: Progress) => Progress | null) => {
    const next = fn(latest.current);
    if (!next) return false;
    latest.current = next;
    setProgress(next);
    saveProgress(next);
    return true;
  }, []);

  /** Adds the run's cash and keeps the record; record-unlocked skins are granted here. */
  const addRun = useCallback(
    (cash: number, distance: number) =>
      update((p) => {
        return withRecordSkins({ ...p, cash: p.cash + cash, best: Math.max(p.best, distance) });
      }),
    [update],
  );

  const buyUpgrade = useCallback(
    (id: UpgradeId) =>
      update((p) => {
        const cost = upgradeCost(id, p.upgrades[id]);
        if (cost === null || p.cash < cost) return null;
        return { ...p, cash: p.cash - cost, upgrades: { ...p.upgrades, [id]: p.upgrades[id] + 1 } };
      }),
    [update],
  );

  const buySkin = useCallback(
    (id: SkinId) =>
      update((p) => {
        const unlock = getSkin(id).unlock;
        const buyable = unlock.kind === 'cash' || (unlock.kind === 'event' && p.festive);
        if (p.skins.includes(id) || !buyable || p.cash < unlock.price) return null;
        return { ...p, cash: p.cash - unlock.price, skins: [...p.skins, id], skin: id };
      }),
    [update],
  );

  /** Unlocks (and equips) a secret skin found during a run. */
  const unlockSecret = useCallback(
    (id: SkinId) =>
      update((p) => (p.skins.includes(id) ? null : { ...p, skins: [...p.skins, id], skin: id })),
    [update],
  );

  const selectSkin = useCallback(
    (id: SkinId) => update((p) => (p.skins.includes(id) ? { ...p, skin: id } : null)),
    [update],
  );

  const setFestive = useCallback((on: boolean) => update((p) => (p.festive === on ? null : { ...p, festive: on })), [update]);

  const setWeather = useCallback(
    (weather: WeatherSetting) => update((p) => (p.weather === weather ? null : { ...p, weather })),
    [update],
  );

  /** Buys a booster for the next run (one of each at a time). */
  const buyBooster = useCallback(
    (id: BoosterId) =>
      update((p) => {
        const def = BOOSTERS.find((b) => b.id === id);
        if (!def || p.boosters.includes(id) || p.cash < def.price) return null;
        return { ...p, cash: p.cash - def.price, boosters: [...p.boosters, id] };
      }),
    [update],
  );

  /** Called as a run starts: returns the bought boosters and uses them up. */
  const takeBoosters = useCallback((): BoosterId[] => {
    const armed = latest.current.boosters;
    if (armed.length) update((p) => ({ ...p, boosters: [] }));
    return armed;
  }, [update]);

  return {
    progress,
    loaded,
    addRun,
    buyUpgrade,
    buySkin,
    selectSkin,
    unlockSecret,
    setFestive,
    setWeather,
    buyBooster,
    takeBoosters,
  };
}
