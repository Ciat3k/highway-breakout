import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useGameAudio, type SoundEffect } from '../audio/useGameAudio';
import { Callout, type CalloutData } from '../components/Callout';
import { MuteButton } from '../components/MuteButton';
import { CrashSparks, SirenWash, SpeedLines, TopShade } from '../components/Effects';
import { Hud } from '../components/Hud';
import { Obstacle } from '../components/Obstacle';
import { GameOverOverlay, ReadyOverlay } from '../components/Overlays';
import { PlayerCar } from '../components/PlayerCar';
import { PoliceCar } from '../components/PoliceCar';
import { Road } from '../components/Road';
import { OBSTACLE_POOL_KINDS, SWIPE_THRESHOLD, computeLayout } from '../game/constants';
import { GameStatus } from '../game/types';
import { useGameEngine, type GameEventType } from '../game/useGameEngine';

type Feedback = {
  sound?: SoundEffect;
  haptic?: () => Promise<void>;
  callout?: (value: number) => Omit<CalloutData, 'id'>;
};

const heavy = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
const light = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
const medium = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

/** How each engine event is felt: sound, vibration and an on-screen message. */
const FEEDBACK: Record<GameEventType, Feedback> = {
  start: { sound: 'start' },
  swish: { sound: 'swish' },
  jump: { sound: 'jump', haptic: light },
  brake: { sound: 'brake', haptic: light },
  crash: {
    sound: 'crash',
    haptic: heavy,
    callout: (kmh) => ({ text: 'KRAKSA!', sub: `-${kmh} km/h · radiowóz bliżej`, color: '#f43f5e' }),
  },
  works: {
    sound: 'crash',
    haptic: heavy,
    callout: (kmh) => ({ text: 'ROBOTY DROGOWE!', sub: `-${kmh} km/h · radiowóz bliżej`, color: '#f59e0b' }),
  },
  skid: {
    sound: 'skid',
    haptic: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
    callout: () => ({ text: 'POŚLIZG!', sub: 'olej na jezdni', color: '#fde047' }),
  },
  shieldBreak: {
    sound: 'shieldbreak',
    haptic: medium,
    callout: () => ({ text: 'TARCZA PĘKŁA', sub: 'uderzenie pochłonięte', color: '#38bdf8' }),
  },
  smash: { sound: 'crash', haptic: medium },
  nitro: {
    sound: 'nitro',
    haptic: medium,
    callout: () => ({ text: 'NITRO!', sub: 'radiowóz zostaje w tyle', color: '#fb923c' }),
  },
  shield: {
    sound: 'shield',
    haptic: light,
    callout: () => ({ text: 'TARCZA', sub: 'wytrzyma jedno uderzenie', color: '#38bdf8' }),
  },
  bonus: {
    sound: 'pickup',
    haptic: light,
    callout: (m) => ({ text: `+${m} m`, sub: 'bonus', color: '#facc15' }),
  },
  levelUp: {
    sound: 'levelup',
    haptic: medium,
    callout: (lvl) => ({ text: `POZIOM ${lvl}`, sub: 'pościg przyspiesza!', color: '#f8fafc', big: true }),
  },
  clean: {
    sound: 'pickup',
    callout: () => ({ text: 'CZYSTA JAZDA', sub: 'radiowóz odpada', color: '#4ade80' }),
  },
  danger: {
    haptic: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    callout: () => ({ text: 'NA OGONIE!', sub: 'unikaj kolejnych uderzeń', color: '#ff3b55', big: true }),
  },
  gameover: {
    sound: 'gameover',
    haptic: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  },
};

export function GameScreen() {
  const { width, height } = useWindowDimensions();
  const layout = useMemo(() => computeLayout(width, height), [width, height]);
  // The engine needs an event callback before the audio hook exists, so forward through a ref.
  const playRef = useRef<(sound: SoundEffect) => void>(() => {});
  const [callout, setCallout] = useState<CalloutData | null>(null);
  const calloutId = useRef(0);
  const onEvent = useCallback((type: GameEventType, value: number) => {
    const fb = FEEDBACK[type];
    if (fb.sound) playRef.current(fb.sound);
    // Vibration is best effort: some devices and the web have none.
    fb.haptic?.().catch(() => {});
    if (fb.callout) {
      calloutId.current += 1;
      setCallout({ id: calloutId.current, ...fb.callout(value) });
    }
    if (type === 'start' || type === 'gameover') setCallout(null);
  }, []);
  const { shared, controls, hud, phase, result, best } = useGameEngine(layout, onEvent);

  const [muted, setMuted] = useState(false);
  const play = useGameAudio({ phase, hud, muted });
  useEffect(() => {
    playRef.current = play;
  }, [play]);

  const restart = useCallback(() => {
    play('click');
    controls.restart();
  }, [play, controls]);
  const { moveLane, jump, brake, start } = controls;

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
      } else if (dy >= SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        swipeHandled.value = true;
        start();
        brake();
      }
    },
  });

  const { status } = shared;
  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      // The first tap only starts the run; later taps jump.
      if (status.value === GameStatus.Ready) {
        start();
        return;
      }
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
          {phase === 'running' && <Hud hud={hud} />}
          {phase === 'running' && <Callout data={callout} top={layout.height * 0.3} />}
        </View>
      </GestureDetector>
      {phase === 'ready' && <ReadyOverlay best={best} />}
      {phase === 'over' && (
        <GameOverOverlay result={result} best={best} onRestart={restart} />
      )}
      <MuteButton muted={muted} onToggle={() => setMuted((m) => !m)} top={phase === 'running' ? 128 : 40} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0c1a12' },
  // Root background matches the grass, so camera shake never shows a seam.
  world: { ...StyleSheet.absoluteFill },
});
