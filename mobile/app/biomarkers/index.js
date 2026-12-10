import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SearchBar } from '../../components/SearchBar';
import { BiomarkerCard } from '../../components/BiomarkerCard';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { biomarkerService } from '../../services/biomarkerService';
import { savedService } from '../../services/savedService';

export default function BiomarkerListScreen() {
  const router = useRouter();
  const [biomarkers, setBiomarkers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savedSymbols, setSavedSymbols] = useState(new Set());
  const [error, setError] = useState(null);

  const fetchBiomarkers = async (query = '') => {
    setError(null);
    try {
      let data;
      if (query.trim()) {
        data = await biomarkerService.searchBiomarkers(query.trim());
        setBiomarkers(data || []);
      } else {
        const res = await biomarkerService.getBiomarkers();
        setBiomarkers(res.items || []);
      }

      const savedRes = await savedService.getSavedItems('biomarker').catch(() => ({ items: [] }));
      const ids = new Set((savedRes.items || []).map((s) => s.item_id));
      setSavedSymbols(ids);
    } catch (err) {
      setError('Unable to fetch biomarker directory.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchBiomarkers();
  }, []);

  const handleSearch = () => {
    setIsLoading(true);
    fetchBiomarkers(searchQuery);
  };

  const handleClear = () => {
    setSearchQuery('');
    setIsLoading(true);
    fetchBiomarkers('');
  };

  const handleToggleSave = async (bio) => {
    const isSaved = savedSymbols.has(bio.gene_symbol);
    const newSet = new Set(savedSymbols);

    if (isSaved) {
      newSet.delete(bio.gene_symbol);
      setSavedSymbols(newSet);
      await savedService.deleteSavedItem(bio.gene_symbol, 'biomarker').catch(() => {});
    } else {
      newSet.add(bio.gene_symbol);
      setSavedSymbols(newSet);
      await savedService.saveItem({
        item_type: 'biomarker',
        item_id: bio.gene_symbol,
        item_title: `${bio.gene_symbol} (${bio.name})`,
        item_subtitle: bio.associated_disease,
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
        placeholder="Search BRCA1, EGFR, HER2, KRAS..."
      />

      {isLoading && (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading ClinVar & OncoKB biomarkers...</Text>
        </View>
      )}

      {error && !isLoading && (
        <ErrorState message={error} onRetry={() => fetchBiomarkers(searchQuery)} />
      )}

      {!isLoading && !error && biomarkers.length === 0 && (
        <EmptyState
          title="No Biomarkers Found"
          message={`No biomarker entries matched "${searchQuery}".`}
        />
      )}

      {!isLoading && !error && (
        <FlatList
          data={biomarkers}
          keyExtractor={(item) => String(item.id || item.gene_symbol)}
          renderItem={({ item }) => (
            <BiomarkerCard
              biomarker={item}
              isSaved={savedSymbols.has(item.gene_symbol)}
              onPress={() => router.push(`/biomarkers/${item.gene_symbol}`)}
              onSave={handleToggleSave}
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchBiomarkers(searchQuery);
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
