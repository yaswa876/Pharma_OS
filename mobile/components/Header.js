import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { useAuthStore } from '../store/authStore';

export const Header = ({ title, subtitle, showNotification = true, showProfile = true }) => {
  const router = useRouter();
  const { user } = useAuthStore();
  const displayName = user?.name ? user.name.split(' ')[0] : 'Researcher';

  return (
    <View style={styles.container}>
      <View style={styles.textContainer}>
        <Text style={styles.title}>
          {title || `Good Morning, ${displayName}`}
        </Text>
        <Text style={styles.subtitle}>
          {subtitle || 'AI-Powered Drug Intelligence Platform'}
        </Text>
      </View>
      <View style={styles.actionsContainer}>
        {showNotification && (
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push('/saved')}
            activeOpacity={0.7}
          >
            <Ionicons name="bookmark-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
        )}
        {showProfile && (
          <TouchableOpacity
            style={[styles.iconButton, styles.profileButton]}
            onPress={() => router.push('/(tabs)/profile')}
            activeOpacity={0.7}
          >
            <Ionicons name="person" size={18} color={colors.white} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
  },
  textContainer: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: spacing.sm,
    ...spacing.shadowSubtle,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  profileButton: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
});

export default Header;
