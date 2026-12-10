import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { GameSharedState } from '../game/useGameEngine';

/** Red pulsing frame that grows as the police closes in. */
export function DangerVignette({ game }: { game: GameSharedState }) {
  const { policeGap, elapsed } = game;
  const style = useAnimatedStyle(() => {
    const danger = 1 - policeGap.value;
    const pulse = 0.75 + 0.25 * Math.sin(elapsed.value * 10);
    return { opacity: danger * danger * 0.9 * pulse };
  });
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.frame, style]} />;
}

const styles = StyleSheet.create({
  frame: { borderWidth: 14, borderColor: 'rgba(220,38,38,0.8)' },
});
