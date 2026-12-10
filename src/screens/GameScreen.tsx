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
import { Garage } from '../components/Garage';
import { MuteButton } from '../components/MuteButton';
import { CrashSparks, SirenWash, SpeedLines, TopShade } from '../components/Effects';
import { Hud } from '../components/Hud';
import { GateOverhead, Obstacle } from '../components/Obstacle';
import { GameOverOverlay, ReadyOverlay } from '../components/Overlays';
import { PlayerCar } from '../components/PlayerCar';
import { PoliceCar } from '../components/PoliceCar';
import { Road } from '../components/Road';
import { OBSTACLE_POOL_KINDS, SWIPE_THRESHOLD, computeLayout } from '../game/constants';
import { computeReward, computeStats, getSkin } from '../game/economy';
import { useProgress } from '../game/useProgress';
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
  coin: { sound: 'coin' },
  gateAhead: {
    haptic: light,
    callout: () => ({ text: 'BRAMKA!', sub: 'celuj w zielony pas', color: '#4ade80' }),
  },
  gate: {
    sound: 'shield',
    haptic: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    callout: (c) => ({ text: 'BRAMKA ZALICZONA!', sub: `-POŚCIG · +${c} monet`, color: '#4ade80', big: true }),
  },
  gateHit: {
    sound: 'crash',
    haptic: heavy,
    callout: (kmh) => ({ text: 'BRAMKA ZAHACZONA!', sub: `-${kmh} km/h · POŚCIG rośnie!`, color: '#f43f5e', big: true }),
  },
  cookie: {
    sound: 'levelup',
    haptic: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    callout: () => ({ text: 'CIASTKO!', sub: 'sekretny skin CIAST3K odblokowany', color: '#fbbf24', big: true }),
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

const GATE_SLOT = OBSTACLE_POOL_KINDS.indexOf('gate');

export function GameScreen() {
  const { width, height } = useWindowDimensions();
  const layout = useMemo(() => computeLayout(width, height), [width, height]);
  // The engine needs an event callback before the audio hook exists, so forward through a ref.
  const playRef = useRef<(sound: SoundEffect) => void>(() => {});
  const [callout, setCallout] = useState<CalloutData | null>(null);
  const calloutId = useRef(0);
  const cookieRef = useRef<() => void>(() => {});
  const onEvent = useCallback((type: GameEventType, value: number) => {
    const fb = FEEDBACK[type];
    if (type === 'cookie') cookieRef.current();
    if (fb.sound) playRef.current(fb.sound);
    // Vibration is best effort: some devices and the web have none.
    fb.haptic?.().catch(() => {});
    if (fb.callout) {
      calloutId.current += 1;
      setCallout({ id: calloutId.current, ...fb.callout(value) });
    }
    if (type === 'start' || type === 'gameover') setCallout(null);
  }, []);
  const { progress, addRun, buyUpgrade, buySkin, selectSkin, unlockSecret } = useProgress();
  const secretAvailable = !progress.skins.includes('ciast3k');
  useEffect(() => {
    cookieRef.current = () => unlockSecret('ciast3k');
  }, [unlockSecret]);
  const stats = useMemo(() => computeStats(progress.upgrades), [progress.upgrades]);
  const skin = getSkin(progress.skin).style;
  const { shared, controls, hud, phase, result } = useGameEngine(layout, {
    stats,
    best: progress.best,
    secretAvailable,
    onEvent,
  });

  // Pay out each finished run exactly once.
  const reward = useMemo(
    () => computeReward(result.distance, result.coins, result.cleanStreaks, result.newBest),
    [result],
  );
  const paidRun = useRef(0);
  useEffect(() => {
    if (result.id === 0 || paidRun.current === result.id) return;
    paidRun.current = result.id;
    addRun(reward.total, result.distance);
  }, [result, reward, addRun]);

  const [garageOpen, setGarageOpen] = useState(false);

  const [muted, setMuted] = useState(false);
  const play = useGameAudio({ phase, hud, muted });
  useEffect(() => {
    playRef.current = play;
  }, [play]);

  const restart = useCallback(() => {
    play('click');
    controls.restart();
  }, [play, controls]);
  const goHome = useCallback(() => {
    play('click');
    setGarageOpen(false);
    controls.toMenu();
  }, [play, controls]);
  const openGarage = useCallback(() => {
    play('click');
    setGarageOpen(true);
  }, [play]);
  const closeGarage = useCallback(() => {
    play('click');
    setGarageOpen(false);
  }, [play]);
  const onBuyUpgrade = useCallback(
    (id: Parameters<typeof buyUpgrade>[0]) => {
      if (buyUpgrade(id)) play('levelup');
    },
    [buyUpgrade, play],
  );
  const onBuySkin = useCallback(
    (id: Parameters<typeof buySkin>[0]) => {
      if (buySkin(id)) play('pickup');
    },
    [buySkin, play],
  );
  const onSelectSkin = useCallback(
    (id: Parameters<typeof selectSkin>[0]) => {
      if (selectSkin(id)) play('click');
    },
    [selectSkin, play],
  );
  // The ready and game-over screens use buttons; gestures only drive the car during a run.
  const { moveLane, jump, brake } = controls;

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
        moveLane(dx > 0 ? 1 : -1);
      } else if (dy <= -SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        swipeHandled.value = true;
        jump();
      } else if (dy >= SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        swipeHandled.value = true;
        brake();
      }
    },
  });

  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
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
            <PlayerCar game={shared} layout={layout} skin={skin} />
            <GateOverhead
              index={GATE_SLOT}
              layout={layout}
              obstacles={shared.obstacles}
              elapsed={shared.elapsed}
            />
            <SpeedLines game={shared} layout={layout} />
            <CrashSparks game={shared} />
          </Animated.View>
          <SirenWash game={shared} layout={layout} />
          <TopShade width={layout.width} />
          {phase === 'running' && <Hud hud={hud} />}
          {phase === 'running' && <Callout data={callout} top={layout.height * 0.3} />}
        </View>
      </GestureDetector>
      {phase === 'ready' && (
        <ReadyOverlay best={progress.best} cash={progress.cash} onStart={restart} onGarage={openGarage} />
      )}
      {phase === 'over' && (
        <GameOverOverlay
          result={result}
          reward={reward}
          best={progress.best}
          cash={progress.cash}
          onRestart={restart}
          onGarage={openGarage}
          onHome={goHome}
        />
      )}
      {garageOpen && phase !== 'running' && (
        <Garage
          progress={progress}
          onBuyUpgrade={onBuyUpgrade}
          onBuySkin={onBuySkin}
          onSelectSkin={onSelectSkin}
          onClose={closeGarage}
        />
      )}
      {!garageOpen && (
        <MuteButton muted={muted} onToggle={() => setMuted((m) => !m)} top={phase === 'running' ? 128 : 40} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0c1a12' },
  // Root background matches the grass, so camera shake never shows a seam.
  world: { ...StyleSheet.absoluteFill },
});
