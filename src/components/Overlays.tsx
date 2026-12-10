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
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useSvgId } from '../art/svgId';
import type { RunResult } from '../game/types';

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

/** Start screen; touches pass through to the gesture layer underneath. */
export function ReadyOverlay({ best }: { best: number }) {
  const top = useTitleSize(7, 56);
  const bottom = useTitleSize(8, 50);
  return (
    <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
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

      <View style={styles.hints}>
        <Hint icon="⇆" text="Przesuń w bok, aby zmienić pas" />
        <Hint icon="↑" text="Przesuń w górę lub stuknij, aby przeskoczyć" />
        <Hint icon="↓" text="Przesuń w dół, aby przyhamować" />
        <Hint icon="!" text="Uderzenia i olej przybliżają radiowóz, czysta jazda go oddala" />
        <Hint icon="★" text="Zbieraj NITRO, TARCZĘ i BONUS na wolnym pasie" />
      </View>

      <Pulse>
        <Text style={styles.cta}>STUKNIJ, ABY UCIEC</Text>
      </Pulse>
      {best > 0 && <Text style={styles.bestSmall}>Rekord: {best.toLocaleString('pl-PL')} m</Text>}
    </View>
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
  best: number;
  onRestart: () => void;
}

export function GameOverOverlay({ result, best, onRestart }: GameOverProps) {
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
      </Animated.View>

      <Animated.View entering={FadeIn.delay(400).duration(400)}>
        <Pressable
          onPress={onRestart}
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        >
          <Text style={styles.buttonText}>JESZCZE RAZ</Text>
        </Pressable>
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
  bigScore: { color: '#f8fafc', fontSize: 50, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  bigUnit: { fontSize: 22, color: '#cbd5e1' },
  divider: { alignSelf: 'stretch', height: 1, backgroundColor: 'rgba(148,163,184,0.2)', marginVertical: 12 },
  statRow: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  statLabel: { color: '#94a3b8', fontSize: 15 },
  statValue: { color: '#f8fafc', fontSize: 15, fontWeight: '800' },
  button: {
    marginTop: 26,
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
  buttonPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  buttonText: { color: '#052e16', fontSize: 19, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1.5 },
});
