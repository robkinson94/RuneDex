import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useTheme, type ThemeColours } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface TabIconProps {
  focused: boolean;
  size: number;
}

// Icon colour comes from theme tokens rather than the navigator's tint, which is typed as a
// platform ColorValue that Ionicons does not accept.
function tabIcon(name: IoniconName, colours: ThemeColours) {
  return function TabIcon({ focused, size }: TabIconProps) {
    return (
      <Ionicons name={name} size={size} color={focused ? colours.accent : colours.textSecondary} />
    );
  };
}

export default function TabsLayout() {
  const { colours, typography } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colours.accent,
        tabBarInactiveTintColor: colours.textSecondary,
        tabBarStyle: {
          backgroundColor: colours.surface,
          borderTopColor: colours.accentMuted,
        },
        tabBarLabelStyle: {
          fontFamily: typography.micro.fontFamily,
          fontSize: typography.micro.fontSize,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: tabIcon('home-outline', colours) }}
      />
      <Tabs.Screen
        name="character"
        options={{ title: 'Character', tabBarIcon: tabIcon('person-outline', colours) }}
      />
      <Tabs.Screen
        name="dex"
        options={{ title: 'Dex', tabBarIcon: tabIcon('book-outline', colours) }}
      />
      <Tabs.Screen
        name="progress"
        options={{ title: 'Progress', tabBarIcon: tabIcon('trending-up-outline', colours) }}
      />
      <Tabs.Screen
        name="companion"
        options={{ title: 'Companion', tabBarIcon: tabIcon('chatbubbles-outline', colours) }}
      />
    </Tabs>
  );
}
