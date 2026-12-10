import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';

import { BASE_SPEED, MAX_SPEED, PX_PER_METER } from '../game/constants';
import type { Store } from '../game/store';
import type { GamePhase, HudState } from '../game/types';

/** One-shot effects the game can trigger. */
export type SoundEffect =
  | 'crash'
  | 'skid'
  | 'jump'
  | 'swish'
  | 'start'
  | 'gameover'
  | 'click'
  | 'pickup'
  | 'nitro'
  | 'shield'
  | 'shieldbreak'
  | 'levelup'
  | 'brake'
  | 'coin';

const EFFECTS: Record<SoundEffect, { source: number; volume: number; voices: number }> = {
  crash: { source: require('../../assets/sounds/crash.wav'), volume: 1, voices: 2 },
  skid: { source: require('../../assets/sounds/skid.wav'), volume: 0.8, voices: 1 },
  jump: { source: require('../../assets/sounds/jump.wav'), volume: 0.7, voices: 1 },
  swish: { source: require('../../assets/sounds/swish.wav'), volume: 0.45, voices: 3 },
  start: { source: require('../../assets/sounds/start.wav'), volume: 0.8, voices: 1 },
  gameover: { source: require('../../assets/sounds/gameover.wav'), volume: 0.85, voices: 1 },
  click: { source: require('../../assets/sounds/click.wav'), volume: 0.6, voices: 1 },
  pickup: { source: require('../../assets/sounds/pickup.wav'), volume: 0.7, voices: 2 },
  nitro: { source: require('../../assets/sounds/nitro.wav'), volume: 0.9, voices: 1 },
  shield: { source: require('../../assets/sounds/shield.wav'), volume: 0.7, voices: 1 },
  shieldbreak: { source: require('../../assets/sounds/shieldbreak.wav'), volume: 0.9, voices: 1 },
  levelup: { source: require('../../assets/sounds/levelup.wav'), volume: 0.75, voices: 1 },
  brake: { source: require('../../assets/sounds/brake.wav'), volume: 0.7, voices: 1 },
  coin: { source: require('../../assets/sounds/coin.wav'), volume: 0.45, voices: 3 },
};

const ENGINE_SOURCE = require('../../assets/sounds/engine.wav');
const SIREN_SOURCE = require('../../assets/sounds/siren.wav');
const MUSIC_SOURCE = require('../../assets/sounds/music.wav');

/** Music sits under the effects: a little louder while driving than in the menu. */
const MUSIC_VOLUME = { ready: 0.28, running: 0.34 } as const;

const MIN_KMH = (BASE_SPEED / PX_PER_METER) * 3.6;
const MAX_KMH = (MAX_SPEED / PX_PER_METER) * 3.6;
const ENGINE_VOLUME = 0.32;

interface Players {
  effects: Record<SoundEffect, { voices: AudioPlayer[]; next: number }>;
  engine: AudioPlayer;
  siren: AudioPlayer;
  music: AudioPlayer;
}

function createPlayers(): Players {
  const effects = {} as Players['effects'];
  (Object.keys(EFFECTS) as SoundEffect[]).forEach((name) => {
    const cfg = EFFECTS[name];
    effects[name] = {
      voices: Array.from({ length: cfg.voices }, () => createAudioPlayer(cfg.source)),
      next: 0,
    };
  });

  const engine = createAudioPlayer(ENGINE_SOURCE);
  engine.loop = true;
  engine.volume = ENGINE_VOLUME;
  // Let playbackRate change the pitch, so the engine revs up with speed.
  engine.shouldCorrectPitch = false;

  const siren = createAudioPlayer(SIREN_SOURCE);
  siren.loop = true;
  siren.volume = 0;

  const music = createAudioPlayer(MUSIC_SOURCE);
  music.loop = true;
  music.volume = MUSIC_VOLUME.ready;

  return { effects, engine, siren, music };
}

interface GameAudioOptions {
  phase: GamePhase;
  hud: Store<HudState>;
  muted: boolean;
}

/**
 * Owns every sound in the game: background music, looping engine and siren that follow the HUD
 * (speed and chase heat), plus a small voice pool per one-shot effect.
 */
export function useGameAudio({ phase, hud, muted }: GameAudioOptions) {
  const players = useRef<Players | null>(null);
  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => {});
    const p = createPlayers();
    players.current = p;
    return () => {
      Object.values(p.effects).forEach((e) => e.voices.forEach((v) => v.remove()));
      p.engine.remove();
      p.siren.remove();
      p.music.remove();
      players.current = null;
    };
  }, []);

  const play = useCallback((name: SoundEffect) => {
    const p = players.current;
    if (!p || mutedRef.current) return;
    const slot = p.effects[name];
    const voice = slot.voices[slot.next];
    slot.next = (slot.next + 1) % slot.voices.length;
    voice.volume = EFFECTS[name].volume;
    voice.seekTo(0).catch(() => {});
    voice.play();
  }, []);

  // Loops run only while driving and not muted.
  const loopsOn = phase === 'running' && !muted;
  useEffect(() => {
    const p = players.current;
    if (!p) return;
    if (loopsOn) {
      p.engine.play();
      p.siren.play();
    } else {
      p.engine.pause();
      p.siren.pause();
    }
  }, [loopsOn]);

  // Background music: plays in the menu and while driving, stops on game over.
  useEffect(() => {
    const p = players.current;
    if (!p) return;
    if (muted || phase === 'over') {
      p.music.pause();
      if (phase === 'over') p.music.seekTo(0).catch(() => {});
      return;
    }
    p.music.volume = MUSIC_VOLUME[phase];
    p.music.play();
  }, [phase, muted]);

  // Engine pitch follows speed, siren volume follows how close the police is. Subscribed to the
  // HUD store directly (no re-render), and the native players are only touched on a real change.
  useEffect(() => {
    if (!loopsOn) return;
    let lastKmh = -100;
    let lastPressure = -1;
    const apply = () => {
      const p = players.current;
      if (!p) return;
      const { kmh, pressure } = hud.get();
      if (Math.abs(kmh - lastKmh) >= 4) {
        lastKmh = kmh;
        const speedFrac = Math.max(0, Math.min(1, (kmh - MIN_KMH) / (MAX_KMH - MIN_KMH)));
        p.engine.setPlaybackRate(0.85 + speedFrac * 1.0);
        p.engine.volume = ENGINE_VOLUME + speedFrac * 0.15;
      }
      if (Math.abs(pressure - lastPressure) >= 0.03) {
        lastPressure = pressure;
        p.siren.volume = 0.1 + Math.max(0, Math.min(1, pressure)) * 0.55;
      }
    };
    apply();
    return hud.subscribe(apply);
  }, [hud, loopsOn]);

  return play;
}
