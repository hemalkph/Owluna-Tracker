import { SoftPress } from '@/components/motion';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { CalendarDays, House, Mail, Settings } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { type, useColors } from '@/lib/theme';

const tabs = {
  index: { title: 'Home', icon: House },
  calendar: { title: 'Calendar', icon: CalendarDays },
  notes: { title: 'Notes', icon: Mail },
  settings: { title: 'Settings', icon: Settings },
};

function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const c = useColors();
  return (
    <View style={[styles.dock, { backgroundColor: c.background, paddingBottom: Math.max(12, insets.bottom) }]}>
      <View role="tablist" style={[styles.rail, c.depth.inset]}>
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
              style={({ pressed }) => [
                styles.tab,
                selected ? [styles.active, c.depth.action] : pressed ? c.depth.inset : c.depth.control,
              ]}
            >
              <Icon size={22} strokeWidth={1.8} color={selected ? c.onPrimary : c.muted} />
              {selected && <Text style={[type.callout, { color: c.onPrimary, flexShrink: 1 }]}>{title}</Text>}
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
  tab: { minWidth: 48, minHeight: 46, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  active: { flexDirection: 'row', paddingHorizontal: 15, paddingVertical: 8, gap: 7, maxWidth: '44%' },
});
