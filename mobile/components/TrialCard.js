import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';

export const TrialCard = ({ trial, onPress, onSave, isSaved = false }) => {
  const isRecruiting = (trial.status || '').toUpperCase().includes('RECRUITING');

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.88}
    >
      <View style={styles.topRow}>
        <View style={styles.nctBadge}>
          <Text style={styles.nctText}>{trial.nct_id}</Text>
        </View>
        <View style={[styles.statusBadge, isRecruiting ? styles.statusRecruiting : styles.statusCompleted]}>
          <Text style={[styles.statusText, isRecruiting ? styles.textRecruiting : styles.textCompleted]}>
            {trial.status || 'Active'}
          </Text>
        </View>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {trial.title}
      </Text>

      <View style={styles.metaRow}>
        <View style={styles.phaseBadge}>
          <Text style={styles.phaseText}>{trial.phase || 'Phase 2'}</Text>
        </View>
        <Text style={styles.condition} numberOfLines={1}>
          {trial.condition || 'Oncology'}
        </Text>
      </View>

      <View style={styles.footerRow}>
        <View style={styles.sponsorContainer}>
          <Ionicons name="business-outline" size={13} color={colors.textSecondary} />
          <Text style={styles.sponsorText} numberOfLines={1}>
            {trial.sponsor || 'Academic / NIH Sponsor'}
          </Text>
        </View>

        <View style={styles.actionRow}>
          {onSave && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation?.();
                onSave(trial);
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={isSaved ? colors.primary : colors.textSecondary}
              />
            </TouchableOpacity>
          )}
          <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} style={{ marginLeft: 6 }} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginHorizontal: spacing.base,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  nctBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  nctText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusRecruiting: {
    backgroundColor: colors.successLight,
  },
  statusCompleted: {
    backgroundColor: '#EEF2F6',
  },
  statusText: {
    ...typography.caption,
    fontWeight: '700',
  },
  textRecruiting: {
    color: colors.success,
  },
  textCompleted: {
    color: colors.textSecondary,
  },
  title: {
    ...typography.bodyLarge,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 22,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  phaseBadge: {
    backgroundColor: colors.badgeBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    marginRight: 8,
  },
  phaseText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  condition: {
    flex: 1,
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  sponsorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: spacing.sm,
  },
  sponsorText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

export default TrialCard;
