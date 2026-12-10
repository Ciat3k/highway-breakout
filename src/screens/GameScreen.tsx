import { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { CrashSparks, SirenWash, SpeedLines, TopShade } from '../components/Effects';
import { Hud } from '../components/Hud';
import { Obstacle } from '../components/Obstacle';
import { GameOverOverlay, ReadyOverlay } from '../components/Overlays';
import { PlayerCar } from '../components/PlayerCar';
import { PoliceCar } from '../components/PoliceCar';
import { Road } from '../components/Road';
import { OBSTACLE_POOL_KINDS, SWIPE_THRESHOLD, computeLayout } from '../game/constants';
import { useGameEngine } from '../game/useGameEngine';

export function GameScreen() {
  const { width, height } = useWindowDimensions();
  const layout = useMemo(() => computeLayout(width, height), [width, height]);
  const { shared, controls, hud, phase, result, best } = useGameEngine(layout);
  const { moveLane, jump, start } = controls;

  // One action per swipe: steer as soon as the finger passes the threshold.
  const swipeHandled = useSharedValue(false);

  const pan = usePanGesture({
    minDistance: 8,
    onBegin: () => {
      'worklet';
      swipeHandled.value = false;
    },
    onUpdate: (e) => {
      'worklet';
      if (swipeHandled.value) return;
      const dx = e.translationX;
      const dy = e.translationY;
      if (Math.abs(dx) >= SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        swipeHandled.value = true;
        start();
        moveLane(dx > 0 ? 1 : -1);
      } else if (dy <= -SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        swipeHandled.value = true;
        start();
        jump();
      }
    },
  });

  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      start();
      jump();
    },
  });

  const gesture = useCompetingGestures(pan, tap);

  // Camera shake after a crash.
  const { shakeT, elapsed } = shared;
  const shakeStyle = useAnimatedStyle(() => {
    const k = shakeT.value;
    return {
      transform: [
        { translateX: Math.sin(elapsed.value * 90) * k * 24 },
        { translateY: Math.cos(elapsed.value * 70) * k * 14 },
      ],
    };
  });

  return (
    <View style={styles.root}>
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill}>
          <Animated.View style={[styles.world, shakeStyle]}>
            <Road layout={layout} roadOffset={shared.roadOffset} />
            {OBSTACLE_POOL_KINDS.map((kind, i) => (
              <Obstacle
                key={i}
                index={i}
                kind={kind}
                layout={layout}
                obstacles={shared.obstacles}
                elapsed={shared.elapsed}
              />
            ))}
            <PoliceCar game={shared} layout={layout} />
            <PlayerCar game={shared} layout={layout} />
            <SpeedLines game={shared} layout={layout} />
            <CrashSparks game={shared} />
          </Animated.View>
          <SirenWash game={shared} layout={layout} />
          <TopShade width={layout.width} />
          {phase === 'running' && <Hud hud={hud} bottomInset={0} />}
        </View>
      </GestureDetector>
      {phase === 'ready' && <ReadyOverlay best={best} />}
      {phase === 'over' && (
        <GameOverOverlay result={result} best={best} onRestart={controls.restart} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0c1a12' },
  // Root background matches the grass, so camera shake never shows a seam.
  world: { ...StyleSheet.absoluteFill },
});
