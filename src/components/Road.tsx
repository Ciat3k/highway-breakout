import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { LANE_COUNT } from '../game/constants';
import type { GameLayout } from '../game/types';
import { useSvgId } from '../art/svgId';

/** Height of one repeating strip of scenery; posts, lamps and reflectors divide it evenly. */
const TILE = 480;
const DASH_SPACING = 96;
const DASH_LENGTH = 48;

interface RoadProps {
  layout: GameLayout;
  roadOffset: SharedValue<number>;
  /** Christmas mode: snowy verges and strings of lights along the guard rails. */
  festive?: boolean;
}

const XMAS_COLORS = ['#ef4444', '#facc15', '#22c55e', '#38bdf8'];

/** Winter overlay for one scenery tile: snow drifts on the verges, fairy lights on both rails. */
const WinterTile = memo(function WinterTile({ layout }: { layout: GameLayout }) {
  const { roadLeft, roadWidth, width } = layout;
  const rand = mulberry32(99);
  const drifts = Array.from({ length: 8 }, (_, i) => {
    const left = i % 2 === 0;
    const w = 30 + rand() * 50;
    const x = left ? rand() * Math.max(10, roadLeft - 30 - w) : roadLeft + roadWidth + 20 + rand() * Math.max(10, width - roadLeft - roadWidth - 30 - w);
    return { x, y: (i / 8) * TILE + rand() * 30, w, h: 10 + rand() * 12 };
  });
  const bulbs = Array.from({ length: 8 }, (_, i) => i);
  return (
    <View style={{ height: TILE, width }}>
      {drifts.map((d, i) => (
        <View key={i} style={[styles.drift, { left: d.x, top: d.y, width: d.w, height: d.h, borderRadius: d.h / 2 }]} />
      ))}
      {[roadLeft - 12, roadLeft + roadWidth + 8].map((x, side) =>
        bulbs.map((i) => (
          <View
            key={`${side}-${i}`}
            style={[styles.bulb, { left: x, top: (i + 0.5) * (TILE / bulbs.length), backgroundColor: XMAS_COLORS[(i + side) % 4] }]}
          />
        )),
      )}
    </View>
  );
});

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Tree {
  x: number;
  y: number;
  r: number;
  tone: number;
}

function makeTrees(seed: number, xMin: number, xMax: number): Tree[] {
  const rand = mulberry32(seed);
  const trees: Tree[] = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const r = 16 + rand() * 14;
    // Keep trees inside the tile vertically so the seam is invisible.
    const y = r + (i / count) * (TILE - 2 * r) + rand() * 30;
    trees.push({ x: xMin + rand() * Math.max(1, xMax - xMin), y: Math.min(TILE - r, y), r, tone: rand() });
  }
  return trees;
}

/** One strip of roadside scenery and road texture, repeated vertically. */
const SceneryTile = memo(function SceneryTile({ layout }: { layout: GameLayout }) {
  const { width, roadLeft, roadWidth } = layout;
  const id = useSvgId('scn');
  const roadRight = roadLeft + roadWidth;
  const railL = roadLeft - 10;
  const railR = roadRight + 10;

  const { left, right, patches } = useMemo(() => {
    const rand = mulberry32(7);
    return {
      left: makeTrees(11, 4, Math.max(6, railL - 22)),
      right: makeTrees(23, Math.min(width - 6, railR + 22), width - 4),
      patches: Array.from({ length: 5 }, () => ({
        x: roadLeft + 12 + rand() * (roadWidth - 60),
        y: rand() * (TILE - 60),
        w: 30 + rand() * 50,
        h: 18 + rand() * 40,
        dark: rand() > 0.5,
      })),
    };
  }, [width, roadLeft, roadWidth, railL, railR]);

  const posts = Array.from({ length: TILE / 40 }, (_, i) => i * 40 + 20);
  const reflectors = Array.from({ length: TILE / 60 }, (_, i) => i * 60 + 30);
  const lamps = [
    { side: 'L' as const, y: 110 },
    { side: 'R' as const, y: 350 },
  ];

  return (
    <Svg width={width} height={TILE}>
      <Defs>
        <RadialGradient id={`${id}t0`} cx="40%" cy="38%" r="62%">
          <Stop offset="0" stopColor="#2f6b3a" />
          <Stop offset="0.7" stopColor="#173d22" />
          <Stop offset="1" stopColor="#0c2414" />
        </RadialGradient>
        <RadialGradient id={`${id}t1`} cx="40%" cy="38%" r="62%">
          <Stop offset="0" stopColor="#3d7a34" />
          <Stop offset="0.7" stopColor="#1f4a1f" />
          <Stop offset="1" stopColor="#0f2a12" />
        </RadialGradient>
        <RadialGradient id={`${id}lp`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#ffd98a" stopOpacity={0.32} />
          <Stop offset="0.5" stopColor="#ffc85a" stopOpacity={0.12} />
          <Stop offset="1" stopColor="#ffc85a" stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {/* Asphalt wear */}
      {patches.map((p, i) => (
        <Rect
          key={i}
          x={p.x}
          y={p.y}
          width={p.w}
          height={p.h}
          rx={p.h / 2}
          fill={p.dark ? '#000' : '#fff'}
          opacity={p.dark ? 0.07 : 0.025}
        />
      ))}
      <Path
        d={`M${roadLeft + roadWidth * 0.2} 40 l8 30 l-5 22 l10 35 M${roadLeft + roadWidth * 0.7} 260 l-6 24 l9 30`}
        stroke="#000"
        strokeWidth={1.5}
        opacity={0.25}
        fill="none"
      />

      {/* Lamp light pools on the road */}
      {lamps.map((l) => (
        <Ellipse
          key={l.side}
          cx={l.side === 'L' ? roadLeft + 30 : roadRight - 30}
          cy={l.y}
          rx={roadWidth * 0.42}
          ry={110}
          fill={`url(#${id}lp)`}
        />
      ))}

      {/* Edge reflectors */}
      <G fill="#fbbf24">
        {reflectors.map((y) => (
          <G key={y}>
            <Rect x={roadLeft + 3} y={y} width={3} height={5} rx={1} />
            <Rect x={roadRight - 6} y={y} width={3} height={5} rx={1} />
          </G>
        ))}
      </G>

      {/* Guard-rail posts */}
      <G fill="#4b5563">
        {posts.map((y) => (
          <G key={y}>
            <Rect x={railL - 2} y={y} width={5} height={8} rx={1} />
            <Rect x={railR - 3} y={y} width={5} height={8} rx={1} />
          </G>
        ))}
      </G>

      {/* Trees */}
      {[...left, ...right].map((t, i) => (
        <G key={i}>
          <Circle cx={t.x + 5} cy={t.y + 6} r={t.r} fill="#000" opacity={0.35} />
          <Circle cx={t.x} cy={t.y} r={t.r} fill={`url(#${id}t${t.tone > 0.5 ? 1 : 0})`} />
          <Circle cx={t.x - t.r * 0.3} cy={t.y - t.r * 0.25} r={t.r * 0.45} fill="#fff" opacity={0.05} />
        </G>
      ))}

      {/* Street lamps */}
      {lamps.map((l) => {
        const baseX = l.side === 'L' ? railL - 8 : railR + 8;
        const headX = l.side === 'L' ? roadLeft + 26 : roadRight - 26;
        return (
          <G key={l.side}>
            <Path d={`M${baseX} ${l.y} L${headX} ${l.y}`} stroke="#6b7280" strokeWidth={3} strokeLinecap="round" />
            <Circle cx={baseX} cy={l.y} r={4} fill="#374151" />
            <Rect x={headX - 7} y={l.y - 3.5} width={14} height={7} rx={3} fill="#9ca3af" />
            <Rect x={headX - 5} y={l.y - 2} width={10} height={4} rx={2} fill="#fff4cc" />
          </G>
        );
      })}
    </Svg>
  );
});

/** Static asphalt with darker shoulders. */
const Asphalt = memo(function Asphalt({ layout }: { layout: GameLayout }) {
  const id = useSvgId('asp');
  return (
    <Svg
      width={layout.roadWidth}
      height={layout.height}
      style={{ position: 'absolute', left: layout.roadLeft, top: 0 }}
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#16171c" />
          <Stop offset="0.12" stopColor="#24262e" />
          <Stop offset="0.5" stopColor="#2b2d36" />
          <Stop offset="0.88" stopColor="#24262e" />
          <Stop offset="1" stopColor="#16171c" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={layout.roadWidth} height={layout.height} fill={`url(#${id})`} />
    </Svg>
  );
});

/** Scrolling night highway: trees, lamps, guard rails and lane markings. */
export const Road = memo(function Road({ layout, roadOffset, festive = false }: RoadProps) {
  const { height, roadLeft, roadWidth, laneW } = layout;

  const dashStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (roadOffset.value % DASH_SPACING) - DASH_SPACING }],
  }));
  const sceneryStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (roadOffset.value % TILE) - TILE }],
  }));

  const dashCount = Math.ceil(height / DASH_SPACING) + 2;
  const tileCount = Math.ceil(height / TILE) + 1;

  return (
    <View style={[StyleSheet.absoluteFill, styles.ground]} pointerEvents="none">
      <Asphalt layout={layout} />
      {festive && (
        // Packed snow along both edges of the asphalt.
        <>
          <View style={[styles.snowEdge, { left: roadLeft, height }]} />
          <View style={[styles.snowEdge, { left: roadLeft + roadWidth - 14, height }]} />
        </>
      )}

      {/* Solid edge lines */}
      <View style={[styles.edge, { left: roadLeft + 8, height }]} />
      <View style={[styles.edge, { left: roadLeft + roadWidth - 11, height }]} />

      {/* Lane dividers */}
      {Array.from({ length: LANE_COUNT - 1 }, (_, d) => (
        <Animated.View
          key={d}
          style={[
            styles.column,
            { left: roadLeft + laneW * (d + 1) - 2.5, width: 5, height: height + DASH_SPACING * 2 },
            dashStyle,
          ]}
        >
          {Array.from({ length: dashCount }, (_, i) => (
            <View key={i} style={{ height: DASH_SPACING }}>
              <View style={styles.dash} />
            </View>
          ))}
        </Animated.View>
      ))}

      {/* Guard rails */}
      <View style={[styles.rail, { left: roadLeft - 13, height }]} />
      <View style={[styles.rail, { left: roadLeft + roadWidth + 7, height }]} />

      <Animated.View style={[styles.column, { left: 0, height: TILE * (tileCount + 1) }, sceneryStyle]}>
        {Array.from({ length: tileCount + 1 }, (_, i) => (
          <View key={i}>
            <SceneryTile layout={layout} />
            {festive && (
              <View style={StyleSheet.absoluteFill}>
                <WinterTile layout={layout} />
              </View>
            )}
          </View>
        ))}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  ground: { backgroundColor: '#0c1a12', overflow: 'hidden' },
  snowEdge: { position: 'absolute', top: 0, width: 14, backgroundColor: 'rgba(241,245,249,0.35)' },
  drift: { position: 'absolute', backgroundColor: 'rgba(241,245,249,0.85)' },
  bulb: { position: 'absolute', width: 5, height: 5, borderRadius: 3, borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.8)' },
  column: { position: 'absolute', top: 0 },
  edge: { position: 'absolute', top: 0, width: 3, backgroundColor: 'rgba(241,245,249,0.8)' },
  rail: {
    position: 'absolute',
    top: 0,
    width: 6,
    backgroundColor: '#9ca3af',
    borderLeftWidth: 1,
    borderRightWidth: 2,
    borderLeftColor: '#e5e7eb',
    borderRightColor: '#4b5563',
  },
  dash: {
    height: DASH_LENGTH,
    backgroundColor: 'rgba(241,245,249,0.85)',
    borderRadius: 2,
  },
});
