import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface MuteButtonProps {
  muted: boolean;
  onToggle: () => void;
  top: number;
}

/** Small speaker toggle in the top-right corner, under the speedometer. */
export function MuteButton({ muted, onToggle, top }: MuteButtonProps) {
  return (
    <Pressable
      onPress={onToggle}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={muted ? 'Włącz dźwięk' : 'Wycisz dźwięk'}
      style={({ pressed }) => [styles.button, { top }, pressed && styles.pressed]}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d="M4 9 L8 9 L13 4 L13 20 L8 15 L4 15 Z" fill="#e2e8f0" />
        {muted ? (
          <Path d="M16 9 L22 15 M22 9 L16 15" stroke="#f43f5e" strokeWidth={2.2} strokeLinecap="round" />
        ) : (
          <Path
            d="M16 8.5 Q19 12 16 15.5 M18.5 6 Q23 12 18.5 18"
            stroke="#e2e8f0"
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
          />
        )}
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: 36,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(2,6,23,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.25)',
  },
  pressed: { opacity: 0.7 },
});
