import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { useAuthStore } from '../../store/authStore';
import { API_BASE_URL } from '../../services/api';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [offlineSync, setOfflineSync] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const handleAction = (label) => {
    setStatusMessage(`${label} dialog activated.`);
    setTimeout(() => setStatusMessage(''), 3000);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Profile Card Header */}
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitials}>
              {user?.name ? user.name.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase() : 'DR'}
            </Text>
          </View>

          <Text style={styles.userName}>{user?.name || 'Dr. Elena Vance'}</Text>
          <Text style={styles.userEmail}>{user?.email || 'researcher@pharmaos.ai'}</Text>

          <View style={styles.roleBadge}>
            <Ionicons name="shield-checkmark" size={13} color={colors.primary} style={{ marginRight: 4 }} />
            <Text style={styles.roleText}>{user?.role || 'Clinical Researcher'}</Text>
          </View>
        </View>

        {statusMessage !== '' && (
          <View style={styles.statusBanner}>
            <Ionicons name="information-circle" size={16} color={colors.primary} />
            <Text style={styles.statusText}>{statusMessage}</Text>
          </View>
        )}

        {/* Intelligence Workspace Navigation */}
        <Text style={styles.sectionHeader}>WORKSPACE SHORTCUTS</Text>
        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/saved')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="bookmark-outline" size={18} color={colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Saved Items</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/reports')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.successLight }]}>
              <Ionicons name="document-text-outline" size={18} color={colors.success} />
            </View>
            <Text style={styles.menuTitle}>Report History & Exports</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/stratification')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: '#F3EFFF' }]}>
              <Ionicons name="people-outline" size={18} color={colors.secondary} />
            </View>
            <Text style={styles.menuTitle}>Patient Cohort Stratification</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Settings & Preferences */}
        <Text style={styles.sectionHeader}>PREFERENCES & SECURITY</Text>
        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => handleAction('Edit Profile')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="person-circle-outline" size={18} color={colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Edit Profile</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => handleAction('Change Security Password')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="key-outline" size={18} color={colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Change Password</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.menuItem}>
            <View style={[styles.menuIcon, { backgroundColor: colors.warningLight }]}>
              <Ionicons name="notifications-outline" size={18} color={colors.warning} />
            </View>
            <Text style={styles.menuTitle}>Regulatory Alerts & Notifications</Text>
            <Switch
              value={notificationsEnabled}
              onValueChange={setNotificationsEnabled}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.white}
            />
          </View>
        </View>

        {/* Backend & Environment Health */}
        <Text style={styles.sectionHeader}>SYSTEM INFORMATION</Text>
        <View style={styles.menuGroup}>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Backend API Endpoint</Text>
            <Text style={styles.infoVal} numberOfLines={1}>{API_BASE_URL}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>AI Knowledge Engine</Text>
            <Text style={styles.infoVal}>OpenAI GPT-4o & NLM Indexed</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Platform Version</Text>
            <Text style={styles.infoVal}>v1.0.0 (Production Release)</Text>
          </View>
        </View>

        {/* Logout */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogout}
          activeOpacity={0.85}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.error} style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Sign Out from PharmaOS</Text>
        </TouchableOpacity>

        <View style={{ height: 80 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
  },
  profileCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusLarge,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
    marginBottom: spacing.base,
  },
  avatarCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
    ...spacing.shadowFloating,
  },
  avatarInitials: {
    ...typography.h1,
    color: colors.white,
    fontWeight: '800',
  },
  userName: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  userEmail: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 10,
  },
  roleText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.md,
  },
  statusText: {
    ...typography.bodySmall,
    color: colors.primary,
    marginLeft: 6,
  },
  sectionHeader: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    marginLeft: 4,
  },
  menuGroup: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowSubtle,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  menuTitle: {
    flex: 1,
    ...typography.bodyMedium,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  infoKey: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  infoVal: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontWeight: '600',
    maxWidth: 180,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.errorLight,
    borderRadius: spacing.radiusMedium,
    paddingVertical: 14,
    marginTop: spacing.lg,
  },
  logoutText: {
    ...typography.button,
    color: colors.error,
    fontWeight: '700',
  },
});
