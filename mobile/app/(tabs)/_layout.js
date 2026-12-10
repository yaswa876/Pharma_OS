import React from 'react';
import { Tabs } from 'expo-router';
import { BottomNavigation } from '../../components/BottomNavigation';
import { colors } from '../../theme/colors';

export default function TabLayout() {
  return (
    <Tabs
      tabBar={() => <BottomNavigation />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
        sceneContainerStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="analytics" options={{ title: 'Analytics' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
