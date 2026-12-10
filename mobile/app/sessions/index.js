import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { authService } from '../../services/authService';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';

export default function ActiveSessionsScreen() {
  const router = useRouter();
  const { logout } = useAuthStore();
  const { syncVersion } = useAppStore();

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadSessions = useCallback(async () => {
    setError('');
    try {
      const data = await authService.getSessions();
      setSessions(data || []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Unable to load active sessions.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions, syncVersion]);

  const handleTerminateOne = async (session) => {
    setBusyId(session.id);
    setFeedback('');
    setError('');
    try {
      await authService.terminateSession(session.id);
      if (session.is_current) {
        await logout();
        router.replace('/login');
        return;
      }
      setFeedback(`Signed out "${session.device_name}".`);
      await loadSessions();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to terminate session.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTerminateAllOthers = async () => {
    setBusyId('all');
    setFeedback('');
    setError('');
    try {
      const res = await authService.terminateOtherSessions();
      setFeedback(res.message || 'Other sessions terminated.');
      await loadSessions();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to terminate other sessions.');
    } finally {
      setBusyId(null);
    }
  };

  const otherCount = sessions.filter((s) => !s.is_current).length;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadSessions();
            }}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.infoCard}>
          <Ionicons name="shield-checkmark-outline" size={22} color={colors.primaryDark} />
          <Text style={styles.infoText}>
            Manage every Android, iOS, and Desktop Web device currently signed in to your PharmaOS account.
          </Text>
        </View>

        {feedback ? (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={styles.successText}>{feedback}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={colors.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {otherCount > 0 ? (
          <TouchableOpacity
            style={styles.terminateAllBtn}
            onPress={handleTerminateAllOthers}
            disabled={busyId !== null}
          >
            {busyId === 'all' ? (
              <ActivityIndicator color={colors.error} />
            ) : (
              <>
                <Ionicons name="log-out-outline" size={18} color={colors.error} style={{ marginRight: 8 }} />
                <Text style={styles.terminateAllText}>
                  Terminate All Other Sessions ({otherCount})
                </Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : sessions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No active sessions found.</Text>
          </View>
        ) : (
          sessions.map((s) => (
            <View key={s.id} style={[styles.sessionCard, s.is_current && styles.currentCard]}>
              <View style={styles.sessionTop}>
                <View style={styles.deviceIcon}>
                  <Ionicons
                    name={s.platform === 'android' || s.platform === 'ios' ? 'phone-portrait-outline' : 'desktop-outline'}
                    size={22}
                    color={colors.primaryDark}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.deviceName}>{s.device_name}</Text>
                    {s.is_current ? (
                      <View style={styles.currentBadge}>
                        <Text style={styles.currentBadgeText}>This Device</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.metaText}>
                    Platform: {String(s.platform || 'unknown').toUpperCase()} • IP: {s.ip_address || 'N/A'}
                  </Text>
                  <Text style={styles.metaText}>
                    Last active: {s.last_active_at ? new Date(s.last_active_at).toLocaleString() : 'Just now'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.revokeBtn}
                onPress={() => handleTerminateOne(s)}
                disabled={busyId !== null}
              >
                {busyId === s.id ? (
                  <ActivityIndicator size="small" color={colors.error} />
                ) : (
                  <Text style={styles.revokeText}>
                    {s.is_current ? 'Sign Out This Device' : 'Terminate Session'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          ))
        )}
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
    padding: spacing.base,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.secondary,
    padding: spacing.md,
    borderRadius: spacing.radiusMedium,
    marginBottom: spacing.md,
  },
  infoText: {
    ...typography.bodySmall,
    color: colors.primaryDark,
    marginLeft: 10,
    flex: 1,
    lineHeight: 19,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.successLight,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.md,
  },
  successText: {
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
  terminateAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.errorLight,
    borderWidth: 1,
    borderColor: '#EBCACA',
    borderRadius: spacing.radiusMedium,
    paddingVertical: 12,
    marginBottom: spacing.md,
  },
  terminateAllText: {
    ...typography.bodySmall,
    color: colors.error,
    fontWeight: '700',
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyCard: {
    backgroundColor: colors.card,
    padding: spacing.xl,
    borderRadius: spacing.radiusMedium,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
  },
  sessionCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...spacing.shadowSubtle,
  },
  currentCard: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  deviceIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.secondaryBackground,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  deviceName: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
    marginRight: 8,
  },
  currentBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  currentBadgeText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  revokeBtn: {
    marginTop: spacing.md,
    paddingVertical: 10,
    borderRadius: spacing.radiusSmall,
    backgroundColor: colors.secondaryBackground,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  revokeText: {
    ...typography.caption,
    color: colors.error,
    fontWeight: '700',
  },
});

