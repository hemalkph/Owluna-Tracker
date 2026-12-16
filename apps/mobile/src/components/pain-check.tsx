import { useJournal } from '@/lib/journal';
import { useProfile } from '@/lib/session';
import { painWord } from '@owluna/shared';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Minus, Plus, X } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
  Animated,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { usePersonal } from '@/lib/personal';
import { saveErrorMessage, useDailyLog, useSaveDailyLog } from '@/lib/queries';
import { type, useColors } from '@/lib/theme';
import { Button } from './button';
import { Luna, type LunaPose } from './luna';
import { Pop, SoftPress, useTravel } from './motion';

function painPose(level: number | null): LunaPose {
  if (level === null) return 'neutral';
  if (level === 0) return 'relieved';
  if (level <= 3) return 'period';
  if (level <= 6) return 'concerned';
  if (level <= 8) return 'exhausted';
  return 'teary';
}

function Face({ level }: { level: number | null }) {
  const c = useColors();
  return (
    <View style={[c.depth.bead, { borderRadius: 40 }]}>
      <Svg width={80} height={80} viewBox="0 0 80 80">
        {[26, 54].map((cx) => (
          <Ellipse key={cx} cx={cx} cy="35" rx="2.8" ry="4" fill={c.beadInk} />
        ))}
        {[19, 61].map((cx) => (
          <Ellipse key={cx} cx={cx} cy="45" rx="6" ry="3" fill={c.arcPink} opacity=".6" />
        ))}
        <Path
          d={'M32 52 Q40 ' + (62 - (level ?? 5) * 2) + ' 48 52'}
          stroke={c.beadInk}
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}

function Glide({ value, select }: { value: number | null; select: (n: number) => void }) {
  const c = useColors();
  const [width, measure] = useState(0);
  const [held, hold] = useState(false);
  const [ratio, move] = useState(0);
  const release = useTravel(held ? 1.12 : 1);
  const travel = Math.max(1, width - 34);
  const offset = (held ? ratio : (value ?? 0) / 10) * travel;
  function track(e: GestureResponderEvent) {
    const x = Math.max(0, Math.min(1, (e.nativeEvent.locationX - 17) / travel));
    move(x);
    select(Math.round(x * 10));
  }
  const step = (by: number) => select(Math.max(0, Math.min(10, (value ?? 0) + by)));
  return (
    <View style={{ gap: 4 }}>
      <View style={s.line}>
        <SoftPress
          role="button"
          accessibilityLabel="Decrease pain"
          onPress={() => step(-1)}
          style={[s.step, c.depth.control]}
        >
          <Minus color={c.accentStrong} />
        </SoftPress>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Pain"
          accessibilityValue={{
            min: 0,
            max: 10,
            now: value ?? 0,
            text: value === null ? 'Not logged' : value + ' out of 10',
          }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
          onLayout={(e) => measure(e.nativeEvent.layout.width)}
          style={{ height: 56, flex: 1, touchAction: 'none', justifyContent: 'center' }}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => {
            hold(true);
            track(e);
          }}
          onResponderMove={track}
          onResponderRelease={() => hold(false)}
          onResponderTerminate={() => hold(false)}
        >
          <View pointerEvents="none" style={[c.depth.inset, { height: 16, borderRadius: 10 }]}>
            {value !== null && <View style={[c.depth.fill, { height: 16, borderRadius: 10, width: offset + 17 }]} />}
          </View>
          <Animated.View
            pointerEvents="none"
            style={[
              c.depth.bead,
              {
                position: 'absolute',
                width: 34,
                height: 34,
                borderRadius: 17,
                left: offset,
                transform: [{ scale: release }],
              },
            ]}
          />
        </View>
        <SoftPress
          role="button"
          accessibilityLabel="Increase pain"
          onPress={() => step(1)}
          style={[s.step, c.depth.control]}
        >
          <Plus color={c.accentStrong} />
        </SoftPress>
      </View>
      <View style={s.line}>
        <Text style={[type.footnote, { color: c.muted }]}>0 · No pain</Text>
        <Text style={[type.footnote, { color: c.muted }]}>10 · Worst pain</Text>
      </View>
    </View>
  );
}

export function PainInput({
  n,
  choose,
  disabled = false,
}: {
  n: number | null;
  choose: (n: number) => void;
  disabled?: boolean;
}) {
  const { prefs } = usePersonal();
  const c = useColors();
  return (
    <View style={{ gap: 16 }}>
      <View style={[s.line, { justifyContent: 'center', gap: 18 }]}>
        <Luna pose={painPose(n)} size={100} fallback={<Face level={n} />} />
        <View accessibilityLiveRegion="polite">
          <Text style={[type.display, { color: c.text, fontVariant: ['tabular-nums'] }]}>{n ?? '–'} / 10</Text>
          <Text style={[type.callout, { color: c.muted }]}>{n === null ? 'Not logged' : painWord(n)}</Text>
        </View>
      </View>
      <View pointerEvents={disabled ? 'none' : 'auto'}>
        {prefs.tap ? (
          <View style={s.grid}>
            {Array.from({ length: 11 }, (_, i) => (
              <SoftPress
                key={i}
                role="button"
                accessibilityState={{ selected: i === n }}
                onPress={() => choose(i)}
                style={[s.number, i === n ? c.depth.action : c.depth.control]}
              >
                <Text style={[type.headline, { color: i === n ? c.onPrimary : c.text }]}>{i}</Text>
              </SoftPress>
            ))}
          </View>
        ) : (
          <Glide value={n} select={choose} />
        )}
      </View>
    </View>
  );
}

export function PainCheck({
  date,
  close,
  saved,
}: {
  date: string;
  close: () => void;
  saved: (queued: boolean, recorded: boolean) => void;
}) {
  const c = useColors();
  const { feedback } = usePersonal();
  const [draft, choose] = useState<number>();
  const { data } = useDailyLog(date);
  const n = draft ?? data?.pain ?? null;
  const save = useSaveDailyLog();
  const journal = useJournal();
  const zone = useProfile(false).data!.timezone;
  const saving = save.isPending || journal.busy;
  const position = useTravel(0, 1);
  const insets = useSafeAreaInsets();
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!saving) close();
        return true;
      });
      return () => sub.remove();
    }, [close, saving]),
  );
  function submit() {
    if (n === null || saving) return;
    save.mutate(
      {
        date,
        painOnly: true,
        log: { flow: null, symptoms: [], note: '', ...data, pain: n },
      },
      {
        onSuccess: async (result) => {
          const recorded = await journal.add({ score: n }, zone).catch(() => false);
          feedback();
          saved(result.queued, recorded);
        },
      },
    );
  }
  return (
    <View
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        {
          justifyContent: 'flex-end',
          paddingTop: insets.top + 12,
          backgroundColor: '#15121F61',
        },
      ]}
    >
      <Pressable style={StyleSheet.absoluteFill} accessible={false} disabled={saving} onPress={close} />
      <Animated.View
        style={[s.panel, c.depth.raised, { transform: [{ translateY: Animated.multiply(position, 110) }] }]}
      >
        <ScrollView bounces={false} contentContainerStyle={{ gap: 20, padding: 23 }}>
          <Text style={[type.footnote, { color: c.muted }]}>Today · Pain check-in</Text>
          <View style={s.line}>
            <Text role="heading" style={[type.title, { flex: 1, color: c.text }]}>
              How much pain today?
            </Text>
            <SoftPress
              role="button"
              accessibilityLabel="Close check-in"
              disabled={saving}
              onPress={close}
              style={[s.step, c.depth.control]}
            >
              <X size={20} color={c.muted} />
            </SoftPress>
          </View>
          <PainInput n={n} choose={choose} disabled={saving} />
          {save.isError && (
            <Text role="alert" style={[type.callout, { color: c.error }]}>
              {saveErrorMessage(save.error)}
            </Text>
          )}
          <Text style={[type.footnote, { color: c.muted }]}>
            Updates your synced daily score and adds a private check-in. Use Pain journal for phone-only entries.
          </Text>
          <Button label="Save pain level" disabled={n === null} busy={saving} onPress={submit} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

export function PainReceipt() {
  const c = useColors();

  return (
    <View
      pointerEvents="none"
      style={[
        s.line,
        c.depth.raised,
        {
          position: 'absolute',
          bottom: 14,
          alignSelf: 'center',
          paddingHorizontal: 18,
          paddingVertical: 12,
          borderRadius: 24,
        },
      ]}
      accessibilityLiveRegion="polite"
    >
      <Pop>
        <Check size={18} color={c.accentStrong} />
      </Pop>
      <Text style={[type.callout, { color: c.text, flexShrink: 1 }]}>Pain level saved</Text>
    </View>
  );
}

const s = StyleSheet.create({
  panel: {
    maxHeight: '100%',
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  step: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  number: {
    width: '20%',
    flexGrow: 1,
    minHeight: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
