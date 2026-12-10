import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TouchableWithoutFeedback } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { useAppStore } from '../store/appStore';

export const QuickActionModal = () => {
  const router = useRouter();
  const { isQuickActionOpen, closeQuickAction } = useAppStore();

  const actions = [
    {
      title: 'Search Drug',
      desc: 'Formulations & mechanism',
      icon: 'medical',
      color: '#6C4DFF',
      route: '/drugs',
    },
    {
      title: 'Explore Trials',
      desc: 'Phase I-IV active studies',
      icon: 'git-network',
      color: '#20B879',
      route: '/trials',
    },
    {
      title: 'Analyze Molecule',
      desc: '2D/3D SMILES & Lipinski',
      icon: 'flask',
      color: '#FFB547',
      route: '/molecule',
    },
    {
      title: 'Find Biomarker',
      desc: 'Gene variants & evidence',
      icon: 'finger-print',
      color: '#F05268',
      route: '/biomarkers',
    },
    {
      title: 'Cohort Stratifier',
      desc: 'Patient subgroup models',
      icon: 'people',
      color: '#9B7BFF',
      route: '/stratification',
    },
    {
      title: 'Ask AI Assistant',
      desc: 'Intelligent literature synthesis',
      icon: 'chatbubbles',
      color: '#3B82F6',
      route: '/assistant',
    },
  ];

  const handleAction = (route) => {
    closeQuickAction();
    setTimeout(() => {
      router.push(route);
    }, 150);
  };

  return (
    <Modal
      visible={isQuickActionOpen}
      transparent
      animationType="fade"
      onRequestClose={closeQuickAction}
    >
      <TouchableWithoutFeedback onPress={closeQuickAction}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.sheet}>
              <View style={styles.handle} />
              <View style={styles.header}>
                <Text style={styles.title}>Research Quick Actions</Text>
                <TouchableOpacity onPress={closeQuickAction} style={styles.closeBtn}>
                  <Ionicons name="close" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.grid}>
                {actions.map((item, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.actionCard}
                    onPress={() => handleAction(item.route)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.actionIcon, { backgroundColor: item.color + '18' }]}>
                      <Ionicons name={item.icon} size={22} color={item.color} />
                    </View>
                    <Text style={styles.actionTitle}>{item.title}</Text>
                    <Text style={styles.actionDesc} numberOfLines={1}>{item.desc}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(23, 21, 43, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xxl,
    paddingTop: spacing.md,
    ...spacing.shadowFloating,
  },
  handle: {
    width: 44,
    height: 5,
    backgroundColor: colors.border,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.base,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    width: '48%',
    backgroundColor: colors.background,
    borderRadius: spacing.radiusMedium,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  actionDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
});

export default QuickActionModal;
