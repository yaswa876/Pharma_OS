import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { formatNumber } from '../utils/formatting';

export const MetricCard = ({ label, value, change, trend = 'up', icon = 'analytics', onPress }) => {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.85}
    >
      <View style={styles.topRow}>
        <View style={styles.iconContainer}>
          <Ionicons name={icon} size={18} color={colors.primary} />
        </View>
        {change && (
          <View style={styles.trendBadge}>
            <Ionicons
              name={trend === 'up' ? 'trending-up' : 'trending-down'}
              size={12}
              color={colors.success}
            />
            <Text style={styles.trendText}>{change}</Text>
          </View>
        )}
      </View>

      <Text style={styles.value}>{formatNumber(value)}</Text>
      <Text style={styles.label}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowSubtle,
    minWidth: 140,
    flex: 1,
    marginHorizontal: 4,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  iconContainer: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.successLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  trendText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.success,
    fontWeight: '700',
    marginLeft: 2,
  },
  value: {
    ...typography.h2,
    color: colors.textPrimary,
    lineHeight: 28,
  },
  label: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
});

export default MetricCard;
