import { Tabs } from 'expo-router';
import { House } from 'lucide-react-native';

import { useColors } from '@/lib/theme';

// Calendar, Notes and Settings join Home in Tasks 6 and 7.
export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accentStrong,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border },
        tabBarLabelStyle: { fontFamily: 'NunitoSans_600SemiBold' },
        sceneStyle: { backgroundColor: c.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
    </Tabs>
  );
}
