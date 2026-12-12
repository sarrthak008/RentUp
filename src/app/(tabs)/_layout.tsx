import { Tabs } from 'expo-router';
import { ClipboardList, Ellipsis, House, Package, Users, type LucideIcon } from 'lucide-react-native';
import { Platform, type ColorValue } from 'react-native';

import { fontSize } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

function tabIcon(Icon: LucideIcon) {
  const TabBarIcon = ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Icon size={24} color={String(color)} strokeWidth={focused ? 2.4 : 2} />
  );
  TabBarIcon.displayName = 'TabBarIcon';
  return TabBarIcon;
}

export default function TabsLayout() {
  const { colors } = useAppTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.divider,
          borderTopWidth: 0.5,
          height: Platform.OS === 'ios' ? 88 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 28 : 8,
        },
        tabBarLabelStyle: {
          fontSize: fontSize.tiny + 1,
          fontWeight: '600',
          letterSpacing: -0.1,
        },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon(House) }} />
      <Tabs.Screen name="inventory" options={{ title: 'Inventory', tabBarIcon: tabIcon(Package) }} />
      <Tabs.Screen name="rentals" options={{ title: 'Rentals', tabBarIcon: tabIcon(ClipboardList) }} />
      <Tabs.Screen name="customers" options={{ title: 'Customers', tabBarIcon: tabIcon(Users) }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: tabIcon(Ellipsis) }} />
    </Tabs>
  );
}
