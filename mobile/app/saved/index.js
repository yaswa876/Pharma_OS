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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../components/SearchBar';
import { EmptyState } from '../../components/EmptyState';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { savedService } from '../../services/savedService';
import { useAppStore } from '../../store/appStore';

const CATEGORIES = ['All', 'Drug', 'Trial', 'Biomarker', 'Regulatory'];

export default function SavedItemsScreen() {
  const router = useRouter();
  const { syncVersion } = useAppStore();
  const [savedItems, setSavedItems] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const fetchSaved = async () => {
    setIsLoading(true);
    try {
      const typeFilter = activeCategory.toLowerCase();
      const res = await savedService.getSavedItems(typeFilter);
      setSavedItems(res.items || []);
    } catch (e) {
      console.log('Error fetching saved:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSaved();
  }, [activeCategory, syncVersion]);

  const handleRemove = async (item) => {
    try {
      await savedService.deleteSavedItem(item.id || item.item_id, item.item_type);
      setSavedItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (e) {}
  };

  const handleNavigate = (item) => {
    const type = (item.item_type || '').toLowerCase();
    if (type === 'drug') {
      router.push(`/drugs/${item.item_id}`);
    } else if (type === 'trial') {
      router.push(`/trials/${item.item_id}`);
    } else if (type === 'biomarker') {
      router.push(`/biomarkers/${item.item_id}`);
    } else if (type === 'regulatory') {
      router.push('/regulatory');
    } else if (type === 'report') {
      router.push('/reports');
    }
  };

  const filteredItems = savedItems.filter((i) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (i.item_title || '').toLowerCase().includes(q) ||
      (i.item_subtitle || '').toLowerCase().includes(q)
    );
  });

  return (
    <View style={styles.container}>
      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        onClear={() => setSearchQuery('')}
        placeholder="Filter your saved intelligence..."
      />

      {/* Category Chips */}
      <View style={styles.chipRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.chip, activeCategory === cat && styles.chipActive]}
              onPress={() => setActiveCategory(cat)}
            >
              <Text style={[styles.chipText, activeCategory === cat && styles.chipTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading saved workspace...</Text>
        </View>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon="bookmark-outline"
          title="No Saved Intelligence"
          message="Bookmark drugs, clinical trials, or biomarkers to access them quickly here."
        />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.itemCard}
              onPress={() => handleNavigate(item)}
              activeOpacity={0.88}
            >
              <View style={styles.iconBox}>
                <Ionicons
                  name={
                    item.item_type === 'drug'
                      ? 'medical'
                      : item.item_type === 'trial'
                      ? 'git-network'
                      : item.item_type === 'biomarker'
                      ? 'finger-print'
                      : 'bookmark'
                  }
                  size={20}
                  color={colors.primary}
                />
              </View>

              <View style={styles.textContainer}>
                <View style={styles.topRow}>
                  <Text style={styles.typeBadge}>{item.item_type.toUpperCase()}</Text>
                </View>
                <Text style={styles.itemTitle} numberOfLines={1}>{item.item_title}</Text>
                {item.item_subtitle && (
                  <Text style={styles.itemSubtitle} numberOfLines={1}>{item.item_subtitle}</Text>
                )}
              </View>

              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => handleRemove(item)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </TouchableOpacity>
            </TouchableOpacity>
          )}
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
  chipRow: {
    paddingVertical: spacing.xs,
  },
  chipScroll: {
    paddingHorizontal: spacing.base,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: colors.card,
    marginRight: 6,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  chipActive: {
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
  centerBox: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  loadingText: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  listContent: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
  },
  itemCard: {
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
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  typeBadge: {
    ...typography.caption,
    fontSize: 9,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  itemTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  itemSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 1,
  },
  deleteBtn: {
    padding: 6,
  },
});
