import { PET_NAMES, petNameIndex } from '@owluna/shared';
import { usePersonal } from '@/lib/personal';
import { useCallback, useContext, useEffect, useId, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { SoftPress } from '@/components/motion';
import { ThemeContext } from '@/lib/preferences';
import { type, useColors } from '@/lib/theme';

const NATIVE = Platform.OS !== 'web';
const PET_NAME_MS = 4000;

function timeOfDay(timeZone: string): 'morning' | 'afternoon' | 'evening' {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(new Date()),
  );
  return hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening';
}

function usePetNameCycle(initialSeed: number) {
  const { reduced } = useContext(ThemeContext);
  const { prefs, change, feedback } = usePersonal();
  // The names loop on their own; a tap picks one and saves it, and the loop carries on from there.
  const [offset, setOffset] = useState(0);
  const index = petNameIndex((prefs.nickname ?? initialSeed) + offset);
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => setOffset((o) => o + 1), PET_NAME_MS);
    return () => clearInterval(timer);
  }, [reduced, prefs.nickname]);

  const [nameOpacity] = useState(() => new Animated.Value(1));
  const [nameShift] = useState(() => new Animated.Value(0));
  const [nameScale] = useState(() => new Animated.Value(1));
  const [underline] = useState(() => new Animated.Value(1));
  const [flourish] = useState(() => new Animated.Value(reduced ? 0 : 1));
  const [moonTilt] = useState(() => new Animated.Value(0));

  const playEntrance = useCallback(() => {
    if (reduced) {
      nameOpacity.setValue(1);
      nameShift.setValue(0);
      nameScale.setValue(1);
      underline.setValue(1);
      flourish.setValue(0);
      moonTilt.setValue(0);
      return;
    }

    nameOpacity.setValue(0);
    nameShift.setValue(10);
    nameScale.setValue(0.94);
    underline.setValue(0);
    flourish.setValue(0);
    moonTilt.setValue(-1);

    Animated.parallel([
      Animated.timing(nameOpacity, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: NATIVE,
      }),
      Animated.spring(nameShift, {
        toValue: 0,
        damping: 18,
        stiffness: 240,
        mass: 0.75,
        useNativeDriver: NATIVE,
      }),
      Animated.spring(nameScale, {
        toValue: 1,
        damping: 17,
        stiffness: 260,
        mass: 0.7,
        useNativeDriver: NATIVE,
      }),
      Animated.timing(underline, {
        toValue: 1,
        duration: 420,
        delay: 70,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: NATIVE,
      }),
      Animated.timing(flourish, {
        toValue: 1,
        duration: 760,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: NATIVE,
      }),
      Animated.sequence([
        Animated.spring(moonTilt, {
          toValue: 0.45,
          damping: 12,
          stiffness: 210,
          mass: 0.65,
          useNativeDriver: NATIVE,
        }),
        Animated.spring(moonTilt, {
          toValue: 0,
          damping: 16,
          stiffness: 180,
          mass: 0.7,
          useNativeDriver: NATIVE,
        }),
      ]),
    ]).start();
  }, [flourish, moonTilt, nameOpacity, nameScale, nameShift, reduced, underline]);

  useEffect(() => {
    playEntrance();
  }, [playEntrance, index]);

  return {
    index,
    pet: PET_NAMES[index],
    next: () => {
      feedback();
      setOffset(0);
      change({ nickname: petNameIndex(index + 1) });
    },
    reduced,
    anim: { nameOpacity, nameShift, nameScale, underline, flourish, moonTilt },
  };
}

function PetEmblem({
  flourish,
  moonTilt,
  reduced,
  size = 34,
}: {
  flourish: Animated.Value;
  moonTilt: Animated.Value;
  reduced: boolean;
  size?: number;
}) {
  const c = useColors();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');

  const ringScale = flourish.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1.52] });
  const ringOpacity = flourish.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.55, 0] });
  const tilt = moonTilt.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-14deg', '0deg', '14deg'] });

  // Three tiny choreographed particles: heart, sparkle star, blush petal.
  const heartY = flourish.interpolate({ inputRange: [0, 1], outputRange: [2, -16] });
  const heartX = flourish.interpolate({ inputRange: [0, 1], outputRange: [0, 7] });
  const heartOpacity = flourish.interpolate({ inputRange: [0, 0.22, 0.72, 1], outputRange: [0, 1, 0.9, 0] });
  const heartScale = flourish.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.45, 1.05, 0.75] });

  const starY = flourish.interpolate({ inputRange: [0, 1], outputRange: [4, -14] });
  const starX = flourish.interpolate({ inputRange: [0, 1], outputRange: [0, -9] });
  const starOpacity = flourish.interpolate({ inputRange: [0, 0.3, 0.78, 1], outputRange: [0, 0.95, 0.8, 0] });
  const starScale = flourish.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.4, 1, 0.6] });

  const dotY = flourish.interpolate({ inputRange: [0, 1], outputRange: [0, -19] });
  const dotX = flourish.interpolate({ inputRange: [0, 1], outputRange: [2, -1] });
  const dotOpacity = flourish.interpolate({ inputRange: [0, 0.28, 0.68, 1], outputRange: [0, 0.85, 0.65, 0] });

  return (
    <View
      style={[styles.emblemWrap, { width: size, height: size }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {!reduced && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: c.accent,
              opacity: ringOpacity,
              transform: [{ scale: ringScale }],
            },
          ]}
        />
      )}

      <View style={[styles.emblemCore, c.depth.pearl, { width: size, height: size, borderRadius: size / 2 }]}>
        <Animated.View style={!reduced ? { transform: [{ rotate: tilt }] } : undefined}>
          <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24">
            <Defs>
              <LinearGradient id={`${id}moon`} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={c.coral} />
                <Stop offset="55%" stopColor={c.accent} />
                <Stop offset="100%" stopColor={c.accentStrong} />
              </LinearGradient>
            </Defs>
            {/* Crescent moon */}
            <Path d="M15.4 4.2a7.8 7.8 0 1 0 4.4 13.9A6.4 6.4 0 0 1 15.4 4.2Z" fill={`url(#${id}moon)`} />
            {/* Tiny nested heart nestled beside the crescent */}
            <Path
              d="M17.4 7.6c-.7-.7-1.9-.6-2.4.2-.5-.8-1.7-.9-2.4-.2-.7.7-.6 1.9.1 2.6l2.3 2.1 2.3-2.1c.7-.7.8-1.9.1-2.6Z"
              fill={c.coral}
            />
          </Svg>
        </Animated.View>
      </View>

      {!reduced && (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.particle,
              {
                top: 2,
                right: 0,
                opacity: heartOpacity,
                transform: [{ translateX: heartX }, { translateY: heartY }, { scale: heartScale }],
              },
            ]}
          >
            <Svg width={11} height={11} viewBox="0 0 16 16">
              <Path
                d="M8 14s-5.4-3.4-5.4-7.1C2.6 4.7 4.2 3 6.2 3c1.1 0 1.8.6 1.8 1.3C8 3.6 8.7 3 9.8 3c2 0 3.6 1.7 3.6 3.9C13.4 10.6 8 14 8 14Z"
                fill={c.coral}
              />
            </Svg>
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[
              styles.particle,
              {
                top: 4,
                left: 1,
                opacity: starOpacity,
                transform: [{ translateX: starX }, { translateY: starY }, { scale: starScale }],
              },
            ]}
          >
            <Svg width={10} height={10} viewBox="0 0 16 16">
              <Path d="M8 1.2 9.7 6.3 14.8 8 9.7 9.7 8 14.8 6.3 9.7 1.2 8 6.3 6.3Z" fill={c.accentStrong} />
            </Svg>
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[
              styles.particle,
              {
                top: 0,
                left: size / 2 - 3,
                opacity: dotOpacity,
                transform: [{ translateX: dotX }, { translateY: dotY }],
              },
            ]}
          >
            <Svg width={6} height={6} viewBox="0 0 8 8">
              <Circle cx="4" cy="4" r="3" fill={c.blush} />
            </Svg>
          </Animated.View>
        </>
      )}
    </View>
  );
}

function BrushUnderline({ progress }: { progress: Animated.Value }) {
  const c = useColors();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.underlineWrap,
        {
          opacity: progress,
          transform: [{ scaleX: progress }],
        },
      ]}
    >
      <Svg width="100%" height={9} viewBox="0 0 120 10" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`${id}arc`} x1="0%" y1="50%" x2="100%" y2="50%">
            <Stop offset="0%" stopColor={c.coral} />
            <Stop offset="55%" stopColor={c.accent} />
            <Stop offset="100%" stopColor={c.blush} />
          </LinearGradient>
        </Defs>
        <Path
          d="M3 7.5 Q 52 1.2 117 6.2"
          fill="none"
          stroke={`url(#${id}arc)`}
          strokeWidth={3.2}
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
}

export function PetGreeting({ timeZone }: { timeZone: string }) {
  const c = useColors();
  const part = timeOfDay(timeZone);
  const daySeed = new Date().getDate();
  const { index, pet, next, reduced, anim } = usePetNameCycle(daySeed);
  const sinhala = pet.script === 'sinhala';

  return (
    <SoftPress
      role="button"
      onPress={next}
      accessibilityLabel={`Good ${part}, ${pet.spoken}. Tap to switch pet name`}
      style={styles.greetingPress}
    >
      <View style={styles.eyebrowRow}>
        <Text style={[type.callout, { color: c.muted }]}>Good {part},</Text>
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {PET_NAMES.map((item, i) => (
            <View
              key={item.label}
              style={[
                styles.dot,
                {
                  width: i === index ? 14 : 5,
                  backgroundColor: i === index ? c.accentStrong : c.border,
                },
              ]}
            />
          ))}
        </View>
      </View>

      <View style={styles.nameRow}>
        <PetEmblem flourish={anim.flourish} moonTilt={anim.moonTilt} reduced={reduced} size={34} />
        <Animated.View
          style={[
            styles.nameBlock,
            {
              opacity: anim.nameOpacity,
              transform: [{ translateY: anim.nameShift }, { scale: anim.nameScale }],
            },
          ]}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[styles.petName, sinhala && styles.petNameSinhala, { color: c.accentStrong }]}
          >
            {pet.label}
          </Text>
          <BrushUnderline progress={anim.underline} />
        </Animated.View>
      </View>
    </SoftPress>
  );
}

export function PetCarePrompt() {
  const c = useColors();
  const { pet, next, reduced, anim } = usePetNameCycle(1);
  const sinhala = pet.script === 'sinhala';

  return (
    <SoftPress
      role="button"
      onPress={next}
      accessibilityLabel={`What would help right now, ${pet.spoken}? Tap to switch pet name`}
      style={styles.careWrap}
    >
      <Text style={[type.headline, { color: c.text, textAlign: 'center' }]}>What would help right now,</Text>
      <View style={styles.careNameRow}>
        <PetEmblem flourish={anim.flourish} moonTilt={anim.moonTilt} reduced={reduced} size={28} />
        <Animated.View
          style={[
            styles.nameBlock,
            {
              opacity: anim.nameOpacity,
              transform: [{ translateY: anim.nameShift }, { scale: anim.nameScale }],
            },
          ]}
        >
          <Text style={[styles.carePetName, sinhala && styles.carePetNameSinhala, { color: c.accentStrong }]}>
            {pet.label}?
          </Text>
          <BrushUnderline progress={anim.underline} />
        </Animated.View>
      </View>
    </SoftPress>
  );
}

const styles = StyleSheet.create({
  greetingPress: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
    gap: 2,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    height: 5,
    borderRadius: 999,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
    paddingTop: 2,
  },
  nameBlock: {
    alignItems: 'flex-start',
    overflow: 'visible',
  },
  petName: {
    fontFamily: 'NunitoSans_800ExtraBold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
  },
  // Natural system Sinhala font in bold, with generous headroom so vowel signs (ූ, ි) never clip.
  petNameSinhala: {
    fontFamily: undefined,
    fontWeight: '700',
    fontSize: 21,
    lineHeight: 32,
    letterSpacing: 0,
    paddingVertical: 1,
  },
  underlineWrap: {
    alignSelf: 'stretch',
    marginTop: -2,
    height: 9,
  },
  emblemWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  emblemCore: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  particle: {
    position: 'absolute',
  },
  careWrap: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  careNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 36,
  },
  carePetName: {
    fontFamily: 'NunitoSans_800ExtraBold',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  carePetNameSinhala: {
    fontFamily: undefined,
    fontWeight: '700',
    fontSize: 19,
    lineHeight: 30,
    letterSpacing: 0,
    paddingVertical: 1,
  },
});
