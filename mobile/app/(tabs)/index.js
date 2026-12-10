import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { SearchBar } from '../../components/SearchBar';
import { MetricCard } from '../../components/MetricCard';
import { ResearchChart } from '../../components/ResearchChart';
import { DrugCard } from '../../components/DrugCard';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { analyticsService } from '../../services/analyticsService';
import { drugService } from '../../services/drugService';
import { savedService } from '../../services/savedService';
import { useAppStore } from '../../store/appStore';

export default function HomeDashboard() {
  const router = useRouter();
  const { syncVersion } = useAppStore();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  // Dynamic data states
  const [overview, setOverview] = useState(null);
  const [activityData, setActivityData] = useState([]);
  const [phaseData, setPhaseData] = useState([]);
  const [therapeuticData, setTherapeuticData] = useState([]);
  const [featuredDrugs, setFeaturedDrugs] = useState([]);
  const [savedDrugIds, setSavedDrugIds] = useState(new Set());

  const fetchData = async () => {
    try {
      const [ovRes, actRes, phaseRes, therRes, drugsRes, savedRes] = await Promise.allSettled([
        analyticsService.getOverview(),
        analyticsService.getResearchActivity('30D'),
        analyticsService.getTrialPhases(),
        analyticsService.getTherapeuticAreas(),
        drugService.getDrugs({ limit: 4 }),
        savedService.getSavedItems('drug'),
      ]);

      if (ovRes.status === 'fulfilled') setOverview(ovRes.value);
      if (actRes.status === 'fulfilled') setActivityData(actRes.value.series || []);
      if (phaseRes.status === 'fulfilled') setPhaseData(phaseRes.value.phases || []);
      if (therRes.status === 'fulfilled') setTherapeuticData(therRes.value.areas || []);
      if (drugsRes.status === 'fulfilled') setFeaturedDrugs(drugsRes.value.items || []);
      if (savedRes.status === 'fulfilled') {
        const ids = new Set((savedRes.value.items || []).map((s) => s.item_id));
        setSavedDrugIds(ids);
      }
    } catch (e) {
      console.log('Error fetching dashboard data:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [syncVersion]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleToggleSave = async (drug) => {
    const drugIdStr = String(drug.id);
    const isCurrentlySaved = savedDrugIds.has(drugIdStr);
    const newSet = new Set(savedDrugIds);

    if (isCurrentlySaved) {
      newSet.delete(drugIdStr);
      setSavedDrugIds(newSet);
      try {
        await savedService.deleteSavedItem(drugIdStr, 'drug');
      } catch (e) {}
    } else {
      newSet.add(drugIdStr);
      setSavedDrugIds(newSet);
      try {
        await savedService.saveItem({
          item_type: 'drug',
          item_id: drugIdStr,
          item_title: drug.name,
          item_subtitle: drug.generic_name || drug.drug_class,
        });
      } catch (e) {}
    }
  };

  const moduleCards = [
    {
      title: 'Drug Search',
      subtitle: 'Profiles & Indications',
      icon: 'medical',
      color: '#527A60',
      route: '/drugs',
    },
    {
      title: 'AI Assistant',
      subtitle: 'Ask Drug Intelligence',
      icon: 'chatbubbles',
      color: '#4C7A89',
      route: '/assistant',
    },
    {
      title: 'Clinical Trials',
      subtitle: 'Global Phase I-IV Studies',
      icon: 'git-network',
      color: '#4F8A62',
      route: '/trials',
    },
    {
      title: 'Biomarkers',
      subtitle: 'Scoring & Variants',
      icon: 'finger-print',
      color: '#294B3A',
      route: '/biomarkers',
    },
    {
      title: 'Regulatory',
      subtitle: 'FDA, EMA & Timelines',
      icon: 'shield-checkmark',
      color: '#B5893D',
      route: '/regulatory',
    },
    {
      title: 'Reports',
      subtitle: 'PDF, CSV, Excel Exports',
      icon: 'document-text',
      color: '#527A60',
      route: '/reports',
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Global Search Bar (Tapping navigates to Search Tab) */}
        <SearchBar
          editable={false}
          onPress={() => router.push('/(tabs)/search')}
        />

        {/* Dynamic KPI Cards */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Overview Statistics</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/analytics')}>
            <Text style={styles.sectionLink}>View Analytics</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.kpiRow}>
          <MetricCard
            label="Total Drugs"
            value={overview?.total_drugs ?? 0}
            change="Database"
            trend="up"
            icon="medical-outline"
            onPress={() => router.push('/drugs')}
          />
          <MetricCard
            label="Clinical Trials"
            value={overview?.total_trials ?? 0}
            change="Database"
            trend="up"
            icon="git-network-outline"
            onPress={() => router.push('/trials')}
          />
        </View>

        <View style={[styles.kpiRow, { marginTop: spacing.sm }]}>
          <MetricCard
            label="Biomarkers"
            value={overview?.total_biomarkers ?? 0}
            change="Database"
            trend="up"
            icon="finger-print-outline"
            onPress={() => router.push('/biomarkers')}
          />
          <MetricCard
            label="Regulatory Approvals"
            value={overview?.total_fda_approvals ?? 0}
            change="Database"
            trend="up"
            icon="shield-checkmark-outline"
            onPress={() => router.push('/regulatory')}
          />
        </View>

        {/* Dashboard Navigation Cards Grid */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Intelligence Modules</Text>
        </View>

        <View style={styles.modulesGrid}>
          {moduleCards.map((mod, index) => (
            <TouchableOpacity
              key={index}
              style={styles.moduleCard}
              onPress={() => router.push(mod.route)}
              activeOpacity={0.85}
            >
              <View style={[styles.moduleIconBox, { backgroundColor: mod.color + '15' }]}>
                <Ionicons name={mod.icon} size={22} color={mod.color} />
              </View>
              <Text style={styles.moduleTitle}>{mod.title}</Text>
              <Text style={styles.moduleSubtitle}>{mod.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Dashboard Analytics Charts */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Research Intelligence Analytics</Text>
        </View>

        <ResearchChart
          type="line"
          title="Research Activity Trend"
          subtitle="Monthly pharmacological query index"
          data={activityData}
        />

        <ResearchChart
          type="bar"
          title="Clinical Trial Phase Distribution"
          subtitle="Active protocols categorized by trial stage"
          data={phaseData}
        />

        <ResearchChart
          type="breakdown"
          title="Therapeutic Areas"
          subtitle="Proportion of registered drug indications"
          data={therapeuticData}
        />

        {/* Highlighted Pharmaceutical Drugs */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Featured Pharmaceutical Dossiers</Text>
          <TouchableOpacity onPress={() => router.push('/drugs')}>
            <Text style={styles.sectionLink}>See All</Text>
          </TouchableOpacity>
        </View>

        {featuredDrugs.map((drug) => (
          <DrugCard
            key={drug.id}
            drug={drug}
            isSaved={savedDrugIds.has(String(drug.id))}
            onPress={() => router.push(`/drugs/${drug.id}`)}
            onSave={handleToggleSave}
          />
        ))}

        {/* Bottom space for bottom navigation bar */}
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
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  sectionLink: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '700',
  },
  kpiRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.base - 4,
  },
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
  },
  moduleCard: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  moduleIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  moduleTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  moduleSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
