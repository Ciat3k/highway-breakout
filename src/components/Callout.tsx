import { memo, useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useStore, type Store } from '../game/store';

export interface CalloutData {
  /** Changes for every new callout, so a repeat of the same text animates again. */
  id: number;
  text: string;
  sub?: string;
  color: string;
  /** Level-ups and warnings get a larger banner that stays a little longer. */
  big?: boolean;
}

/**
 * Short banner in the middle of the road: pops in, holds, fades out.
 * Reads its own store, so a new message re-renders only this banner.
 */
export const Callout = memo(function Callout({ store, top }: { store: Store<CalloutData | null>; top: number }) {
  const data = useStore(store);
  const { width } = useWindowDimensions();
  const show = useSharedValue(0);
  const pop = useSharedValue(0);

  useEffect(() => {
    if (!data) return;
    const hold = data.big ? 1300 : 800;
    pop.set(0);
    pop.set(withSpring(1, { damping: 9, stiffness: 260 }));
    show.set(withSequence(
      withTiming(1, { duration: 90 }),
      withDelay(hold, withTiming(0, { duration: 320, easing: Easing.in(Easing.quad) })),
    ));
  }, [data, pop, show]);

  const style = useAnimatedStyle(() => ({
    opacity: show.value,
    transform: [{ scale: 0.6 + pop.value * 0.4 }, { translateY: (1 - show.value) * -12 }],
  }));

  if (!data) return null;
  // Long messages get a smaller font so they stay on one line on narrow phones.
  const base = data.big ? 42 : 34;
  const fontSize = Math.min(base, Math.floor((width - 56) / (data.text.length * 0.84)));
  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { top }, style]}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.text, { fontSize, color: data.color, textShadowColor: data.color }]}
      >
        {data.text}
      </Text>
      {data.sub ? (
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.sub}>
          {data.sub}
        </Text>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  text: {
    alignSelf: 'stretch',
    fontSize: 34,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 2,
    textAlign: 'center',
    paddingHorizontal: 8,
    textShadowRadius: 14,
    textShadowOffset: { width: 0, height: 0 },
  },
  sub: {
    alignSelf: 'stretch',
    marginTop: 2,
    paddingHorizontal: 8,
    textAlign: 'center',
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1,
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 2 },
  },
});
