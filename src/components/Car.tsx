import { StyleSheet, View } from 'react-native';

export interface CarProps {
  width: number;
  height: number;
  color: string;
  /** Darker shade used for the roof. */
  roofColor?: string;
}

/** Top-down car facing up the screen, built only from Views. */
export function Car({ width, height, color, roofColor = 'rgba(0,0,0,0.18)' }: CarProps) {
  const r = width * 0.22;
  return (
    <View style={{ width, height }}>
      {/* Wheels */}
      <View style={[styles.wheel, { width: width * 0.16, height: height * 0.18, left: -width * 0.05, top: height * 0.14 }]} />
      <View style={[styles.wheel, { width: width * 0.16, height: height * 0.18, right: -width * 0.05, top: height * 0.14 }]} />
      <View style={[styles.wheel, { width: width * 0.16, height: height * 0.18, left: -width * 0.05, bottom: height * 0.12 }]} />
      <View style={[styles.wheel, { width: width * 0.16, height: height * 0.18, right: -width * 0.05, bottom: height * 0.12 }]} />
      {/* Body */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color, borderRadius: r }]} />
      {/* Headlights */}
      <View style={[styles.headlight, { width: width * 0.2, height: height * 0.05, left: width * 0.12, top: height * 0.02 }]} />
      <View style={[styles.headlight, { width: width * 0.2, height: height * 0.05, right: width * 0.12, top: height * 0.02 }]} />
      {/* Windshield */}
      <View style={[styles.glass, { left: width * 0.14, right: width * 0.14, top: height * 0.2, height: height * 0.17, borderTopLeftRadius: r * 0.8, borderTopRightRadius: r * 0.8 }]} />
      {/* Roof */}
      <View style={{ position: 'absolute', left: width * 0.16, right: width * 0.16, top: height * 0.38, height: height * 0.3, backgroundColor: roofColor, borderRadius: r * 0.4 }} />
      {/* Rear window */}
      <View style={[styles.glass, { left: width * 0.18, right: width * 0.18, top: height * 0.69, height: height * 0.1, borderBottomLeftRadius: r * 0.6, borderBottomRightRadius: r * 0.6 }]} />
      {/* Tail lights */}
      <View style={[styles.taillight, { width: width * 0.2, height: height * 0.04, left: width * 0.1, bottom: height * 0.015 }]} />
      <View style={[styles.taillight, { width: width * 0.2, height: height * 0.04, right: width * 0.1, bottom: height * 0.015 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: { position: 'absolute', backgroundColor: '#111', borderRadius: 3 },
  headlight: { position: 'absolute', backgroundColor: '#fff7c2', borderRadius: 3 },
  taillight: { position: 'absolute', backgroundColor: '#ef4444', borderRadius: 2 },
  glass: { position: 'absolute', backgroundColor: '#1e293b' },
});
