import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../services/authService';
import { API_BASE_URL } from '../../services/api';

const ROLES = [
  'Researcher',
  'Clinical Researcher',
  'Pharmaceutical Analyst',
  'Biotechnology Professional',
];

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, updateProfile } = useAuthStore();

  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.preferences?.notifications_enabled !== false
  );
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Edit Profile Modal
  const [editModal, setEditModal] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [editRole, setEditRole] = useState(user?.role || ROLES[0]);
  const [savingProfile, setSavingProfile] = useState(false);

  // Change Password Modal
  const [pwModal, setPwModal] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const handleToggleNotifications = async (val) => {
    setNotificationsEnabled(val);
    await updateProfile({ preferences: { notifications_enabled: val } });
  };

  const handleSaveProfile = async () => {
    if (!editName.trim() || editName.trim().length < 2) {
      setErrorMessage('Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    setErrorMessage('');
    const res = await updateProfile({ name: editName.trim(), role: editRole });
    setSavingProfile(false);
    if (res.success) {
      setEditModal(false);
      setStatusMessage('Profile updated and synchronized across your devices.');
      setTimeout(() => setStatusMessage(''), 3500);
    } else {
      setErrorMessage(res.error || 'Failed to update profile.');
    }
  };

  const handleChangePassword = async () => {
    if (!currentPw || newPw.length < 8) {
      setErrorMessage('Enter current password and a new password (min 8 characters).');
      return;
    }
    setSavingPw(true);
    setErrorMessage('');
    try {
      const res = await authService.changePassword(currentPw, newPw);
      setPwModal(false);
      setCurrentPw('');
      setNewPw('');
      setStatusMessage(res.message || 'Password changed successfully.');
      setTimeout(() => setStatusMessage(''), 4000);
    } catch (err) {
      setErrorMessage(err?.response?.data?.detail || 'Failed to change password.');
    } finally {
      setSavingPw(false);
    }
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .filter(Boolean)
        .map((n) => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'U';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Profile Card Header */}
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>

          <Text style={styles.userName}>{user?.name || 'Signed-In User'}</Text>
          <Text style={styles.userEmail}>{user?.email || ''}</Text>

          <View style={styles.roleBadge}>
            <Ionicons name="shield-checkmark" size={13} color={colors.primaryDark} style={{ marginRight: 5 }} />
            <Text style={styles.roleText}>{user?.role || 'Researcher'}</Text>
          </View>
        </View>

        {statusMessage ? (
          <View style={styles.statusBanner}>
            <Ionicons name="checkmark-circle" size={16} color={colors.success} />
            <Text style={styles.statusText}>{statusMessage}</Text>
          </View>
        ) : null}

        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={colors.error} />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {/* Workspace Shortcuts */}
        <Text style={styles.sectionHeader}>WORKSPACE SHORTCUTS</Text>
        <View style={styles.menuGroup}>
          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/saved')} activeOpacity={0.7}>
            <View style={[styles.menuIcon, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="bookmark-outline" size={18} color={colors.primaryDark} />
            </View>
            <Text style={styles.menuTitle}>Saved Items</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/reports')} activeOpacity={0.7}>
            <View style={[styles.menuIcon, { backgroundColor: colors.successLight }]}>
              <Ionicons name="document-text-outline" size={18} color={colors.success} />
            </View>
            <Text style={styles.menuTitle}>Report History & Exports</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/stratification')} activeOpacity={0.7}>
            <View style={[styles.menuIcon, { backgroundColor: colors.secondaryBackground }]}>
              <Ionicons name="people-outline" size={18} color={colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Patient Cohort Stratification</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Account Security & Multi-Device Sessions */}
        <Text style={styles.sectionHeader}>ACCOUNT & MULTI-DEVICE SECURITY</Text>
        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/sessions')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="phone-portrait-outline" size={18} color={colors.primaryDark} />
            </View>
            <Text style={styles.menuTitle}>Active Sessions</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              setEditName(user?.name || '');
              setEditRole(user?.role || ROLES[0]);
              setErrorMessage('');
              setEditModal(true);
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.secondaryBackground }]}>
              <Ionicons name="person-circle-outline" size={18} color={colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Edit Profile</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              setCurrentPw('');
              setNewPw('');
              setErrorMessage('');
              setPwModal(true);
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.secondaryBackground }]}>
              <Ionicons name="key-outline" size={18} color={colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Change Password</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.menuItem}>
            <View style={[styles.menuIcon, { backgroundColor: colors.warningLight }]}>
              <Ionicons name="notifications-outline" size={18} color={colors.warning} />
            </View>
            <Text style={styles.menuTitle}>Regulatory Alerts</Text>
            <Switch
              value={notificationsEnabled}
              onValueChange={handleToggleNotifications}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.white}
            />
          </View>
        </View>

        {/* System Information */}
        <Text style={styles.sectionHeader}>SYSTEM CONNECTION</Text>
        <View style={styles.menuGroup}>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Backend API</Text>
            <Text style={styles.infoVal} numberOfLines={1}>{API_BASE_URL}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Cross-Device Sync</Text>
            <Text style={styles.infoVal}>Real-Time WebSocket Active</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Platform Version</Text>
            <Text style={styles.infoVal}>v2.0.0</Text>
          </View>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={20} color={colors.error} style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <View style={{ height: 90 }} />
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editModal} transparent animationType="fade" onRequestClose={() => setEditModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <Text style={styles.modalLabel}>Full Name</Text>
            <TextInput
              style={styles.modalInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="Your full name"
              placeholderTextColor={colors.textMuted}
            />
            <Text style={styles.modalLabel}>Professional Role</Text>
            <View style={styles.roleList}>
              {ROLES.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleOption, editRole === r && styles.roleOptionActive]}
                  onPress={() => setEditRole(r)}
                >
                  <Text style={[styles.roleOptionText, editRole === r && styles.roleOptionTextActive]}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleSaveProfile} disabled={savingProfile}>
              {savingProfile ? <ActivityIndicator color={colors.white} /> : <Text style={styles.modalPrimaryText}>Save Changes</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setEditModal(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={pwModal} transparent animationType="fade" onRequestClose={() => setPwModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Change Password</Text>
            <Text style={styles.modalLabel}>Current Password</Text>
            <TextInput
              style={styles.modalInput}
              value={currentPw}
              onChangeText={setCurrentPw}
              placeholder="Current password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
            />
            <Text style={styles.modalLabel}>New Password (min 8 characters)</Text>
            <TextInput
              style={styles.modalInput}
              value={newPw}
              onChangeText={setNewPw}
              placeholder="New password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
            />
            <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleChangePassword} disabled={savingPw}>
              {savingPw ? <ActivityIndicator color={colors.white} /> : <Text style={styles.modalPrimaryText}>Update Password</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setPwModal(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  profileCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusLarge,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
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
    borderWidth: 1,
    borderColor: colors.secondary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 10,
  },
  roleText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.successLight,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.md,
  },
  statusText: {
    ...typography.bodySmall,
    color: colors.primaryDark,
    marginLeft: 8,
    flex: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.errorLight,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.md,
  },
  errorText: {
    ...typography.bodySmall,
    color: colors.error,
    marginLeft: 8,
    flex: 1,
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
    borderColor: colors.border,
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
    maxWidth: 200,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.errorLight,
    borderWidth: 1,
    borderColor: '#EBCACA',
    borderRadius: spacing.radiusMedium,
    paddingVertical: 14,
    marginTop: spacing.lg,
  },
  logoutText: {
    ...typography.button,
    color: colors.error,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(37,56,44,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: spacing.radiusLarge,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '800',
    marginBottom: spacing.md,
  },
  modalLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: spacing.radiusSmall,
    paddingHorizontal: 12,
    height: 46,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  roleList: {
    marginBottom: spacing.md,
  },
  roleOption: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 6,
    backgroundColor: colors.background,
  },
  roleOptionActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  roleOptionText: {
    ...typography.bodySmall,
    color: colors.textPrimary,
  },
  roleOptionTextActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  modalPrimaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: spacing.radiusMedium,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalPrimaryText: {
    ...typography.button,
    color: colors.white,
    fontWeight: '700',
  },
  modalCancelBtn: {
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
});
