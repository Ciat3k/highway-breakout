import { Pressable, StyleSheet, Text, View } from 'react-native';

/** Start screen; touches pass through to the gesture layer underneath. */
export function ReadyOverlay() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.center, styles.dim]} pointerEvents="none">
      <Text style={styles.title}>HIGHWAY{'\n'}BREAKOUT</Text>
      <View style={styles.card}>
        <Text style={styles.line}>← → przesuń palcem, aby zmienić pas</Text>
        <Text style={styles.line}>↑ przesuń w górę lub stuknij, aby skoczyć</Text>
        <Text style={styles.line}>Omijaj przeszkody — każde uderzenie przybliża policję</Text>
      </View>
      <Text style={styles.cta}>Stuknij, aby ruszyć</Text>
    </View>
  );
}

interface GameOverProps {
  score: number;
  best: number;
  onRestart: () => void;
}

export function GameOverOverlay({ score, best, onRestart }: GameOverProps) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.center, styles.dim]}>
      <Text style={styles.caught}>ZŁAPANY!</Text>
      <Text style={styles.score}>{score} m</Text>
      <Text style={styles.best}>Rekord: {best} m</Text>
      <Pressable
        onPress={onRestart}
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
      >
        <Text style={styles.buttonText}>JESZCZE RAZ</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  dim: { backgroundColor: 'rgba(2,6,23,0.6)' },
  title: { color: '#fde047', fontSize: 42, fontWeight: '900', textAlign: 'center', letterSpacing: 2 },
  card: { marginTop: 24, padding: 16, borderRadius: 14, backgroundColor: 'rgba(15,23,42,0.85)', gap: 8 },
  line: { color: '#e2e8f0', fontSize: 15, textAlign: 'center' },
  cta: { marginTop: 28, color: '#f8fafc', fontSize: 20, fontWeight: '800' },
  caught: { color: '#ef4444', fontSize: 44, fontWeight: '900', letterSpacing: 2 },
  score: { color: '#f8fafc', fontSize: 36, fontWeight: '800', marginTop: 8 },
  best: { color: '#94a3b8', fontSize: 16, marginTop: 4 },
  button: { marginTop: 28, paddingVertical: 14, paddingHorizontal: 36, borderRadius: 999, backgroundColor: '#22c55e' },
  buttonPressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  buttonText: { color: '#052e16', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
});
