import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { CalendarDays, House, Mail, Settings } from 'lucide-react-native';

import { LiquidTabBar } from '@/components/liquid-tab-bar';
import { useColors } from '@/lib/theme';

const tabs = {
  index: { title: 'Home', icon: House },
  calendar: { title: 'Calendar', icon: CalendarDays },
  notes: { title: 'Notes', icon: Mail },
  settings: { title: 'Settings', icon: Settings },
};

function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const select = (i: number) => {
    const route = state.routes[i];
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (i !== state.index && !event.defaultPrevented) navigateToTab(route.key);
  };
  return (
    <LiquidTabBar
      tabs={state.routes.map((route) => ({ key: route.key, ...tabs[route.name as keyof typeof tabs] }))}
      index={state.index}
      onSelect={select}
      onLongPress={(i) => emitter.emit({ type: 'tabLongPress', target: state.routes[i].key })}
      bottomInset={insets.bottom}
    />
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
