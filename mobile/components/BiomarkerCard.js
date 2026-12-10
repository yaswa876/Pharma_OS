import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';

export const BiomarkerCard = ({ biomarker, onPress, onSave, isSaved = false }) => {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.88}
    >
      <View style={styles.topRow}>
        <View style={styles.geneContainer}>
          <Text style={styles.geneSymbol}>{biomarker.gene_symbol}</Text>
          <View style={styles.levelBadge}>
            <Text style={styles.levelText}>{biomarker.evidence_level || 'Level 1A'}</Text>
          </View>
        </View>

        <View style={styles.scoreContainer}>
          <Text style={styles.scoreNumber}>{biomarker.score || 95}</Text>
          <Text style={styles.scoreLabel}>/100</Text>
        </View>
      </View>

      <Text style={styles.fullName}>{biomarker.name}</Text>

      {biomarker.associated_disease && (
        <View style={styles.diseaseRow}>
          <Ionicons name="medkit-outline" size={13} color={colors.primary} />
          <Text style={styles.diseaseText} numberOfLines={1}>
            {biomarker.associated_disease}
          </Text>
        </View>
      )}

      {biomarker.clinical_significance && (
        <Text style={styles.significance} numberOfLines={2}>
          {biomarker.clinical_significance}
        </Text>
      )}

      <View style={styles.footerRow}>
        <View style={styles.sourceBadge}>
          <Text style={styles.sourceText}>{biomarker.source || 'ClinVar / OncoKB'}</Text>
        </View>

        <View style={styles.actionRow}>
          {onSave && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation?.();
                onSave(biomarker);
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
    marginBottom: 4,
  },
  geneContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  geneSymbol: {
    ...typography.h3,
    color: colors.primary,
    fontWeight: '700',
    marginRight: 8,
  },
  levelBadge: {
    backgroundColor: colors.successLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  levelText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '700',
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  scoreNumber: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.primary,
  },
  scoreLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 10,
    marginLeft: 1,
  },
  fullName: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '500',
    marginBottom: 6,
  },
  diseaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  diseaseText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginLeft: 4,
    flex: 1,
  },
  significance: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 10,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  sourceBadge: {
    backgroundColor: '#F3F4F8',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sourceText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 10,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

export default BiomarkerCard;
