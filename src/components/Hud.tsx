import { StyleSheet, Text, View } from 'react-native';

import type { HudState } from '../game/types';

/** Distance, speed and chase meter across the top of the screen. */
export function Hud({ hud }: { hud: HudState }) {
  const pressurePct = Math.round(Math.min(1, Math.max(0, hud.pressure)) * 100);
  const barColor = hud.pressure > 0.66 ? '#ef4444' : hud.pressure > 0.33 ? '#f59e0b' : '#22c55e';

  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.row}>
        <Stat label="DYSTANS" value={`${hud.distance} m`} />
        <Stat label="PRĘDKOŚĆ" value={`${hud.kmh} km/h`} />
        <Stat label="SKOK" value={hud.jumpReady ? 'GOTOWY' : '...'} />
      </View>
      <View style={styles.chase}>
        <Text style={styles.label}>POŚCIG</Text>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: `${pressurePct}%`, backgroundColor: barColor }]} />
        </View>
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 36,
    left: 12,
    right: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(15,23,42,0.72)',
  },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { flex: 1, alignItems: 'center' },
  label: { color: '#94a3b8', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  value: { color: '#f8fafc', fontSize: 18, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
  chase: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: 'rgba(148,163,184,0.3)', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
});
