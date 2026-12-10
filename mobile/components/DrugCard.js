import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { truncateText } from '../utils/formatting';

export const DrugCard = ({ drug, onPress, onSave, isSaved = false }) => {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.88}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleContainer}>
          <Text style={styles.drugName}>{drug.name}</Text>
          {drug.brand_name && (
            <Text style={styles.brandName}>({drug.brand_name})</Text>
          )}
        </View>
        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>{drug.approval_status || 'Approved'}</Text>
        </View>
      </View>

      <Text style={styles.genericName}>
        {drug.generic_name || drug.drug_class || 'Small Molecule Inhibitor'}
      </Text>

      {drug.indication && (
        <Text style={styles.indication} numberOfLines={2}>
          <Text style={styles.label}>Indication: </Text>
          {drug.indication}
        </Text>
      )}

      <View style={styles.footerRow}>
        <View style={styles.metaBadge}>
          <Ionicons name="flask-outline" size={13} color={colors.primary} />
          <Text style={styles.metaText}>
            {drug.molecular_formula || (drug.molecular_weight ? `${drug.molecular_weight} Da` : 'Targeted')}
          </Text>
        </View>

        <View style={styles.actionRow}>
          {onSave && (
            <TouchableOpacity
              style={styles.saveButton}
              onPress={(e) => {
                e.stopPropagation?.();
                onSave(drug);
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    paddingRight: spacing.sm,
  },
  drugName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  brandName: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
    marginLeft: 6,
  },
  statusBadge: {
    backgroundColor: colors.successLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '700',
  },
  genericName: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2,
    marginBottom: 6,
  },
  indication: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 10,
  },
  label: {
    fontWeight: '600',
    color: colors.textPrimary,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  metaText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
    marginLeft: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveButton: {
    padding: 2,
  },
});

export default DrugCard;
