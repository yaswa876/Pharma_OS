import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, usePathname } from 'expo-router';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { useAppStore } from '../store/appStore';

export const BottomNavigation = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { openQuickAction } = useAppStore();

  const isTabActive = (tabName) => {
    if (tabName === 'home') return pathname === '/(tabs)' || pathname === '/(tabs)/' || pathname === '/';
    if (tabName === 'search') return pathname.includes('/search');
    if (tabName === 'analytics') return pathname.includes('/analytics');
    if (tabName === 'profile') return pathname.includes('/profile');
    return false;
  };

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={styles.bar}>
        {/* Tab 1: Home */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => router.push('/(tabs)')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={isTabActive('home') ? 'home' : 'home-outline'}
            size={22}
            color={isTabActive('home') ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.tabLabel, isTabActive('home') && styles.activeTabLabel]}>
            Home
          </Text>
        </TouchableOpacity>

        {/* Tab 2: Search */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => router.push('/(tabs)/search')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={isTabActive('search') ? 'search' : 'search-outline'}
            size={22}
            color={isTabActive('search') ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.tabLabel, isTabActive('search') && styles.activeTabLabel]}>
            Search
          </Text>
        </TouchableOpacity>

        {/* Tab 3: Center Add (+) */}
        <View style={styles.centerContainer}>
          <TouchableOpacity
            style={styles.addButton}
            onPress={openQuickAction}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={28} color={colors.white} />
          </TouchableOpacity>
        </View>

        {/* Tab 4: Analytics */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => router.push('/(tabs)/analytics')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={isTabActive('analytics') ? 'pie-chart' : 'pie-chart-outline'}
            size={22}
            color={isTabActive('analytics') ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.tabLabel, isTabActive('analytics') && styles.activeTabLabel]}>
            Analytics
          </Text>
        </TouchableOpacity>

        {/* Tab 5: Profile */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => router.push('/(tabs)/profile')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={isTabActive('profile') ? 'person' : 'person-outline'}
            size={22}
            color={isTabActive('profile') ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.tabLabel, isTabActive('profile') && styles.activeTabLabel]}>
            Profile
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: 'transparent',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  bar: {
    flexDirection: 'row',
    height: 68,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingHorizontal: spacing.sm,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'space-around',
    ...spacing.shadowFloating,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingVertical: 4,
  },
  tabLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  activeTabLabel: {
    color: colors.primary,
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -24,
    ...spacing.shadowFloating,
    borderWidth: 3,
    borderColor: colors.card,
  },
});

export default BottomNavigation;
