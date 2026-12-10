import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { GameLayout } from '../game/types';
import type { GameSharedState } from '../game/useGameEngine';
import { Car } from './Car';

interface PoliceCarProps {
  game: GameSharedState;
  layout: GameLayout;
}

/** Police cruiser behind the player; the smaller the gap, the closer it rides. */
export function PoliceCar({ game, layout: L }: PoliceCarProps) {
  const { policeX, policeGap, elapsed } = game;

  const carStyle = useAnimatedStyle(() => {
    const l = L;
    const x = l.roadLeft + (policeX.value + 0.5) * l.laneW - l.carW / 2;
    const y = l.playerY + l.carH + 14 + policeGap.value * l.policeRange;
    // Slight shake when it is right on the player's bumper.
    const shake = (1 - policeGap.value) * Math.sin(elapsed.value * 40) * 1.5;
    return { transform: [{ translateX: x + shake }, { translateY: y }] };
  });

  const redStyle = useAnimatedStyle(() => ({
    opacity: Math.sin(elapsed.value * 18) > 0 ? 1 : 0.2,
  }));
  const blueStyle = useAnimatedStyle(() => ({
    opacity: Math.sin(elapsed.value * 18) > 0 ? 0.2 : 1,
  }));

  const glow = L.carW * 1.3;

  return (
    <Animated.View pointerEvents="none" style={[styles.abs, { width: L.carW, height: L.carH }, carStyle]}>
      {/* Siren glow */}
      <Animated.View
        style={[styles.glow, { width: glow, height: glow, borderRadius: glow / 2, left: -glow * 0.6, top: L.carH * 0.45 - glow / 2, backgroundColor: 'rgba(239,68,68,0.35)' }, redStyle]}
      />
      <Animated.View
        style={[styles.glow, { width: glow, height: glow, borderRadius: glow / 2, right: -glow * 0.6, top: L.carH * 0.45 - glow / 2, backgroundColor: 'rgba(59,130,246,0.35)' }, blueStyle]}
      />
      <Car width={L.carW} height={L.carH} color="#f8fafc" roofColor="#e2e8f0" />
      {/* Black hood and trunk */}
      <View style={[styles.panel, { top: L.carH * 0.07, height: L.carH * 0.12, left: L.carW * 0.08, right: L.carW * 0.08 }]} />
      <View style={[styles.panel, { bottom: L.carH * 0.07, height: L.carH * 0.1, left: L.carW * 0.08, right: L.carW * 0.08 }]} />
      {/* Light bar */}
      <View style={[styles.lightBar, { top: L.carH * 0.46, left: L.carW * 0.12, right: L.carW * 0.12, height: L.carH * 0.07 }]}>
        <Animated.View style={[styles.light, { backgroundColor: '#ef4444' }, redStyle]} />
        <Animated.View style={[styles.light, { backgroundColor: '#3b82f6' }, blueStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  glow: { position: 'absolute' },
  panel: { position: 'absolute', backgroundColor: '#111827', borderRadius: 4 },
  lightBar: { position: 'absolute', flexDirection: 'row', borderRadius: 3, overflow: 'hidden' },
  light: { flex: 1 },
});
