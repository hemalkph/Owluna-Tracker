import { SoftPress, useTravel } from '@/components/motion';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { CalendarDays, House, Mail, Settings } from 'lucide-react-native';
import { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { type, useColors } from '@/lib/theme';

const tabs = {
  index: { title: 'Home', icon: House },
  calendar: { title: 'Calendar', icon: CalendarDays },
  notes: { title: 'Notes', icon: Mail },
  settings: { title: 'Settings', icon: Settings },
};

function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const step = Math.max(0, width - 14) / state.routes.length;
  const slide = useTravel(state.index);
  return (
    <View style={[styles.dock, { backgroundColor: c.background, paddingBottom: Math.max(12, insets.bottom) }]}>
      <View role="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[styles.rail, c.depth.inset]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            c.depth.action,
            {
              width: step,
              transform: [
                { translateX: Animated.multiply(slide, step) },
                {
                  scaleX: slide.interpolate({
                    inputRange: [0, 0.5, 1, 1.5, 2, 2.5, 3],
                    outputRange: [1, 1.1, 1, 1.1, 1, 1.1, 1],
                    extrapolate: 'clamp',
                  }),
                },
              ],
            },
          ]}
        />
        {state.routes.map((route, i) => {
          const { title, icon: Icon } = tabs[route.name as keyof typeof tabs];
          const selected = i === state.index;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!selected && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <SoftPress
              key={route.key}
              role="tab"
              accessibilityLabel={title}
              accessibilityState={{ selected }}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [styles.tab, pressed && !selected && c.depth.inset]}
            >
              <Icon size={22} strokeWidth={1.8} color={selected ? c.onPrimary : c.muted} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[type.footnote, { color: selected ? c.onPrimary : c.muted }]}
              >
                {title}
              </Text>
            </SoftPress>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.background } }}
    >
      {Object.entries(tabs).map(([name, { title }]) => (
        <Tabs.Screen key={name} name={name} options={{ title }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dock: { paddingHorizontal: 16, paddingTop: 8 },
  rail: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 7,
    borderRadius: 36,
  },
  tab: { flex: 1, minHeight: 54, gap: 2, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  pill: { position: 'absolute', left: 7, top: 7, bottom: 7, borderRadius: 26 },
});
