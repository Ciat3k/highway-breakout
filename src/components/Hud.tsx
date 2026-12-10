import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { BASE_SPEED, MAX_SPEED, PX_PER_METER } from '../game/constants';
import { useStore, type Store } from '../game/store';
import type { HudState } from '../game/types';

const WEATHER_CHIP = [null, { label: 'DESZCZ', color: '#7dd3fc' }, { label: 'ŚNIEG', color: '#e0f2fe' }] as const;

const MIN_KMH = (BASE_SPEED / PX_PER_METER) * 3.6;
const MAX_KMH = (MAX_SPEED / PX_PER_METER) * 3.6;
const HEAT_SEGMENTS = 6;

function Ring({
  size,
  stroke,
  progress,
  color,
  track = 'rgba(148,163,184,0.25)',
  sweep = 1,
}: {
  size: number;
  stroke: number;
  progress: number;
  color: string;
  track?: string;
  /** Fraction of the full circle the gauge covers (0.75 = speedometer style). */
  sweep?: number;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const arc = c * sweep;
  const p = Math.max(0, Math.min(1, progress));
  // Rotate so a partial gauge opens at the bottom.
  const rotation = 90 + (1 - sweep) * 180;
  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: `${rotation}deg` }] }}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={track}
        strokeWidth={stroke}
        fill="none"
        strokeDasharray={`${arc} ${c}`}
        strokeLinecap="round"
      />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        fill="none"
        strokeDasharray={`${Math.max(0.01, arc * p)} ${c}`}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function Chip({
  label,
  color,
  dim = false,
  fill,
}: {
  label: string;
  color: string;
  dim?: boolean;
  /** Optional 0..1 bar under the label (cooldown or remaining time). */
  fill?: number;
}) {
  return (
    <View style={[styles.chip, { borderColor: dim ? 'rgba(100,116,139,0.5)' : color }]}>
      <Text style={[styles.chipText, { color: dim ? '#64748b' : color }]}>{label}</Text>
      {fill !== undefined && (
        <View style={styles.chipTrack}>
          <View
            style={[
              styles.chipFill,
              { width: `${Math.round(Math.max(0, Math.min(1, fill)) * 100)}%`, backgroundColor: dim ? '#475569' : color },
            ]}
          />
        </View>
      )}
    </View>
  );
}

/** Distance, speedometer, chase heat, level and active power-ups. */
/** Subscribes to the HUD store itself: the 10 Hz updates re-render only the HUD. */
export const Hud = memo(function Hud({ store }: { store: Store<HudState> }) {
  const hud = useStore(store);
  const weatherChip = WEATHER_CHIP[hud.weather] ?? null;
  const speedFrac = (hud.kmh - MIN_KMH) / (MAX_KMH - MIN_KMH);
  const heat = Math.min(1, Math.max(0, hud.pressure));
  const litSegments = Math.ceil(heat * HEAT_SEGMENTS - 0.05);
  const gaugeColor = speedFrac > 0.75 ? '#f43f5e' : speedFrac > 0.4 ? '#f59e0b' : '#22d3ee';

  return (
    <>
      <View style={styles.top} pointerEvents="none">
        <View style={styles.left}>
          <Text style={styles.label}>DYSTANS</Text>
          <View style={styles.distanceRow}>
            <Text style={styles.distance}>{hud.distance.toLocaleString('pl-PL')}</Text>
            <Text style={styles.unit}>m</Text>
          </View>
          <View style={styles.heatRow}>
            <View style={[styles.sirenDot, { backgroundColor: '#ff1f3d' }]} />
            <View style={[styles.sirenDot, { backgroundColor: '#2f6bff' }]} />
            <Text style={[styles.label, styles.heatLabel]}>POŚCIG</Text>
            <View style={styles.segments}>
              {Array.from({ length: HEAT_SEGMENTS }, (_, i) => {
                const lit = i < litSegments;
                const color = i >= 4 ? '#ef4444' : i >= 2 ? '#f59e0b' : '#22c55e';
                return (
                  <View
                    key={i}
                    style={[
                      styles.segment,
                      lit ? { backgroundColor: color, shadowColor: color } : styles.segmentOff,
                    ]}
                  />
                );
              })}
            </View>
          </View>
          <View style={styles.chips}>
            <View style={styles.coinChip}>
              <View style={styles.coinDot} />
              <Text style={styles.coinText}>{hud.coins}</Text>
            </View>
            <Chip label={`POZIOM ${hud.level}`} color="#f8fafc" />
            <Chip label="SKOK" color="#22d3ee" dim={!hud.jumpReady} fill={hud.jumpCharge} />
            {hud.shield > 0 && <Chip label={hud.shield > 1 ? 'TARCZA ×2' : 'TARCZA'} color="#38bdf8" />}
            {hud.nitro > 0 && <Chip label="NITRO" color="#fb923c" fill={hud.nitro} />}
            {weatherChip && <Chip label={weatherChip.label} color={weatherChip.color} />}
          </View>
        </View>

        <View style={styles.gauge}>
          <Ring size={84} stroke={7} progress={speedFrac} color={gaugeColor} sweep={0.75} />
          <View style={styles.gaugeCenter}>
            <Text style={styles.kmh}>{hud.kmh}</Text>
            <Text style={styles.kmhUnit}>KM/H</Text>
          </View>
        </View>
      </View>

    </>
  );
});

const styles = StyleSheet.create({
  top: {
    position: 'absolute',
    top: 34,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  left: { flex: 1, paddingRight: 12 },
  label: { color: '#94a3b8', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  distanceRow: { flexDirection: 'row', alignItems: 'baseline' },
  distance: {
    color: '#f8fafc',
    fontSize: 40,
    fontWeight: '900',
    fontStyle: 'italic',
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 2 },
  },
  unit: { color: '#cbd5e1', fontSize: 18, fontWeight: '800', fontStyle: 'italic', marginLeft: 4 },
  heatRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  sirenDot: { width: 7, height: 7, borderRadius: 4, marginRight: 3 },
  heatLabel: { marginLeft: 4, marginRight: 8 },
  segments: { flexDirection: 'row', gap: 3 },
  segment: { width: 14, height: 8, borderRadius: 2, shadowOpacity: 0.9, shadowRadius: 4 },
  segmentOff: { backgroundColor: 'rgba(148,163,184,0.25)' },
  gauge: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  gaugeCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  kmh: { color: '#f8fafc', fontSize: 24, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  kmhUnit: { color: '#94a3b8', fontSize: 9, fontWeight: '800', letterSpacing: 1, marginTop: -2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 7 },
  chip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1,
    backgroundColor: 'rgba(2,6,23,0.6)',
  },
  coinChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.6)',
    backgroundColor: 'rgba(2,6,23,0.6)',
  },
  coinDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#facc15', borderWidth: 1.5, borderColor: '#a16207' },
  coinText: { color: '#fde047', fontSize: 11, fontWeight: '900', fontVariant: ['tabular-nums'] },
  chipText: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  chipTrack: { height: 2, marginTop: 2, borderRadius: 1, backgroundColor: 'rgba(100,116,139,0.35)' },
  chipFill: { height: 2, borderRadius: 1 },
});
