import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../components/SearchBar';
import { DrugCard } from '../../components/DrugCard';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { drugService } from '../../services/drugService';
import { savedService } from '../../services/savedService';

export default function DrugListScreen() {
  const router = useRouter();
  const [drugs, setDrugs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savedDrugIds, setSavedDrugIds] = useState(new Set());
  const [error, setError] = useState(null);

  const fetchDrugs = async (query = '') => {
    setError(null);
    try {
      let data;
      if (query.trim()) {
        data = await drugService.searchDrugs(query.trim());
        setDrugs(data || []);
      } else {
        const res = await drugService.getDrugs({ limit: 50 });
        setDrugs(res.items || []);
      }
      const savedRes = await savedService.getSavedItems('drug').catch(() => ({ items: [] }));
      const ids = new Set((savedRes.items || []).map((s) => s.item_id));
      setSavedDrugIds(ids);
    } catch (err) {
      setError('Failed to retrieve drug records.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDrugs();
  }, []);

  const handleSearch = () => {
    setIsLoading(true);
    fetchDrugs(searchQuery);
  };

  const handleClear = () => {
    setSearchQuery('');
    setIsLoading(true);
    fetchDrugs('');
  };

  const handleToggleSave = async (drug) => {
    const drugIdStr = String(drug.id);
    const isSaved = savedDrugIds.has(drugIdStr);
    const newSet = new Set(savedDrugIds);

    if (isSaved) {
      newSet.delete(drugIdStr);
      setSavedDrugIds(newSet);
      await savedService.deleteSavedItem(drugIdStr, 'drug').catch(() => {});
    } else {
      newSet.add(drugIdStr);
      setSavedDrugIds(newSet);
      await savedService.saveItem({
        item_type: 'drug',
        item_id: drugIdStr,
        item_title: drug.name,
        item_subtitle: drug.generic_name || drug.drug_class,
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
        placeholder="Search Aspirin, Metformin, Sotorasib..."
      />

      {isLoading && (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Fetching pharmaceutical registry...</Text>
        </View>
      )}

      {error && !isLoading && (
        <ErrorState message={error} onRetry={() => fetchDrugs(searchQuery)} />
      )}

      {!isLoading && !error && drugs.length === 0 && (
        <EmptyState
          title="No Compounds Found"
          message={`No drug records matching "${searchQuery}".`}
        />
      )}

      {!isLoading && !error && (
        <FlatList
          data={drugs}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <DrugCard
              drug={item}
              isSaved={savedDrugIds.has(String(item.id))}
              onPress={() => router.push(`/drugs/${item.id}`)}
              onSave={handleToggleSave}
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchDrugs(searchQuery);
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
