import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SearchBar } from '../../components/SearchBar';
import { TrialCard } from '../../components/TrialCard';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { trialService } from '../../services/trialService';
import { savedService } from '../../services/savedService';

const PHASES = ['All', 'Phase 1', 'Phase 2', 'Phase 3', 'Phase 4'];
const STATUSES = ['All', 'RECRUITING', 'COMPLETED', 'ACTIVE_NOT_RECRUITING'];

export default function ClinicalTrialsListScreen() {
  const router = useRouter();
  const [trials, setTrials] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPhase, setSelectedPhase] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savedNctIds, setSavedNctIds] = useState(new Set());
  const [error, setError] = useState(null);

  const fetchTrials = async () => {
    setError(null);
    try {
      const params = {};
      if (searchQuery.trim()) params.q = searchQuery.trim();
      if (selectedPhase !== 'All') params.phase = selectedPhase;
      if (selectedStatus !== 'All') params.status = selectedStatus;

      let data;
      if (Object.keys(params).length > 0) {
        data = await trialService.searchTrials(params);
        setTrials(data || []);
      } else {
        const res = await trialService.getTrials({ limit: 50 });
        setTrials(res.items || []);
      }

      const savedRes = await savedService.getSavedItems('trial').catch(() => ({ items: [] }));
      const ids = new Set((savedRes.items || []).map((s) => s.item_id));
      setSavedNctIds(ids);
    } catch (err) {
      setError('Unable to reach clinical trial registries.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTrials();
  }, [selectedPhase, selectedStatus]);

  const handleSearch = () => {
    setIsLoading(true);
    fetchTrials();
  };

  const handleClear = () => {
    setSearchQuery('');
    setSelectedPhase('All');
    setSelectedStatus('All');
    setIsLoading(true);
    fetchTrials();
  };

  const handleToggleSave = async (trial) => {
    const isSaved = savedNctIds.has(trial.nct_id);
    const newSet = new Set(savedNctIds);

    if (isSaved) {
      newSet.delete(trial.nct_id);
      setSavedNctIds(newSet);
      await savedService.deleteSavedItem(trial.nct_id, 'trial').catch(() => {});
    } else {
      newSet.add(trial.nct_id);
      setSavedNctIds(newSet);
      await savedService.saveItem({
        item_type: 'trial',
        item_id: trial.nct_id,
        item_title: trial.title,
        item_subtitle: `${trial.phase || 'Trial'} • ${trial.sponsor || 'Lead Sponsor'}`,
      }).catch(() => {});
    }
  };

  return (
    <View style={styles.container}>
      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        onSubmit={handleSearch}
        onClear={handleClear}
        placeholder="Search condition, sponsor, or NCT ID..."
      />

      {/* Phase Filter Chips */}
      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {PHASES.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.filterChip, selectedPhase === p && styles.filterChipActive]}
              onPress={() => setSelectedPhase(p)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterText, selectedPhase === p && styles.filterTextActive]}>
                {p}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {isLoading && (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Connecting to ClinicalTrials.gov API v2...</Text>
        </View>
      )}

      {error && !isLoading && (
        <ErrorState message={error} onRetry={fetchTrials} />
      )}

      {!isLoading && !error && trials.length === 0 && (
        <EmptyState
          title="No Studies Found"
          message={`No clinical trials found matching the selected phase or search terms.`}
        />
      )}

      {!isLoading && !error && (
        <FlatList
          data={trials}
          keyExtractor={(item) => String(item.id || item.nct_id)}
          renderItem={({ item }) => (
            <TrialCard
              trial={item}
              isSaved={savedNctIds.has(item.nct_id)}
              onPress={() => router.push(`/trials/${item.nct_id}`)}
              onSave={handleToggleSave}
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchTrials();
              }}
              colors={[colors.primary]}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  filterRow: {
    paddingVertical: spacing.xs,
  },
  filterScroll: {
    paddingHorizontal: spacing.base,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: colors.card,
    marginRight: 6,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  listContent: {
    paddingTop: spacing.xs,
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
});
