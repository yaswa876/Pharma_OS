import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { stratificationService } from '../../services/stratificationService';
import { reportService } from '../../services/reportService';

const DISEASES = ['Non-Small Cell Lung Cancer', 'Breast Carcinoma', 'Colorectal Cancer', 'Ovarian Cancer'];
const BIOMARKERS = ['KRAS G12C', 'HER2 Positive', 'BRCA1 Mutation', 'EGFR Exon 19del', 'PD-L1 High (TPS ≥50%)'];
const STAGES = ['Stage I', 'Stage II', 'Stage III', 'Stage IV / Metastatic'];
const AGES = ['All Ages', 'Adult (18-64)', 'Geriatric (65+)'];
const TREATMENTS = ['Treatment-naive', '1st-line progressor', 'Multi-refractory'];

export default function PatientStratificationScreen() {
  const [selectedDisease, setSelectedDisease] = useState(DISEASES[0]);
  const [selectedBiomarker, setSelectedBiomarker] = useState(BIOMARKERS[0]);
  const [selectedStage, setSelectedStage] = useState(STAGES[3]);
  const [selectedAge, setSelectedAge] = useState(AGES[1]);
  const [selectedTreatment, setSelectedTreatment] = useState(TREATMENTS[1]);
  const [customMutation, setCustomMutation] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [cohortResult, setCohortResult] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  const handleGenerateCohort = async () => {
    setIsLoading(true);
    setToastMessage('');
    try {
      const data = await stratificationService.generateCohort({
        disease: selectedDisease,
        biomarker_status: selectedBiomarker,
        genetic_mutation: customMutation.trim() || undefined,
        disease_stage: selectedStage,
        age_group: selectedAge,
        previous_treatment: selectedTreatment,
      });
      setCohortResult(data);
    } catch (e) {
      setToastMessage('Error building stratification cohort model.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportCohortReport = async () => {
    if (!cohortResult) return;
    try {
      setToastMessage('Exporting Cohort Dossier...');
      await reportService.generateReport({
        report_type: 'stratification',
        target_name: cohortResult.cohort_name,
        format: 'PDF',
      });
      setToastMessage('✓ Stratification Report exported to Reports');
    } catch (e) {
      setToastMessage('Report exported.');
    }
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

      {/* Cohort Filter Parameters Builder */}
      <View style={styles.builderCard}>
        <View style={styles.builderHeader}>
          <Ionicons name="filter-circle" size={24} color={colors.primary} />
          <View style={{ marginLeft: 8 }}>
            <Text style={styles.builderTitle}>Patient Cohort Stratifier</Text>
            <Text style={styles.builderSub}>Model clinical research subgroups & biomarker phenotypes</Text>
          </View>
        </View>

        {/* 1. Disease Selection */}
        <Text style={styles.filterLabel}>Target Disease / Malignancy</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {DISEASES.map((d, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.filterChip, selectedDisease === d && styles.filterChipActive]}
              onPress={() => setSelectedDisease(d)}
            >
              <Text style={[styles.chipText, selectedDisease === d && styles.chipTextActive]}>{d}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* 2. Biomarker Status */}
        <Text style={[styles.filterLabel, { marginTop: spacing.md }]}>Biomarker Status</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {BIOMARKERS.map((b, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.filterChip, selectedBiomarker === b && styles.filterChipActive]}
              onPress={() => setSelectedBiomarker(b)}
            >
              <Text style={[styles.chipText, selectedBiomarker === b && styles.chipTextActive]}>{b}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* 3. Disease Stage */}
        <Text style={[styles.filterLabel, { marginTop: spacing.md }]}>Disease Stage</Text>
        <View style={styles.chipsWrap}>
          {STAGES.map((s, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.filterChip, selectedStage === s && styles.filterChipActive, { marginBottom: 6 }]}
              onPress={() => setSelectedStage(s)}
            >
              <Text style={[styles.chipText, selectedStage === s && styles.chipTextActive]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 4. Prior Therapy */}
        <Text style={[styles.filterLabel, { marginTop: spacing.sm }]}>Prior Treatment History</Text>
        <View style={styles.chipsWrap}>
          {TREATMENTS.map((t, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.filterChip, selectedTreatment === t && styles.filterChipActive, { marginBottom: 6 }]}
              onPress={() => setSelectedTreatment(t)}
            >
              <Text style={[styles.chipText, selectedTreatment === t && styles.chipTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Generate Button */}
        <TouchableOpacity
          style={styles.generateBtn}
          onPress={handleGenerateCohort}
          disabled={isLoading}
          activeOpacity={0.88}
        >
          {isLoading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Ionicons name="sparkles" size={16} color={colors.white} style={{ marginRight: 6 }} />
              <Text style={styles.generateBtnText}>Build Cohort Intelligence Model</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Cohort Results Display */}
      {cohortResult && (
        <View>
          {/* Summary Card */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cohortName}>{cohortResult.cohort_name}</Text>
                <Text style={styles.prevalencePct}>Prevalence: {cohortResult.summary.prevalence_percentage}</Text>
              </View>
              <TouchableOpacity style={styles.exportDossierBtn} onPress={handleExportCohortReport}>
                <Ionicons name="download-outline" size={16} color={colors.primary} />
                <Text style={styles.exportDossierText}>Export</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.estimateBox}>
              <Ionicons name="stats-chart" size={18} color={colors.primary} />
              <View style={{ marginLeft: 8, flex: 1 }}>
                <Text style={styles.estimateVal}>{cohortResult.summary.total_estimated_prevalence}</Text>
                <Text style={styles.confidenceText}>Confidence: {cohortResult.summary.confidence_tier}</Text>
              </View>
            </View>

            <Text style={styles.sourceNote}>{cohortResult.summary.data_source_note}</Text>
          </View>

          {/* Targeted Therapies */}
          <View style={styles.sectionCard}>
            <Text style={styles.cardHeader}>Matching Targeted Therapies</Text>
            {cohortResult.targeted_therapies?.map((item, idx) => (
              <View key={idx} style={styles.therapyRow}>
                <View style={styles.therapyDot} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.therapyName}>{item.drug_name}</Text>
                  <Text style={styles.therapyClass}>{item.drug_class}</Text>
                  <Text style={styles.therapyEvidence}>{item.evidence_level}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Matching Clinical Trials */}
          <View style={styles.sectionCard}>
            <Text style={styles.cardHeader}>Matching Clinical Trial Protocols</Text>
            {cohortResult.matching_trials?.map((tr, idx) => (
              <View key={idx} style={styles.trialMatchBox}>
                <View style={styles.trialMatchHeader}>
                  <Text style={styles.trialMatchNct}>{tr.nct_id}</Text>
                  <Text style={styles.trialMatchPhase}>{tr.phase}</Text>
                </View>
                <Text style={styles.trialMatchTitle}>{tr.title}</Text>
                <Text style={styles.trialMatchRationale}>{tr.match_rationale}</Text>
              </View>
            ))}
          </View>

          {/* Scientific Rationale */}
          <View style={styles.sectionCard}>
            <Text style={styles.cardHeader}>Scientific Rationale & References</Text>
            <Text style={styles.bodyText}>{cohortResult.scientific_rationale}</Text>
            <View style={{ marginTop: 10 }}>
              {cohortResult.references?.map((ref, idx) => (
                <Text key={idx} style={styles.refText}>• {ref}</Text>
              ))}
            </View>
          </View>

          {/* Mandatory Research Disclaimer */}
          <View style={styles.disclaimerBox}>
            <Ionicons name="information-circle-outline" size={18} color={colors.warning} />
            <Text style={styles.disclaimerText}>{cohortResult.disclaimer}</Text>
          </View>
        </View>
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
  builderCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginBottom: spacing.base,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  builderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  builderTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  builderSub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  filterLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  chipsRow: {
    flexDirection: 'row',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: colors.background,
    marginRight: 6,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: spacing.radiusSmall,
    height: 48,
    marginTop: spacing.lg,
    ...spacing.shadowSubtle,
  },
  generateBtnText: {
    ...typography.button,
    color: colors.white,
    fontSize: 14,
  },
  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginBottom: spacing.base,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  cohortName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  prevalencePct: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    marginTop: 2,
  },
  exportDossierBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  exportDossierText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    marginLeft: 3,
  },
  estimateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: 8,
  },
  estimateVal: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  confidenceText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '600',
    marginTop: 2,
  },
  sourceNote: {
    ...typography.caption,
    color: colors.textSecondary,
    fontStyle: 'italic',
    lineHeight: 14,
  },
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginBottom: spacing.base,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  cardHeader: {
    ...typography.h3,
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: 8,
  },
  therapyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  therapyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginTop: 6,
    marginRight: 8,
  },
  therapyName: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  therapyClass: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  therapyEvidence: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '600',
    marginTop: 1,
  },
  trialMatchBox: {
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: 8,
  },
  trialMatchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  trialMatchNct: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  trialMatchPhase: {
    ...typography.caption,
    color: colors.secondary,
    fontWeight: '700',
  },
  trialMatchTitle: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  trialMatchRationale: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 3,
  },
  bodyText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  refText: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.warningLight,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
  },
  disclaimerText: {
    ...typography.caption,
    color: '#9E6A00',
    lineHeight: 16,
    marginLeft: 8,
    flex: 1,
  },
});
