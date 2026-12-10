import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../components/SearchBar';
import { DrugCard } from '../../components/DrugCard';
import { TrialCard } from '../../components/TrialCard';
import { BiomarkerCard } from '../../components/BiomarkerCard';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { useAppStore } from '../../store/appStore';
import { drugService } from '../../services/drugService';
import { trialService } from '../../services/trialService';
import { biomarkerService } from '../../services/biomarkerService';
import { regulatoryService } from '../../services/regulatoryService';

const CATEGORIES = ['All', 'Drugs', 'Trials', 'Biomarkers', 'Regulatory'];

export default function GlobalSearchScreen() {
  const router = useRouter();
  const { recentSearches, addRecentSearch, clearRecentSearches, loadSearchHistory } = useAppStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState(null);

  // Categorized Results
  const [drugResults, setDrugResults] = useState([]);
  const [trialResults, setTrialResults] = useState([]);
  const [biomarkerResults, setBiomarkerResults] = useState([]);
  const [regulatoryResults, setRegulatoryResults] = useState([]);

  useEffect(() => {
    loadSearchHistory();
  }, []);

  const executeSearch = async (term) => {
    if (!term || !term.trim()) return;
    const cleanTerm = term.trim();
    setSearchQuery(cleanTerm);
    addRecentSearch(cleanTerm);
    setIsLoading(true);
    setHasSearched(true);
    setError(null);

    try {
      const [drugsRes, trialsRes, bioRes, regRes] = await Promise.allSettled([
        drugService.searchDrugs(cleanTerm),
        trialService.searchTrials({ q: cleanTerm }),
        biomarkerService.searchBiomarkers(cleanTerm),
        regulatoryService.searchRecords(cleanTerm),
      ]);

      setDrugResults(drugsRes.status === 'fulfilled' ? drugsRes.value || [] : []);
      setTrialResults(trialsRes.status === 'fulfilled' ? trialsRes.value || [] : []);
      setBiomarkerResults(bioRes.status === 'fulfilled' ? bioRes.value || [] : []);
      setRegulatoryResults(regRes.status === 'fulfilled' ? regRes.value || [] : []);
    } catch (err) {
      setError('Search service encountered an error.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setSearchQuery('');
    setHasSearched(false);
    setDrugResults([]);
    setTrialResults([]);
    setBiomarkerResults([]);
    setRegulatoryResults([]);
  };

  const totalResultsCount =
    drugResults.length + trialResults.length + biomarkerResults.length + regulatoryResults.length;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <Text style={styles.headerTitle}>Global Intelligence Search</Text>
        <Text style={styles.headerSubtitle}>Universal biomedical & regulatory registry query</Text>
      </View>

      {/* Search Input Bar */}
      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        onSubmit={() => executeSearch(searchQuery)}
        onClear={handleClear}
      />

      {/* Category Filter Chips */}
      <View style={styles.chipScrollWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.chip, activeCategory === cat && styles.activeChip]}
              onPress={() => setActiveCategory(cat)}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipText, activeCategory === cat && styles.activeChipText]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Main Content Area */}
      <ScrollView contentContainerStyle={styles.contentScroll} showsVerticalScrollIndicator={false}>
        {/* Loading Spinner */}
        {isLoading && (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Searching global databases...</Text>
          </View>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <ErrorState
            title="Search Error"
            message={error}
            onRetry={() => executeSearch(searchQuery)}
          />
        )}

        {/* Initial Recent Searches View */}
        {!hasSearched && !isLoading && (
          <View style={styles.recentSection}>
            <View style={styles.recentHeader}>
              <Text style={styles.sectionTitle}>Recent Searches</Text>
              {recentSearches.length > 0 && (
                <TouchableOpacity onPress={clearRecentSearches}>
                  <Text style={styles.clearLink}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.recentChipsWrap}>
              {recentSearches.map((item, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.recentPill}
                  onPress={() => executeSearch(item)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="time-outline" size={14} color={colors.primary} style={{ marginRight: 6 }} />
                  <Text style={styles.recentPillText}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Quick Suggestions */}
            <View style={[styles.recentHeader, { marginTop: spacing.xl }]}>
              <Text style={styles.sectionTitle}>Popular Targets & Compounds</Text>
            </View>

            <View style={styles.recentChipsWrap}>
              {['Pembrolizumab', 'KRAS G12C', 'Metformin', 'BRCA1', 'Sotorasib', 'EGFR'].map((item, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.popularPill}
                  onPress={() => executeSearch(item)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="sparkles-outline" size={13} color={colors.secondary} style={{ marginRight: 6 }} />
                  <Text style={styles.popularPillText}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Results View */}
        {hasSearched && !isLoading && (
          <View>
            <View style={styles.resultsHeader}>
              <Text style={styles.resultsCount}>
                Found {totalResultsCount} results for "{searchQuery}"
              </Text>
            </View>

            {totalResultsCount === 0 && (
              <EmptyState
                title="No Exact Matches Found"
                message={`No records matched "${searchQuery}". Try searching general terms like Aspirin, Metformin, NSCLC, or EGFR.`}
              />
            )}

            {/* Categorized: Drugs */}
            {(activeCategory === 'All' || activeCategory === 'Drugs') && drugResults.length > 0 && (
              <View style={styles.categoryBlock}>
                <View style={styles.categoryTitleRow}>
                  <Ionicons name="medical" size={18} color={colors.primary} />
                  <Text style={styles.categoryTitle}>Drugs ({drugResults.length})</Text>
                </View>
                {drugResults.map((drug) => (
                  <DrugCard
                    key={drug.id}
                    drug={drug}
                    onPress={() => router.push(`/drugs/${drug.id}`)}
                  />
                ))}
              </View>
            )}

            {/* Categorized: Clinical Trials */}
            {(activeCategory === 'All' || activeCategory === 'Trials') && trialResults.length > 0 && (
              <View style={styles.categoryBlock}>
                <View style={styles.categoryTitleRow}>
                  <Ionicons name="git-network" size={18} color={colors.success} />
                  <Text style={styles.categoryTitle}>Clinical Trials ({trialResults.length})</Text>
                </View>
                {trialResults.map((trial) => (
                  <TrialCard
                    key={trial.id}
                    trial={trial}
                    onPress={() => router.push(`/trials/${trial.nct_id}`)}
                  />
                ))}
              </View>
            )}

            {/* Categorized: Biomarkers */}
            {(activeCategory === 'All' || activeCategory === 'Biomarkers') && biomarkerResults.length > 0 && (
              <View style={styles.categoryBlock}>
                <View style={styles.categoryTitleRow}>
                  <Ionicons name="finger-print" size={18} color={colors.error} />
                  <Text style={styles.categoryTitle}>Biomarkers ({biomarkerResults.length})</Text>
                </View>
                {biomarkerResults.map((bio) => (
                  <BiomarkerCard
                    key={bio.id}
                    biomarker={bio}
                    onPress={() => router.push(`/biomarkers/${bio.gene_symbol}`)}
                  />
                ))}
              </View>
            )}

            {/* Categorized: Regulatory Records */}
            {(activeCategory === 'All' || activeCategory === 'Regulatory') && regulatoryResults.length > 0 && (
              <View style={styles.categoryBlock}>
                <View style={styles.categoryTitleRow}>
                  <Ionicons name="shield-checkmark" size={18} color={colors.warning} />
                  <Text style={styles.categoryTitle}>Regulatory Records ({regulatoryResults.length})</Text>
                </View>
                {regulatoryResults.map((rec) => (
                  <TouchableOpacity
                    key={rec.id}
                    style={styles.regulatoryCard}
                    onPress={() => router.push('/regulatory')}
                    activeOpacity={0.88}
                  >
                    <View style={styles.regHeader}>
                      <Text style={styles.regDrug}>{rec.drug_name}</Text>
                      <View style={styles.regBadge}>
                        <Text style={styles.regBadgeText}>{rec.agency} • {rec.event_type}</Text>
                      </View>
                    </View>
                    <Text style={styles.regDesc} numberOfLines={2}>{rec.description}</Text>
                    <Text style={styles.regDate}>{rec.event_date}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        <View style={{ height: 80 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topHeader: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  headerTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  headerSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  chipScrollWrapper: {
    paddingVertical: spacing.xs,
  },
  chipRow: {
    paddingHorizontal: spacing.base,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.card,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  activeChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  activeChipText: {
    color: colors.white,
    fontWeight: '700',
  },
  contentScroll: {
    paddingBottom: spacing.xxl,
  },
  centerBox: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  loadingText: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  recentSection: {
    paddingHorizontal: spacing.base,
    marginTop: spacing.md,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    fontSize: 16,
    color: colors.textPrimary,
  },
  clearLink: {
    ...typography.bodySmall,
    color: colors.error,
    fontWeight: '600',
  },
  recentChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  recentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowSubtle,
  },
  recentPillText: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  popularPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  popularPillText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },
  resultsHeader: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
  },
  resultsCount: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  categoryBlock: {
    marginTop: spacing.sm,
  },
  categoryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    marginBottom: spacing.xs,
  },
  categoryTitle: {
    ...typography.h3,
    fontSize: 16,
    color: colors.textPrimary,
    marginLeft: 6,
  },
  regulatoryCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginHorizontal: spacing.base,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  regHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  regDrug: {
    ...typography.h3,
    fontSize: 16,
    color: colors.textPrimary,
  },
  regBadge: {
    backgroundColor: colors.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  regBadgeText: {
    ...typography.caption,
    color: colors.warning,
    fontWeight: '700',
  },
  regDesc: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 6,
  },
  regDate: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
