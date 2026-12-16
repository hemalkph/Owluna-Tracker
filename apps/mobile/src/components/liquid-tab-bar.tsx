/**
 * Liquid bottom tab bar for React Native, adapted from "Meniscus" by Code and Chill
 * (https://codeandchill.store/components/meniscus). The bar's top edge dips under a bead
 * that a critically damped spring carries between tabs. The dip leans and stretches
 * with speed, and the bead can be dragged along the bar.
 */
import * as Haptics from 'expo-haptics';
import type { LucideIcon } from 'lucide-react-native';
import { useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  type FrameInfo,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { ThemeContext } from '@/lib/preferences';
import { type, useColors } from '@/lib/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const HEIGHT = 74;
const HEADROOM = 28; // the bead sits on the top edge, so half of it rises above the bar
const TAP_STIFFNESS = 140;
const DRAG_STIFFNESS = 900;

export type LiquidTab = { key: string; title: string; icon: LucideIcon };
type Geo = { W: number; H: number; R: number; D: number; RB: number; S: number; slots: number[]; span: number };

const clamp = (v: number, a: number, b: number) => {
  'worklet';
  return v < a ? a : v > b ? b : v;
};
const smooth = (t: number) => {
  'worklet';
  return t * t * (3 - 2 * t);
};
// Half-width of a socket: a shoulder of radius s tangent to the top edge meeting a bowl of radius rb.
const reach = (s: number, rb: number, by: number) => {
  'worklet';
  return Math.sqrt(Math.max((s + rb) ** 2 - (s - by) ** 2, 1));
};

// One closed path: the flat top edge is interrupted by a convex shoulder, a concave bowl around
// the bead and a second shoulder. The two shoulder radii differ with speed, which is the liquid.
function socketPath(g: Geo, bx: number, sL: number, sR: number) {
  'worklet';
  const { W, H, R, RB: rb } = g;
  const wing = (s: number, side: number) => {
    const L = s + rb;
    const sx = bx + side * reach(s, rb, 0);
    return { sx, tx: sx + ((bx - sx) / L) * s, ty: s - (s / L) * s };
  };
  const A = wing(sL, -1);
  const B = wing(sR, 1);
  let sweep = ((Math.atan2(A.ty, A.tx - bx) - Math.atan2(B.ty, B.tx - bx)) * 180) / Math.PI;
  while (sweep < 0) sweep += 360;
  const n = (v: number) => v.toFixed(2);
  return (
    `M0 ${n(R)}A${n(R)} ${n(R)} 0 0 1 ${n(R)} 0` +
    `L${n(clamp(A.sx, R, W - R))} 0` +
    `A${n(sL)} ${n(sL)} 0 0 1 ${n(A.tx)} ${n(A.ty)}` +
    `A${n(rb)} ${n(rb)} 0 ${sweep > 180 ? 1 : 0} 0 ${n(B.tx)} ${n(B.ty)}` +
    `A${n(sR)} ${n(sR)} 0 0 1 ${n(clamp(B.sx, R, W - R))} 0` +
    `L${n(W - R)} 0A${n(R)} ${n(R)} 0 0 1 ${n(W)} ${n(R)}` +
    `L${n(W)} ${n(H - R)}A${n(R)} ${n(R)} 0 0 1 ${n(W - R)} ${n(H)}` +
    `L${n(R)} ${n(H)}A${n(R)} ${n(R)} 0 0 1 0 ${n(H - R)}Z`
  );
}

// Every dimension comes from the bar's measured width.
function measure(W: number, H: number, count: number): Geo {
  const pad = clamp(W * 0.105, 26, 54);
  const span = (W - 2 * pad) / count;
  const slots = Array.from({ length: count }, (_, i) => pad + span * (i + 0.5));
  const R = clamp(H * 0.2, 13, 20);
  let D = Math.min(H * 0.68, span * 0.78);
  for (let i = 0; i < 3; i++) {
    const half = reach(D * 0.22, D / 2 + 6, 0);
    if (half <= slots[0] - R - 6) break;
    D *= (slots[0] - R - 6) / half;
  }
  D = Math.max(Math.round(D), 30);
  return { W, H, R, D, RB: D / 2 + 6, S: D * 0.22, slots, span };
}

export function LiquidTabBar({
  tabs,
  index,
  onSelect,
  onLongPress,
  bottomInset,
}: {
  tabs: LiquidTab[];
  index: number;
  onSelect: (index: number) => void;
  onLongPress?: (index: number) => void;
  bottomInset: number;
}) {
  const c = useColors();
  const { reduced } = useContext(ThemeContext);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [geo, setGeo] = useState<Geo | null>(null);
  const g = useSharedValue<Geo | null>(null);
  const x = useSharedValue(0);
  const v = useSharedValue(0);
  const target = useSharedValue(0);
  const dragging = useSharedValue(false);

  // The spring runs on the UI thread and switches itself off once it has settled.
  const frameRef = useRef<{ setActive: (active: boolean) => void } | null>(null);
  const stop = useCallback(() => frameRef.current?.setActive(false), []);
  const spring = useFrameCallback((frame: FrameInfo) => {
    'worklet';
    const dt = Math.min((frame.timeSincePreviousFrame ?? 16) / 1000, 1 / 30);
    const K = dragging.value ? DRAG_STIFFNESS : TAP_STIFFNESS;
    const C = 2 * Math.sqrt(K); // critically damped: no overshoot, no wobble
    let pos = x.value;
    let vel = v.value;
    for (let step = dt; step > 0; step -= 1 / 240) {
      const h = Math.min(step, 1 / 240);
      vel += (-K * (pos - target.value) - C * vel) * h;
      pos += vel * h;
    }
    if (!dragging.value && Math.abs(pos - target.value) < 0.05 && Math.abs(vel) < 0.6) {
      pos = target.value;
      vel = 0;
      scheduleOnRN(stop);
    }
    x.value = pos;
    v.value = vel;
  }, false);
  useEffect(() => {
    frameRef.current = spring;
  }, [spring]);

  const go = useCallback(
    (to: number, animate: boolean) => {
      target.set(to);
      if (!animate || reduced) {
        x.set(to);
        v.set(0);
        return;
      }
      spring.setActive(true);
    },
    [reduced, spring, target, v, x],
  );

  const placed = useRef(false);
  useEffect(() => {
    if (!geo) return;
    g.set(geo);
    go(geo.slots[index], placed.current);
    placed.current = true;
  }, [g, geo, go, index]);

  const select = (i: number) => {
    if (i !== index) Haptics.selectionAsync();
    // Move the bead now: it runs on the UI thread while the next screen mounts.
    if (geo) go(geo.slots[i], true);
    onSelect(i);
  };

  // Drag the bead: it follows the finger and snaps to the nearest tab on release.
  const release = () => {
    dragging.set(false);
    if (!geo) return;
    let near = 0;
    geo.slots.forEach((slot, i) => {
      if (Math.abs(target.get() - slot) < Math.abs(target.get() - geo.slots[near])) near = i;
    });
    if (near === index) go(geo.slots[index], true);
    select(near);
  };
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, s) => Math.abs(s.dx) > 7 && Math.abs(s.dx) > Math.abs(s.dy),
    onPanResponderGrant: () => {
      dragging.set(true);
      spring.setActive(true);
    },
    onPanResponderMove: (_, s) => {
      if (geo) target.set(clamp(geo.slots[index] + s.dx, geo.slots[0], geo.slots[geo.slots.length - 1]));
    },
    onPanResponderRelease: release,
    onPanResponderTerminate: release,
  });

  const surface = useAnimatedProps(() => {
    const G = g.value;
    if (!G) return { d: '' };
    const q = clamp(v.value / 1100, -1, 1) * (dragging.value ? 0.5 : 1);
    const mag = Math.abs(q);
    const sL = clamp(G.S * (1 + 0.06 * mag + 0.4 * q), G.S * 0.55, G.S * 2.1);
    const sR = clamp(G.S * (1 + 0.06 * mag - 0.4 * q), G.S * 0.55, G.S * 2.1);
    return { d: socketPath(G, x.value, sL, sR) };
  });

  // Volume-preserving squash along the direction of travel.
  const bead = useAnimatedStyle(() => {
    const sx = 1 + 0.06 * Math.min(Math.abs(v.value / 1100), 1);
    return { transform: [{ translateX: x.value }, { scaleX: sx }, { scaleY: 1 / sx }] };
  });

  const plate = c.dark
    ? { hi: c.surface, lo: c.background, rimHi: 0.22, rimLo: 0.03 }
    : { hi: c.highlight, lo: c.surface, rimHi: 1, rimLo: 0.4 };

  return (
    <View style={[styles.dock, { backgroundColor: c.background, paddingBottom: Math.max(12, bottomInset) }]}>
      <View
        role="tablist"
        style={styles.bar}
        onLayout={(e) => setGeo(measure(e.nativeEvent.layout.width, HEIGHT, tabs.length))}
        {...pan.panHandlers}
      >
        {/* Ground shadow, kept under the lower half so the dip never shows it */}
        <View style={[styles.ground, { backgroundColor: c.surface, boxShadow: `0px 10px 22px -8px ${c.shade}` }]} />
        {geo && (
          <>
            <Svg width={geo.W} height={geo.H} style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <LinearGradient id={`${id}plate`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={plate.hi} />
                  <Stop offset="1" stopColor={plate.lo} />
                </LinearGradient>
                <LinearGradient id={`${id}rim`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity={plate.rimHi} />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity={plate.rimLo} />
                </LinearGradient>
              </Defs>
              <AnimatedPath animatedProps={surface} fill={`url(#${id}plate)`} stroke={`url(#${id}rim)`} strokeWidth={1} />
            </Svg>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.bead,
                c.depth.bead,
                { width: geo.D, height: geo.D, borderRadius: geo.D / 2, left: -geo.D / 2, top: -geo.D / 2 },
                bead,
              ]}
            />
          </>
        )}
        <View style={[styles.tabs, { paddingHorizontal: geo ? geo.slots[0] - geo.span / 2 : 40 }]}>
          {tabs.map((tab, i) => (
            <Tab
              key={tab.key}
              tab={tab}
              slot={i}
              selected={i === index}
              x={x}
              g={g}
              dragging={dragging}
              onPress={() => select(i)}
              onLongPress={() => onLongPress?.(i)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

function Tab({
  tab,
  slot,
  selected,
  x,
  g,
  dragging,
  onPress,
  onLongPress,
}: {
  tab: LiquidTab;
  slot: number;
  selected: boolean;
  x: SharedValue<number>;
  g: SharedValue<Geo | null>;
  dragging: SharedValue<boolean>;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const c = useColors();
  const Icon = tab.icon;
  // How far the bead is over this tab, 0 to 1. The icon rises into the bead as it passes.
  const t = useDerivedValue(() => {
    const G = g.value;
    if (!G) return selected ? 1 : 0;
    return smooth(clamp(1 - Math.abs(x.value - G.slots[slot]) / (G.span * 0.55), 0, 1));
  });
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (-t.value * HEIGHT) / 2 }] }));
  const off = useAnimatedStyle(() => ({ opacity: 1 - t.value }));
  const on = useAnimatedStyle(() => ({ opacity: t.value }));
  const label = useAnimatedStyle(() => ({
    opacity: selected || dragging.value ? t.value : 0,
    transform: [{ translateY: (1 - t.value) * 7 }],
  }));

  return (
    <Pressable
      role="tab"
      accessibilityLabel={tab.title}
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tab}
    >
      <Animated.View style={rise}>
        <Animated.View style={off}>
          <Icon size={24} strokeWidth={1.8} color={c.muted} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, on]}>
          <Icon size={24} strokeWidth={1.8} color={c.beadInk} />
        </Animated.View>
      </Animated.View>
      <Animated.Text
        numberOfLines={1}
        style={[type.footnote, styles.label, { color: c.text }, label]}
        importantForAccessibility="no"
      >
        {tab.title}
      </Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dock: { paddingHorizontal: 16, paddingTop: HEADROOM },
  bar: { width: '100%', maxWidth: 460, height: HEIGHT, alignSelf: 'center' },
  ground: { position: 'absolute', top: '46%', left: '7%', right: '7%', bottom: '6%', borderRadius: 999 },
  bead: { position: 'absolute' },
  tabs: { position: 'absolute', inset: 0, flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', bottom: HEIGHT * 0.14, letterSpacing: 0.4 },
});
