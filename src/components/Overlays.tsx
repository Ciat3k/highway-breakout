import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useSvgId } from '../art/svgId';
import { BOOSTERS, type BoosterId, type RunReward } from '../game/economy';
import type { RunResult } from '../game/types';
import type { WeatherSetting } from '../storage/progress';
import { CashPill } from './Garage';

function Backdrop() {
  const id = useSvgId('bd');
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#020617" stopOpacity={0.92} />
          <Stop offset="0.55" stopColor="#020617" stopOpacity={0.7} />
          <Stop offset="1" stopColor="#020617" stopOpacity={0.4} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Red/blue bar that flashes like a light bar. */
function SirenBar({ width }: { width: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false);
  }, [t]);
  const red = useAnimatedStyle(() => ({ opacity: t.value < 0.5 ? 1 : 0.15 }));
  const blue = useAnimatedStyle(() => ({ opacity: t.value < 0.5 ? 0.15 : 1 }));
  return (
    <View style={[styles.siren, { width }]}>
      <Animated.View style={[styles.sirenHalf, styles.sirenRed, red]} />
      <Animated.View style={[styles.sirenHalf, styles.sirenBlue, blue]} />
    </View>
  );
}

function Pulse({ children }: { children: ReactNode }) {
  const s = useSharedValue(1);
  useEffect(() => {
    s.value = withRepeat(
      withSequence(withTiming(1.07, { duration: 600 }), withTiming(1, { duration: 600 })),
      -1,
      false,
    );
  }, [s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: 0.65 + (s.value - 1) * 5 }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

function Hint({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.hint}>
      <View style={styles.hintIcon}>
        <Text style={styles.hintIconText}>{icon}</Text>
      </View>
      <Text style={styles.hintText}>{text}</Text>
    </View>
  );
}

/** House icon drawn with SVG, so it needs no icon font. */
function HomeIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M3 11.2 L12 3.5 L21 11.2"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d="M5.5 9.6 V19.5 A1 1 0 0 0 6.5 20.5 H10 V14.5 H14 V20.5 H17.5 A1 1 0 0 0 18.5 19.5 V9.6"
        stroke={color}
        strokeWidth={2.4}
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

function GarageButton({ cash, onPress }: { cash: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Garaż i ulepszenia"
      style={({ pressed }) => [styles.garageBtn, pressed && styles.garageBtnPressed]}
    >
      <Text style={styles.garageText}>GARAŻ</Text>
      <CashPill cash={cash} />
    </Pressable>
  );
}

const WEATHER_LABEL: Record<WeatherSetting, string> = {
  auto: 'AUTO',
  clear: 'POGODNIE',
  rain: 'DESZCZ',
  snow: 'ŚNIEG',
};
const WEATHER_ORDER: WeatherSetting[] = ['auto', 'clear', 'rain', 'snow'];

/** Festive on/off and the weather (auto, or fixed for testing). Saved with the progress. */
function SettingsRow({
  festive,
  weather,
  onFestive,
  onWeather,
}: {
  festive: boolean;
  weather: WeatherSetting;
  onFestive: (on: boolean) => void;
  onWeather: (w: WeatherSetting) => void;
}) {
  const nextWeather = WEATHER_ORDER[(WEATHER_ORDER.indexOf(weather) + 1) % WEATHER_ORDER.length];
  return (
    <View style={styles.settings}>
      <Pressable
        onPress={() => onFestive(!festive)}
        accessibilityRole="switch"
        accessibilityState={{ checked: festive }}
        accessibilityLabel="Tryb świąteczny"
        style={({ pressed }) => [styles.setting, festive && styles.settingFestive, pressed && styles.garageBtnPressed]}
      >
        <Text style={[styles.settingLabel, festive && styles.settingLabelFestive]}>ŚWIĘTA</Text>
        <Text style={[styles.settingValue, festive && styles.settingValueFestive]}>{festive ? 'WŁ' : 'WYŁ'}</Text>
      </Pressable>
      <Pressable
        onPress={() => onWeather(nextWeather)}
        accessibilityRole="button"
        accessibilityLabel={`Pogoda: ${WEATHER_LABEL[weather]}`}
        style={({ pressed }) => [styles.setting, pressed && styles.garageBtnPressed]}
      >
        <Text style={styles.settingLabel}>POGODA</Text>
        <Text style={styles.settingValue}>{WEATHER_LABEL[weather]}</Text>
      </Pressable>
    </View>
  );
}

interface ReadyProps {
  best: number;
  cash: number;
  festive: boolean;
  weather: WeatherSetting;
  boosters: BoosterId[];
  onStart: () => void;
  onGarage: () => void;
  onFestive: (on: boolean) => void;
  onWeather: (w: WeatherSetting) => void;
}

/** Start screen: tap anywhere to drive, or open the garage. */
export function ReadyOverlay({ best, cash, festive, weather, boosters, onStart, onGarage, onFestive, onWeather }: ReadyProps) {
  const top = useTitleSize(7, 56);
  const bottom = useTitleSize(8, 50);
  return (
    <Pressable style={[StyleSheet.absoluteFill, styles.center]} onPress={onStart} accessibilityLabel="Start">
      <Backdrop />
      <Animated.View entering={FadeIn.duration(500)} style={styles.logo}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.logoTop, { fontSize: top.fontSize, maxWidth: top.box }]}
        >
          HIGHWAY
        </Text>
        <SirenBar width={Math.min(220, top.box)} />
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.logoBottom, { fontSize: bottom.fontSize, maxWidth: bottom.box }]}
        >
          BREAKOUT
        </Text>
        <Text style={styles.tagline}>Uciekaj. Nie daj się złapać.</Text>
      </Animated.View>

      <View style={styles.hints} pointerEvents="none">
        <Hint icon="⇆" text="Przesuń w bok, aby zmienić pas" />
        <Hint icon="↕" text="W górę lub stuknij: skok · w dół: hamowanie" />
        <Hint icon="!" text="Uderzenia i olej przybliżają radiowóz, czysta jazda go oddala" />
        <Hint icon="●" text="Zbieraj monety i power-upy, ulepszaj auto w garażu" />
        <Hint icon="☂" text="Deszcz i śnieg są śliskie – pomaga ulepszenie Przyczepność" />
      </View>

      <Pulse>
        <Text style={styles.cta}>STUKNIJ, ABY UCIEC</Text>
      </Pulse>
      {best > 0 && <Text style={styles.bestSmall}>Rekord: {best.toLocaleString('pl-PL')} m</Text>}
      <GarageButton cash={cash} onPress={onGarage} />
      {boosters.length > 0 && (
        <Text style={styles.boosters} numberOfLines={1} adjustsFontSizeToFit>
          Na start: {BOOSTERS.filter((b) => boosters.includes(b.id)).map((b) => b.name).join(' · ')}
        </Text>
      )}
      <SettingsRow festive={festive} weather={weather} onFestive={onFestive} onWeather={onWeather} />
    </Pressable>
  );
}

/**
 * Big headline sized from the screen width so it never wraps on narrow phones;
 * adjustsFontSizeToFit shrinks it further if a font still renders wider.
 */
function useTitleSize(chars: number, max: number) {
  const { width } = useWindowDimensions();
  const box = Math.max(200, width - 56);
  // Heavy italic capitals are roughly 0.78em wide each, including letter spacing.
  return { box, fontSize: Math.min(max, Math.floor(box / (chars * 0.78))) };
}

function FlashingTitle({ text }: { text: string }) {
  const { box, fontSize } = useTitleSize(text.length, 58);
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.linear }), -1, false);
  }, [t]);
  const blue = useAnimatedStyle(() => ({ opacity: t.value < 0.5 ? 0 : 1 }));
  return (
    <View style={{ width: box }}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        style={[styles.caught, styles.caughtRed, { fontSize }]}
      >
        {text}
      </Text>
      <Animated.Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        style={[styles.caught, styles.caughtBlue, { fontSize }, StyleSheet.absoluteFill, blue]}
      >
        {text}
      </Animated.Text>
    </View>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statRow}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

interface GameOverProps {
  result: RunResult;
  reward: RunReward;
  best: number;
  cash: number;
  onRestart: () => void;
  onGarage: () => void;
  onHome: () => void;
}

export function GameOverOverlay({ result, reward, best, cash, onRestart, onGarage, onHome }: GameOverProps) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.center]}>
      <Backdrop />
      <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.center}>
        <FlashingTitle text="ZŁAPANY!" />
        <Text style={styles.subtitle}>Pościg zakończony</Text>
      </Animated.View>

      <Animated.View entering={FadeIn.delay(200).duration(400)} style={styles.card}>
        {result.newBest && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>NOWY REKORD!</Text>
          </View>
        )}
        <Text style={styles.bigScore}>
          {result.distance.toLocaleString('pl-PL')}
          <Text style={styles.bigUnit}> m</Text>
        </Text>
        <View style={styles.divider} />
        <StatRow label="Prędkość maks." value={`${result.maxKmh} km/h`} />
        <StatRow label="Rekord" value={`${best.toLocaleString('pl-PL')} m`} />
        <View style={styles.divider} />
        <StatRow label={`Monety (${result.coins})`} value={`+${reward.coins}`} />
        <StatRow label="Premia za dystans" value={`+${reward.distanceBonus}`} />
        {reward.cleanBonus > 0 && <StatRow label="Czysta jazda" value={`+${reward.cleanBonus}`} />}
        {reward.recordBonus > 0 && <StatRow label="Nowy rekord" value={`+${reward.recordBonus}`} />}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>ZAROBIONE</Text>
          <Text style={styles.totalValue}>+{reward.total}</Text>
        </View>
      </Animated.View>

      <Animated.View entering={FadeIn.delay(400).duration(400)} style={styles.center}>
        <View style={styles.actions}>
          <Pressable
            onPress={onHome}
            accessibilityRole="button"
            accessibilityLabel="Menu główne"
            hitSlop={8}
            style={({ pressed }) => [styles.homeBtn, pressed && styles.buttonPressed]}
          >
            <HomeIcon size={28} color="#e2e8f0" />
          </Pressable>
          <Pressable
            onPress={onRestart}
            style={({ pressed }) => [styles.button, styles.buttonInRow, pressed && styles.buttonPressed]}
          >
            <Text style={styles.buttonText}>JESZCZE RAZ</Text>
          </Pressable>
        </View>
        <GarageButton cash={cash} onPress={onGarage} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  logo: { alignItems: 'center' },
  logoTop: {
    color: '#f8fafc',
    fontSize: 56,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 3,
    textShadowColor: 'rgba(47,107,255,0.9)',
    textShadowRadius: 18,
  },
  logoBottom: {
    color: '#ff3b55',
    fontSize: 50,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 2,
    textShadowColor: 'rgba(255,31,61,0.9)',
    textShadowRadius: 18,
  },
  tagline: { color: '#cbd5e1', fontSize: 15, fontStyle: 'italic', marginTop: 10, letterSpacing: 0.5 },
  siren: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 6 },
  sirenHalf: { flex: 1 },
  sirenRed: { backgroundColor: '#ff1f3d' },
  sirenBlue: { backgroundColor: '#2f6bff' },
  hints: {
    marginTop: 24,
    marginBottom: 22,
    padding: 16,
    gap: 9,
    borderRadius: 18,
    backgroundColor: 'rgba(15,23,42,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.2)',
    alignSelf: 'stretch',
  },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hintIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(34,211,238,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(34,211,238,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintIconText: { color: '#67e8f9', fontSize: 17, fontWeight: '900' },
  hintText: { flex: 1, color: '#e2e8f0', fontSize: 14, lineHeight: 19 },
  cta: { color: '#f8fafc', fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: 2 },
  bestSmall: { color: '#94a3b8', fontSize: 13, marginTop: 14 },
  // Small side padding keeps the italic overhang of the last glyph from being clipped.
  caught: { fontWeight: '900', fontStyle: 'italic', letterSpacing: 2, textAlign: 'center', paddingHorizontal: 6 },
  caughtRed: { color: '#ff3b55', textShadowColor: 'rgba(255,31,61,0.9)', textShadowRadius: 20 },
  caughtBlue: { color: '#5b8cff', textShadowColor: 'rgba(47,107,255,0.9)', textShadowRadius: 20 },
  subtitle: { color: '#94a3b8', fontSize: 15, marginTop: 2, letterSpacing: 1 },
  card: {
    alignSelf: 'stretch',
    marginTop: 18,
    marginHorizontal: 12,
    paddingVertical: 20,
    paddingHorizontal: 22,
    borderRadius: 20,
    backgroundColor: 'rgba(15,23,42,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.22)',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: -13,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#facc15',
  },
  badgeText: { color: '#422006', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  bigScore: { color: '#f8fafc', fontSize: 44, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  bigUnit: { fontSize: 22, color: '#cbd5e1' },
  divider: { alignSelf: 'stretch', height: 1, backgroundColor: 'rgba(148,163,184,0.2)', marginVertical: 8 },
  statRow: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  statLabel: { color: '#94a3b8', fontSize: 14 },
  statValue: { color: '#f8fafc', fontSize: 14, fontWeight: '800' },
  button: {
    marginTop: 18,
    paddingVertical: 16,
    paddingHorizontal: 46,
    borderRadius: 999,
    backgroundColor: '#22c55e',
    borderBottomWidth: 4,
    borderBottomColor: '#15803d',
    shadowColor: '#22c55e',
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 8,
  },
  totalRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  totalLabel: { color: '#fde047', fontSize: 14, fontWeight: '900', letterSpacing: 1.5 },
  totalValue: { color: '#fde047', fontSize: 22, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  buttonInRow: { marginTop: 0, paddingHorizontal: 34 },
  homeBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.45)',
    borderBottomWidth: 4,
    borderBottomColor: '#0f172a',
  },
  garageBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingLeft: 18,
    paddingRight: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.35)',
  },
  garageBtnPressed: { opacity: 0.8 },
  boosters: { color: '#fdba74', fontSize: 12, fontWeight: '900', letterSpacing: 1, marginTop: 8 },
  settings: { flexDirection: 'row', gap: 10, marginTop: 10 },
  setting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.35)',
  },
  settingFestive: { borderColor: '#22c55e', backgroundColor: 'rgba(127,29,29,0.85)' },
  settingLabel: { color: '#94a3b8', fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  settingLabelFestive: { color: '#fecaca' },
  settingValue: { color: '#f8fafc', fontSize: 13, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1 },
  settingValueFestive: { color: '#bbf7d0' },
  garageText: { color: '#f8fafc', fontSize: 15, fontWeight: '900', fontStyle: 'italic', letterSpacing: 2 },
  buttonPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  buttonText: { color: '#052e16', fontSize: 19, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1.5 },
});
