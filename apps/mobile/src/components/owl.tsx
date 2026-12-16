import { Heart, Mail, MoonStar } from 'lucide-react-native';
import { useContext, useEffect, useId, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { usePersonal } from '@/lib/personal';
import { ThemeContext } from '@/lib/preferences';
import { useColors } from '@/lib/theme';
import { SoftPress, useBeat } from './motion';

export function Owl({ cozy, mail, evening, saved }: { cozy: boolean; mail: boolean; evening: boolean; saved: number }) {
  const c = useColors();
  const { feedback } = usePersonal();
  const [taps, tap] = useState(0);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const beat = useBeat([taps, saved, mail, evening, cozy].join('-'), 780);
  const nod = beat.interpolate({ inputRange: [0, 0.28, 0.65, 1], outputRange: [0, 4, -2, 0] });
  const blink = beat.interpolate({ inputRange: [0, 0.1, 0.23, 0.4, 1], outputRange: [1, 0.05, 0.05, 1, 1] });
  const idle = useIdle();
  const bob = idle.breath.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const heart = beat.interpolate({ inputRange: [0, 0.26, 0.72, 1], outputRange: [0, 1, 1, 0] });
  const Token = mail ? Mail : evening ? MoonStar : Heart;
  const ink = '#56253F';
  return (
    <SoftPress
      role="button"
      accessibilityLabel="Give Owluna a little love"
      onPress={() => {
        feedback();
        tap((v) => v + 1);
      }}
      style={{ width: 86, height: 90, alignSelf: 'center' }}
    >
      <Animated.View
        style={{
          transform: [
            { translateY: Animated.add(nod, bob) },
            {
              rotate: beat.interpolate({
                inputRange: [0, 0.4, 1],
                outputRange: ['0deg', '-7deg', '0deg'],
              }),
            },
          ],
        }}
      >
        <Svg width={86} height={90} viewBox="0 0 100 105">
          <Defs>
            <RadialGradient id={id + 'body'} cx="37%" cy="25%" r="78%">
              <Stop offset="0%" stopColor="#FFD7EA" />
              <Stop offset="55%" stopColor="#FF95BE" />
              <Stop offset="96%" stopColor="#CD527F" />
            </RadialGradient>
            <RadialGradient id={id + 'bib'} cx="45%" cy="26%" r="75%">
              <Stop offset="0%" stopColor="#FFF6F6" />
              <Stop offset="100%" stopColor="#FFD2D7" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50" cy="96" rx="32" ry="5" fill={c.shade} opacity=".55" />
          {[36, 64].map((x) => (
            <Ellipse key={x} cx={x} cy="92" rx="9" ry="5" fill="#EB8755" />
          ))}
          <Path
            fill={'url(#' + id + 'body)'}
            d="M12 43Q7 20 14 9Q18 6 32 17Q50 11 68 17Q82 6 86 9Q93 20 88 43C101 103 -1 103 12 43Z"
          />
          <Ellipse cx="50" cy="72" rx="24" ry="19" fill={'url(#' + id + 'bib)'} />
          <Path fill={'url(#' + id + 'bib)'} d="M50 32C19 6 1 58 32 61Q40 62 50 57Q60 62 68 61C99 58 81 6 50 32Z" />
          {[25, 75].map((x) => (
            <Ellipse key={x} cx={x} cy="51" rx="6" ry="3.5" fill="#FF98B3" />
          ))}
          <Path d="M44 48Q50 44 56 48L50 55Z" fill="#E58043" />
          {cozy && <Path d="M11 62 Q49 76 89 62 Q88 96 50 95 Q12 96 11 62" fill={c.arcPink} />}
          <Path d="M14 57 Q5 84 37 81 Q43 73 14 57 M86 57 Q95 84 63 81 Q57 73 86 57" fill={'url(#' + id + 'body)'} />
        </Svg>
        <Animated.View style={{ position: 'absolute', top: 27, transform: [{ scaleY: Animated.multiply(blink, idle.lids) }] }}>
          <Svg width={86} height={16} viewBox="0 0 100 18">
            {[34, 66].map((x) => (
              <Circle key={x} cx={x} cy="9" r="7" fill={ink} />
            ))}
            {[32, 64].map((x) => (
              <Circle key={x} cx={x} cy="6" r="2.7" fill="#FFF" />
            ))}
          </Svg>
        </Animated.View>
        <View style={{ position: 'absolute', left: 33, top: 56 }}>
          <Token color={cozy ? ink : '#BD235C'} size={20} fill={mail ? 'transparent' : '#FF94B5'} />
        </View>
      </Animated.View>
      <Animated.View
        style={{
          position: 'absolute',
          right: 0,
          opacity: heart,
          transform: [{ translateY: beat.interpolate({ inputRange: [0, 1], outputRange: [7, -9] }) }],
        }}
      >
        <Heart color={c.primary} fill={c.primary} size={18} />
      </Animated.View>
    </SoftPress>
  );
}

// Between taps the owl breathes and blinks on its own, so it never sits frozen.
function useIdle() {
  const { reduced } = useContext(ThemeContext);
  const [breath] = useState(() => new Animated.Value(0));
  const [lids] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) return;
    const native = Platform.OS !== 'web';
    const ease = Easing.inOut(Easing.sin);
    const breathing = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 1700, easing: ease, useNativeDriver: native }),
        Animated.timing(breath, { toValue: 0, duration: 1700, easing: ease, useNativeDriver: native }),
      ]),
    );
    const blinking = Animated.loop(
      Animated.sequence([
        Animated.delay(3200),
        Animated.timing(lids, { toValue: 0.05, duration: 70, useNativeDriver: native }),
        Animated.timing(lids, { toValue: 1, duration: 120, useNativeDriver: native }),
        Animated.delay(2600),
        // A quick double blink now and then reads as alive, not mechanical.
        Animated.timing(lids, { toValue: 0.05, duration: 60, useNativeDriver: native }),
        Animated.timing(lids, { toValue: 1, duration: 90, useNativeDriver: native }),
        Animated.delay(140),
        Animated.timing(lids, { toValue: 0.05, duration: 60, useNativeDriver: native }),
        Animated.timing(lids, { toValue: 1, duration: 110, useNativeDriver: native }),
      ]),
    );
    breathing.start();
    blinking.start();
    return () => {
      breathing.stop();
      blinking.stop();
      breath.setValue(0);
      lids.setValue(1);
    };
  }, [breath, lids, reduced]);
  return { breath, lids };
}
