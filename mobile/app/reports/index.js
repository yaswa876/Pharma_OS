import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { reportService } from '../../services/reportService';
import { API_BASE_URL } from '../../services/api';
import { formatDate } from '../../utils/formatting';
import { useAppStore } from '../../store/appStore';

const REPORT_TYPES = [
  { id: 'drug', label: 'Drug Dossier', icon: 'medical' },
  { id: 'trial', label: 'Clinical Trial', icon: 'git-network' },
  { id: 'biomarker', label: 'Biomarker Report', icon: 'finger-print' },
  { id: 'regulatory', label: 'Regulatory Intelligence', icon: 'shield-checkmark' },
  { id: 'stratification', label: 'Patient Stratification', icon: 'people' },
];

const FORMATS = ['PDF', 'CSV', 'EXCEL'];

export default function ReportGeneratorScreen() {
  const { syncVersion } = useAppStore();
  const [selectedType, setSelectedType] = useState('drug');
  const [targetName, setTargetName] = useState('');
  const [selectedFormat, setSelectedFormat] = useState('PDF');
  const [isGenerating, setIsGenerating] = useState(false);
  const [reportsList, setReportsList] = useState([]);
  const [toastMessage, setToastMessage] = useState('');

  const loadReports = async () => {
    try {
      const data = await reportService.getReports();
      setReportsList(data.items || []);
    } catch (e) {}
  };

  useEffect(() => {
    loadReports();
  }, [syncVersion]);

  const handleGenerate = async () => {
    if (!targetName.trim()) {
      setToastMessage('Please enter a drug, trial, or biomarker name first.');
      return;
    }
    setIsGenerating(true);
    setToastMessage('');
    try {
      await reportService.generateReport({
        report_type: selectedType,
        target_name: targetName.trim(),
        format: selectedFormat,
      });
      setToastMessage('Report compiled and synchronized across your devices.');
      loadReports();
    } catch (e) {
      setToastMessage(e?.response?.data?.detail || 'Unable to generate report. Please check your connection.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = (report) => {
    const downloadUrl = `${API_BASE_URL}/reports/${report.id}/download`;
    Linking.openURL(downloadUrl).catch(() => {
      setToastMessage(`Downloading ${report.title}`);
    });
  };

  const handleDelete = async (reportId) => {
    try {
      await reportService.deleteReport(reportId);
      setReportsList((prev) => prev.filter((r) => r.id !== reportId));
      setToastMessage('Report deleted from repository.');
    } catch (e) {}
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentScroll} showsVerticalScrollIndicator={false}>
      {/* Toast Notification */}
      {toastMessage !== '' && (
        <View style={styles.toast}>
          <Ionicons name="information-circle" size={16} color={colors.primary} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* Generator Configuration Card */}
      <View style={styles.card}>
        <Text style={styles.title}>Research Dossier Generator</Text>
        <Text style={styles.subtitle}>Produce executive pharmaceutical & clinical trial reports</Text>

        {/* 1. Report Type Picker */}
        <Text style={styles.fieldLabel}>Select Report Type</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.typeScroll}>
          {REPORT_TYPES.map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.typeChip, selectedType === t.id && styles.typeChipActive]}
              onPress={() => setSelectedType(t.id)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={t.icon}
                size={16}
                color={selectedType === t.id ? colors.white : colors.primary}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.typeText, selectedType === t.id && styles.typeTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* 2. Target Subject Input */}
        <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Target Compound / Identifier</Text>
        <TextInput
          style={styles.textInput}
          value={targetName}
          onChangeText={setTargetName}
          placeholder="e.g. Pembrolizumab, Sotorasib, NCT04303780..."
          placeholderTextColor={colors.textSecondary}
        />

        {/* 3. Export Format */}
        <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Export File Format</Text>
        <View style={styles.formatRow}>
          {FORMATS.map((fmt) => (
            <TouchableOpacity
              key={fmt}
              style={[styles.formatChip, selectedFormat === fmt && styles.formatChipActive]}
              onPress={() => setSelectedFormat(fmt)}
              activeOpacity={0.8}
            >
              <Text style={[styles.formatText, selectedFormat === fmt && styles.formatTextActive]}>
                {fmt}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Generate Action Button */}
        <TouchableOpacity
          style={styles.generateBtn}
          onPress={handleGenerate}
          disabled={isGenerating}
          activeOpacity={0.88}
        >
          {isGenerating ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Ionicons name="document-text" size={18} color={colors.white} style={{ marginRight: 8 }} />
              <Text style={styles.generateBtnText}>Compile & Export {selectedFormat} Report</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Generated Reports Repository */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Generated Reports Repository</Text>
        <Text style={styles.reportsCount}>{reportsList.length} files</Text>
      </View>

      {reportsList.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="folder-open-outline" size={32} color={colors.textSecondary} />
          <Text style={styles.emptyTitle}>No Generated Reports</Text>
          <Text style={styles.emptySub}>Compiled reports will appear here for download and offline review.</Text>
        </View>
      ) : (
        reportsList.map((item) => (
          <View key={item.id} style={styles.reportItemCard}>
            <View style={styles.reportIconBox}>
              <Ionicons
                name={item.file_format === 'CSV' ? 'grid-outline' : 'document-text-outline'}
                size={22}
                color={colors.primary}
              />
            </View>

            <View style={{ flex: 1, paddingHorizontal: 10 }}>
              <Text style={styles.reportItemTitle} numberOfLines={1}>{item.title}</Text>
              <Text style={styles.reportItemMeta}>
                {item.file_format} • {item.file_size} • {formatDate(item.created_at)}
              </Text>
            </View>

            <View style={styles.reportActions}>
              <TouchableOpacity style={styles.iconAction} onPress={() => handleDownload(item)}>
                <Ionicons name="download-outline" size={18} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconAction} onPress={() => handleDelete(item.id)}>
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      <View style={{ height: 60 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentScroll: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.base,
    paddingVertical: 10,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.sm,
  },
  toastText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
    marginLeft: 6,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginBottom: spacing.base,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  fieldLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  typeScroll: {
    flexDirection: 'row',
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.background,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  typeChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  typeTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  textInput: {
    backgroundColor: colors.background,
    borderRadius: spacing.radiusSmall,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.md,
    height: 48,
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  formatRow: {
    flexDirection: 'row',
  },
  formatChip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderRadius: 8,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  formatChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  formatText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  formatTextActive: {
    color: colors.white,
  },
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: spacing.radiusSmall,
    height: 50,
    marginTop: spacing.lg,
    ...spacing.shadowSubtle,
  },
  generateBtnText: {
    ...typography.button,
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    fontSize: 16,
    color: colors.textPrimary,
  },
  reportsCount: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  emptyTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 8,
  },
  emptySub: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  reportItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowSubtle,
  },
  reportIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reportItemTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  reportItemMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  reportActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconAction: {
    padding: 6,
    marginLeft: 4,
  },
});
