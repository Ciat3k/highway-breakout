import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Glow } from '../art/Glow';
import { SportsCarArt } from '../art/Vehicles';
import {
  BOOSTERS,
  MAX_UPGRADE_LEVEL,
  STOCK_UPGRADES,
  SKINS,
  UPGRADES,
  computeStats,
  upgradeCost,
  type BoosterDef,
  type BoosterId,
  type SkinDef,
  type SkinId,
  type SkinStyle,
  type UpgradeDef,
  type UpgradeId,
  type UpgradeLevels,
} from '../game/economy';
import type { Progress } from '../storage/progress';

interface GarageProps {
  progress: Progress;
  onBuyUpgrade: (id: UpgradeId) => void;
  onBuySkin: (id: SkinId) => void;
  onBuyBooster: (id: BoosterId) => void;
  onSelectSkin: (id: SkinId) => void;
  onClose: () => void;
}

/** Locked secret skins only show a dark outline. */
const SILHOUETTE: SkinStyle = {
  body: '#0b0b10',
  stripe: '#16161d',
  stripeStyle: 'none',
  accent: '#0b0b10',
  led: '#1f1f28',
  tail: '#1f1f28',
  underglow: null,
  strobes: false,
};

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** What the upgrade does at a given level, in numbers. */
function effectLine(id: UpgradeId, levels: UpgradeLevels): string {
  const s = computeStats(levels);
  const base = computeStats(STOCK_UPGRADES);
  switch (id) {
    case 'engine':
      return `Prędkość +${pct(s.speedMul - 1)} · powrót do tempa +${pct(s.recoverRate / base.recoverRate - 1)}`;
    case 'grip':
      return `Śliskość deszcz/śnieg −${pct(s.weatherRelief)} · poślizg −${pct(1 - s.skidSec / base.skidSec)} · pas −${pct(1 - s.laneChangeMs / base.laneChangeMs)}`;
    case 'nitro':
      return `Nitro ${s.nitroSec.toFixed(1).replace('.', ',')} s · odpychanie +${pct(s.nitroGapBonus / base.nitroGapBonus - 1)}`;
    case 'magnet':
      return `Zasięg ${s.magnetRange.toFixed(1).replace('.', ',')} długości auta · sąsiednie pasy`;
    case 'armor':
      return `Kara za kraksę −${pct(1 - s.hitPenaltyMul)}`;
    case 'jammer':
      return `Radiowóz wolniejszy o ${pct(1 - s.creepMul)} · czysta jazda +${pct(s.cleanMul - 1)}`;
    case 'springs':
      return `Odnowienie skoku ${s.jumpCooldown.toFixed(2).replace('.', ',')} s · lot +${pct(s.jumpSec / base.jumpSec - 1)}`;
    case 'shieldplus':
      return `Start z tarczą ${pct(s.startShieldChance)}${s.shieldHits > 1 ? ' · tarcza na 2 uderzenia' : ''}`;
    case 'business':
      return `Monety za dystans, czystą jazdę i bramki +${pct(s.rewardMul - 1)}`;
  }
}

export function CashPill({ cash, large = false }: { cash: number; large?: boolean }) {
  return (
    <View style={[styles.cash, large && styles.cashLarge]}>
      <View style={[styles.coin, large && styles.coinLarge]} />
      <Text style={[styles.cashText, large && styles.cashTextLarge]}>{cash.toLocaleString('pl-PL')}</Text>
    </View>
  );
}

function UpgradeCard({
  def,
  progress,
  onBuy,
}: {
  def: UpgradeDef;
  progress: Progress;
  onBuy: () => void;
}) {
  const level = progress.upgrades[def.id];
  const cost = upgradeCost(def.id, level);
  const affordable = cost !== null && progress.cash >= cost;
  const next = cost !== null ? { ...progress.upgrades, [def.id]: level + 1 } : null;
  return (
    <View style={[styles.card, { borderColor: `${def.color}55` }]}>
      <View style={styles.cardHead}>
        <Text style={[styles.cardTitle, { color: def.color }]}>{def.name}</Text>
        <View style={styles.pips}>
          {Array.from({ length: MAX_UPGRADE_LEVEL }, (_, i) => (
            <View key={i} style={[styles.pip, i < level && { backgroundColor: def.color, borderColor: def.color }]} />
          ))}
        </View>
      </View>
      <Text style={styles.perk}>{def.perk}</Text>
      <Text style={styles.effect}>Teraz: {level === 0 ? 'seryjne' : effectLine(def.id, progress.upgrades)}</Text>
      {next && <Text style={styles.effectNext}>Poziom {level + 1}: {effectLine(def.id, next)}</Text>}
      <Pressable
        disabled={!affordable}
        onPress={onBuy}
        style={({ pressed }) => [
          styles.buy,
          { backgroundColor: affordable ? def.color : 'rgba(71,85,105,0.5)' },
          pressed && styles.pressed,
        ]}
      >
        {cost === null ? (
          <Text style={styles.buyText}>MAKSYMALNY POZIOM</Text>
        ) : (
          <View style={styles.buyRow}>
            <Text style={[styles.buyText, !affordable && styles.buyTextOff]}>ULEPSZ ·</Text>
            <View style={styles.coinSmall} />
            <Text style={[styles.buyText, !affordable && styles.buyTextOff]}>{cost}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

function SkinCard({
  def,
  progress,
  onBuy,
  onSelect,
}: {
  def: SkinDef;
  progress: Progress;
  onBuy: () => void;
  onSelect: () => void;
}) {
  const owned = progress.skins.includes(def.id);
  const selected = progress.skin === def.id;
  const u = def.unlock;
  const event = u.kind === 'event';
  // Event skins can be bought and driven only while the festive mode is on.
  const eventOff = event && !progress.festive;
  const affordable = (u.kind === 'cash' || (event && !eventOff)) && progress.cash >= u.price;
  const accent = def.style.underglow ?? def.style.body;
  const secret = u.kind === 'secret';
  const hidden = secret && !owned;

  let label: string;
  let action: (() => void) | undefined;
  if (eventOff) label = 'TYLKO W ŚWIĘTA';
  else if (selected) label = 'WYBRANY';
  else if (owned) {
    label = 'WYBIERZ';
    action = onSelect;
  } else if (u.kind === 'cash' || u.kind === 'event') {
    label = `KUP · ${u.price}`;
    action = affordable ? onBuy : undefined;
  } else if (u.kind === 'record') {
    label = `REKORD ${u.meters.toLocaleString('pl-PL')} m`;
  } else if (secret) label = 'SEKRET';
  else label = 'WYBIERZ';

  return (
    <Pressable
      onPress={action}
      disabled={!action}
      style={({ pressed }) => [
        styles.skin,
        secret && owned && styles.secretCard,
        event && styles.eventCard,
        selected && { borderColor: accent, backgroundColor: secret ? '#2a1608' : 'rgba(30,41,59,0.95)' },
        pressed && styles.pressed,
      ]}
    >
      {secret && owned && (
        <View style={styles.secretBadge}>
          <Text style={styles.secretBadgeText}>SEKRET</Text>
        </View>
      )}
      {event && (
        <View style={[styles.secretBadge, styles.eventBadge]}>
          <Text style={[styles.secretBadgeText, styles.eventBadgeText]}>EVENT</Text>
        </View>
      )}
      <View style={styles.skinPreview}>
        {def.style.underglow && !hidden && (
          <View style={styles.skinGlow}>
            <Glow width={90} height={120} color={def.style.underglow} intensity={0.6} />
          </View>
        )}
        <View style={((!owned && !hidden) || eventOff) && styles.lockedArt}>
          <SportsCarArt width={52} height={91} skin={hidden ? SILHOUETTE : def.style} />
        </View>
        {hidden && <Text style={styles.secretMark}>?</Text>}
      </View>
      <Text style={[styles.skinName, secret && owned && styles.secretName]} numberOfLines={1}>
        {hidden ? '???' : def.name}
      </Text>
      {hidden && u.kind === 'secret' && (
        <Text style={styles.secretHint} numberOfLines={2}>
          {u.hint}
        </Text>
      )}
      <View
        style={[
          styles.skinTag,
          selected && !eventOff && { backgroundColor: accent },
          ((!owned && !affordable) || eventOff) && styles.skinTagLocked,
        ]}
      >
        <Text style={[styles.skinTagText, selected && styles.skinTagTextSel]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

/** One-run booster: bought now, used up at the start of the next run. */
function BoosterCard({ def, progress, onBuy }: { def: BoosterDef; progress: Progress; onBuy: () => void }) {
  const armed = progress.boosters.includes(def.id);
  const affordable = !armed && progress.cash >= def.price;
  return (
    <View style={[styles.card, { borderColor: armed ? def.color : `${def.color}55` }]}>
      <View style={styles.cardHead}>
        <Text style={[styles.cardTitle, { color: def.color }]}>{def.name}</Text>
        {armed && <Text style={[styles.armed, { color: def.color }]}>✓ NA START</Text>}
      </View>
      <Text style={styles.perk}>{def.perk}</Text>
      <Pressable
        disabled={!affordable}
        onPress={onBuy}
        style={({ pressed }) => [
          styles.buy,
          { backgroundColor: affordable ? def.color : 'rgba(71,85,105,0.5)' },
          pressed && styles.pressed,
        ]}
      >
        {armed ? (
          <Text style={[styles.buyText, styles.buyTextOff]}>GOTOWE NA NASTĘPNĄ RUNDĘ</Text>
        ) : (
          <View style={styles.buyRow}>
            <Text style={[styles.buyText, !affordable && styles.buyTextOff]}>KUP NA RUNDĘ ·</Text>
            <View style={styles.coinSmall} />
            <Text style={[styles.buyText, !affordable && styles.buyTextOff]}>{def.price}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

type Tab = 'upgrades' | 'boosters' | 'skins';
const TABS: [Tab, string][] = [
  ['upgrades', 'ULEPSZENIA'],
  ['boosters', 'NA RUNDĘ'],
  ['skins', 'SKINY'],
];

/** Garage: buy upgrades and boosters with cash and pick a paint job. */
export function Garage({ progress, onBuyUpgrade, onBuySkin, onBuyBooster, onSelectSkin, onClose }: GarageProps) {
  const [tab, setTab] = useState<Tab>('upgrades');
  return (
    <Animated.View entering={FadeIn.duration(200)} style={[StyleSheet.absoluteFill, styles.root]}>
      <View style={styles.header}>
        <Text style={styles.title}>GARAŻ</Text>
        <CashPill cash={progress.cash} large />
      </View>

      <View style={styles.tabs}>
        {TABS.map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setTab(key)}
            style={[styles.tab, tab === key && styles.tabActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
          >
            <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {tab === 'upgrades' ? (
          <Animated.View key="u" entering={FadeInDown.duration(220)} style={styles.list}>
            {UPGRADES.map((def) => (
              <UpgradeCard key={def.id} def={def} progress={progress} onBuy={() => onBuyUpgrade(def.id)} />
            ))}
            <Text style={styles.footnote}>
              Monety zbierasz na pasach. Po każdej rundzie dostajesz premię za dystans, czystą jazdę i nowy rekord.
            </Text>
          </Animated.View>
        ) : tab === 'boosters' ? (
          <Animated.View key="b" entering={FadeInDown.duration(220)} style={styles.list}>
            {BOOSTERS.map((def) => (
              <BoosterCard key={def.id} def={def} progress={progress} onBuy={() => onBuyBooster(def.id)} />
            ))}
            <Text style={styles.footnote}>
              Wzmocnienia działają tylko w jednej, następnej rundzie. Każde możesz mieć raz na rundę.
            </Text>
          </Animated.View>
        ) : (
          <Animated.View key="s" entering={FadeInDown.duration(220)} style={styles.grid}>
            {SKINS.map((def) => (
              <SkinCard
                key={def.id}
                def={def}
                progress={progress}
                onBuy={() => onBuySkin(def.id)}
                onSelect={() => onSelectSkin(def.id)}
              />
            ))}
          </Animated.View>
        )}
      </ScrollView>

      <Pressable onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
        <Text style={styles.closeText}>GOTOWE</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#020617', paddingTop: 44, paddingHorizontal: 16, paddingBottom: 22 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: {
    color: '#f8fafc',
    fontSize: 34,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 3,
    textShadowColor: 'rgba(47,107,255,0.9)',
    textShadowRadius: 14,
    paddingRight: 6,
  },
  cash: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(250,204,21,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.45)',
  },
  cashLarge: { paddingHorizontal: 12, paddingVertical: 6 },
  coin: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#facc15', borderWidth: 1.5, borderColor: '#a16207' },
  coinLarge: { width: 16, height: 16, borderRadius: 8 },
  coinSmall: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#facc15', borderWidth: 1.5, borderColor: '#713f12' },
  cashText: { color: '#fde047', fontSize: 13, fontWeight: '900', fontVariant: ['tabular-nums'] },
  cashTextLarge: { fontSize: 18 },
  tabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    backgroundColor: 'rgba(15,23,42,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.2)',
  },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  tabActive: { backgroundColor: '#1e293b' },
  tabText: { color: '#64748b', fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
  tabTextActive: { color: '#f8fafc' },
  scroll: { flex: 1, marginTop: 12 },
  content: { paddingBottom: 12 },
  list: { gap: 12 },
  card: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: 'rgba(15,23,42,0.92)',
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 17, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1.5 },
  pips: { flexDirection: 'row', gap: 5 },
  armed: { fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  pip: { width: 14, height: 7, borderRadius: 3, borderWidth: 1, borderColor: 'rgba(148,163,184,0.45)' },
  perk: { color: '#cbd5e1', fontSize: 13, lineHeight: 18, marginTop: 6 },
  effect: { color: '#94a3b8', fontSize: 12, marginTop: 8 },
  effectNext: { color: '#e2e8f0', fontSize: 12, marginTop: 2, fontWeight: '700' },
  buy: { marginTop: 12, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  buyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  buyText: { color: '#0b1120', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  buyTextOff: { color: '#94a3b8' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  skin: {
    width: '48%',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'rgba(148,163,184,0.18)',
    backgroundColor: 'rgba(15,23,42,0.92)',
  },
  skinPreview: { width: 90, height: 104, alignItems: 'center', justifyContent: 'center' },
  skinGlow: { position: 'absolute', left: 0, top: -8 },
  lockedArt: { opacity: 0.4 },
  secretCard: { borderColor: '#d97706', backgroundColor: '#1c1007' },
  eventCard: { borderColor: 'rgba(34,197,94,0.55)', backgroundColor: '#0a1a10' },
  eventBadge: { backgroundColor: '#dc2626' },
  eventBadgeText: { color: '#f8fafc' },
  secretBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#fbbf24',
  },
  secretBadgeText: { color: '#3a1c0c', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  secretMark: {
    position: 'absolute',
    color: '#fbbf24',
    fontSize: 34,
    fontWeight: '900',
    textShadowColor: 'rgba(251,191,36,0.8)',
    textShadowRadius: 12,
  },
  secretName: { color: '#fbbf24', letterSpacing: 2, fontStyle: 'italic', fontWeight: '900' },
  secretHint: { color: '#94a3b8', fontSize: 10, lineHeight: 13, textAlign: 'center', marginTop: 4 },
  skinName: { color: '#f8fafc', fontSize: 14, fontWeight: '800', marginTop: 6 },
  skinTag: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(250,204,21,0.9)',
  },
  skinTagLocked: { backgroundColor: 'rgba(71,85,105,0.6)' },
  skinTagText: { color: '#0b1120', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  skinTagTextSel: { color: '#0b1120' },
  footnote: { color: '#64748b', fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 4 },
  close: {
    marginTop: 10,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: '#22c55e',
  },
  closeText: { color: '#052e16', fontSize: 18, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1.5 },
});
