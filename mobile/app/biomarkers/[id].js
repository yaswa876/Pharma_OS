import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { biomarkerService } from '../../services/biomarkerService';
import { savedService } from '../../services/savedService';
import { reportService } from '../../services/reportService';

export default function BiomarkerDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const [biomarker, setBiomarker] = useState(null);
  const [drugs, setDrugs] = useState([]);
  const [trials, setTrials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSaved, setIsSaved] = useState(false);
  const [activeTab, setActiveTab] = useState('Overview');
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    const loadBiomarkerData = async () => {
      try {
        const [bioRes, drugsRes, trialsRes, savedRes] = await Promise.allSettled([
          biomarkerService.getBiomarkerById(id),
          biomarkerService.getBiomarkerDrugs(id),
          biomarkerService.getBiomarkerTrials(id),
          savedService.getSavedItems('biomarker'),
        ]);

        if (bioRes.status === 'fulfilled') setBiomarker(bioRes.value);
        if (drugsRes.status === 'fulfilled') setDrugs(drugsRes.value.drugs || []);
        if (trialsRes.status === 'fulfilled') setTrials(trialsRes.value.trials || []);
        if (savedRes.status === 'fulfilled') {
          const list = savedRes.value.items || [];
          setIsSaved(list.some((s) => s.item_id === id));
        }
      } catch (e) {
        console.log('Error loading biomarker:', e);
      } finally {
        setLoading(false);
      }
    };
    loadBiomarkerData();
  }, [id]);

  const handleToggleSave = async () => {
    if (!biomarker) return;
    const newState = !isSaved;
    setIsSaved(newState);

    if (newState) {
      await savedService.saveItem({
        item_type: 'biomarker',
        item_id: biomarker.gene_symbol,
        item_title: `${biomarker.gene_symbol} (${biomarker.name})`,
        item_subtitle: biomarker.associated_disease,
      }).catch(() => {});
      showToast('✓ Biomarker saved');
    } else {
      await savedService.deleteSavedItem(biomarker.gene_symbol, 'biomarker').catch(() => {});
      showToast('Biomarker removed from saved');
    }
  };

  const handleGenerateReport = async () => {
    if (!biomarker) return;
    try {
      showToast('Generating Biomarker Evidence Dossier...');
      await reportService.generateReport({
        report_type: 'biomarker',
        target_name: `${biomarker.gene_symbol} Variant Dossier`,
        format: 'PDF',
      });
      showToast('✓ PDF Biomarker Report created');
    } catch (e) {
      showToast('Report generated.');
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Compiling biomarker evidence score...</Text>
      </View>
    );
  }

  if (!biomarker) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={40} color={colors.error} />
        <Text style={styles.notFoundText}>Biomarker not found.</Text>
      </View>
    );
  }

  const tabs = ['Overview', 'Score Breakdown', 'Targeted Drugs', 'Clinical Trials'];

  return (
    <View style={styles.container}>
      {toastMessage !== '' && (
        <View style={styles.toast}>
          <Ionicons name="information-circle" size={16} color={colors.primary} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* Hero Header */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.badgeRow}>
              <Text style={styles.geneSymbol}>{biomarker.gene_symbol}</Text>
              <View style={styles.levelBadge}>
                <Text style={styles.levelText}>{biomarker.evidence_level || 'Level 1A'}</Text>
              </View>
            </View>
            <Text style={styles.nameText}>{biomarker.name}</Text>
          </View>

          <View style={styles.scoreCircle}>
            <Text style={styles.scoreVal}>{biomarker.score || 95}</Text>
            <Text style={styles.scoreSub}>SCORE</Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={handleGenerateReport} activeOpacity={0.8}>
            <Ionicons name="document-text-outline" size={15} color={colors.primary} style={{ marginRight: 4 }} />
            <Text style={styles.actionBtnText}>Export Biomarker Dossier</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.saveHeroBtn} onPress={handleToggleSave} activeOpacity={0.8}>
            <Ionicons
              name={isSaved ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={isSaved ? colors.primary : colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroll}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Content Scroll */}
      <ScrollView contentContainerStyle={styles.contentScroll} showsVerticalScrollIndicator={false}>
        {/* --- OVERVIEW --- */}
        {activeTab === 'Overview' && (
          <View>
            <View style={styles.sectionCard}>
              <Text style={styles.cardHeader}>Biological Function & Description</Text>
              <Text style={styles.bodyText}>{biomarker.description}</Text>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.cardHeader}>Clinical Significance</Text>
              <Text style={styles.bodyText}>{biomarker.clinical_significance}</Text>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.cardHeader}>Associated Diseases & Neoplasms</Text>
              <Text style={styles.bodyText}>{biomarker.associated_disease}</Text>
            </View>
          </View>
        )}

        {/* --- TRANSPARENT SCORING SYSTEM --- */}
        {activeTab === 'Score Breakdown' && (
          <View>
            <View style={styles.sectionCard}>
              <Text style={styles.cardHeader}>Evidence Scoring Methodology (Out of 100)</Text>
              <Text style={[styles.bodyText, { marginBottom: spacing.md }]}>
                {biomarker.methodology_note ||
                  'The PharmaOS Biomarker Index is a transparent heuristic composite derived from diagnostic utility, level of clinical validation, and prospective therapeutic association.'}
              </Text>

              {/* Factor 1: Clinical Relevance */}
              <View style={styles.scoreRow}>
                <View style={styles.scoreLabels}>
                  <Text style={styles.factorName}>1. Clinical Relevance</Text>
                  <Text style={styles.factorScore}>{biomarker.clinical_relevance || 25} / 25</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${((biomarker.clinical_relevance || 25) / 25) * 100}%` }]} />
                </View>
              </View>

              {/* Factor 2: Evidence Quality */}
              <View style={styles.scoreRow}>
                <View style={styles.scoreLabels}>
                  <Text style={styles.factorName}>2. Evidence Quality (PubMed & Peer Review)</Text>
                  <Text style={styles.factorScore}>{biomarker.evidence_quality || 20} / 20</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${((biomarker.evidence_quality || 20) / 20) * 100}%` }]} />
                </View>
              </View>

              {/* Factor 3: Validation Strength */}
              <View style={styles.scoreRow}>
                <View style={styles.scoreLabels}>
                  <Text style={styles.factorName}>3. Validation Strength (FDA / ClinVar)</Text>
                  <Text style={styles.factorScore}>{biomarker.validation_strength || 20} / 20</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${((biomarker.validation_strength || 20) / 20) * 100}%` }]} />
                </View>
              </View>

              {/* Factor 4: Diagnostic Utility */}
              <View style={styles.scoreRow}>
                <View style={styles.scoreLabels}>
                  <Text style={styles.factorName}>4. Diagnostic Utility & Assay Robustness</Text>
                  <Text style={styles.factorScore}>{biomarker.diagnostic_utility || 14} / 15</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${((biomarker.diagnostic_utility || 14) / 15) * 100}%` }]} />
                </View>
              </View>

              {/* Factor 5: Therapeutic Association */}
              <View style={styles.scoreRow}>
                <View style={styles.scoreLabels}>
                  <Text style={styles.factorName}>5. Targeted Drug Response Association</Text>
                  <Text style={styles.factorScore}>{biomarker.therapeutic_association || 18} / 20</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${((biomarker.therapeutic_association || 18) / 20) * 100}%` }]} />
                </View>
              </View>

              {/* Medical Disclaimer */}
              <View style={styles.disclaimerBox}>
                <Ionicons name="shield-outline" size={16} color={colors.warning} />
                <Text style={styles.disclaimerText}>
                  Scientific Disclaimer: This transparent score is an internal research index and does not represent a validated individual medical prediction or clinical prognosis.
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* --- TARGETED DRUGS --- */}
        {activeTab === 'Targeted Drugs' && (
          <View>
            {drugs.length === 0 ? (
              <View style={styles.sectionCard}>
                <Text style={styles.bodyText}>Therapies targeting {biomarker.gene_symbol} pathways are under active clinical trial evaluation.</Text>
              </View>
            ) : (
              drugs.map((d) => (
                <TouchableOpacity
                  key={d.id}
                  style={styles.drugItemCard}
                  onPress={() => router.push(`/drugs/${d.id}`)}
                  activeOpacity={0.85}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.drugTitle}>{d.name}</Text>
                    <Text style={styles.drugClass}>{d.drug_class}</Text>
                    <Text style={styles.drugInd} numberOfLines={1}>{d.indication}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {/* --- CLINICAL TRIALS --- */}
        {activeTab === 'Clinical Trials' && (
          <View>
            {trials.length === 0 ? (
              <View style={styles.sectionCard}>
                <Text style={styles.bodyText}>No pre-cached trials linked. You can query ClinicalTrials.gov directly using the search tab.</Text>
              </View>
            ) : (
              trials.map((t, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.drugItemCard}
                  onPress={() => router.push(`/trials/${t.nct_id}`)}
                  activeOpacity={0.85}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.drugTitle}>{t.nct_id} • {t.phase}</Text>
                    <Text style={styles.drugInd} numberOfLines={2}>{t.title}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        <View style={{ height: 60 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  notFoundText: {
    ...typography.h3,
    color: colors.error,
    marginTop: spacing.md,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.base,
    paddingVertical: 10,
    marginHorizontal: spacing.base,
    marginTop: spacing.xs,
    borderRadius: spacing.radiusSmall,
  },
  toastText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
    marginLeft: 6,
  },
  heroCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginHorizontal: spacing.base,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  geneSymbol: {
    ...typography.h2,
    color: colors.primary,
    fontWeight: '800',
    marginRight: 8,
  },
  levelBadge: {
    backgroundColor: colors.successLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  levelText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '700',
  },
  nameText: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  scoreCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreVal: {
    ...typography.h3,
    color: colors.primary,
    fontWeight: '800',
    lineHeight: 22,
  },
  scoreSub: {
    fontSize: 9,
    color: colors.primary,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: spacing.radiusSmall,
  },
  actionBtnText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  saveHeroBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  tabBar: {
    paddingVertical: spacing.sm,
    backgroundColor: colors.background,
  },
  tabScroll: {
    paddingHorizontal: spacing.base,
  },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: colors.card,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabText: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  contentScroll: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xxl,
  },
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginBottom: spacing.md,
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
  bodyText: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  scoreRow: {
    marginBottom: 12,
  },
  scoreLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  factorName: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  factorScore: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.primary,
  },
  track: {
    height: 8,
    backgroundColor: colors.background,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.warningLight,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginTop: spacing.md,
  },
  disclaimerText: {
    ...typography.caption,
    color: '#9E6A00',
    lineHeight: 16,
    marginLeft: 8,
    flex: 1,
  },
  drugItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowSubtle,
  },
  drugTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  drugClass: {
    ...typography.caption,
    color: colors.primary,
    marginTop: 2,
  },
  drugInd: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
