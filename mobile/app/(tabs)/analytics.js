import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MetricCard } from '../../components/MetricCard';
import { ResearchChart } from '../../components/ResearchChart';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { analyticsService } from '../../services/analyticsService';
import { reportService } from '../../services/reportService';

const TIME_FILTERS = ['30D', '90D', '1Y', 'ALL'];

export default function AnalyticsScreen() {
  const [activeTimeframe, setActiveTimeframe] = useState('30D');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState('');

  // Analytics datasets
  const [overview, setOverview] = useState(null);
  const [researchActivity, setResearchActivity] = useState([]);
  const [therapeuticAreas, setTherapeuticAreas] = useState([]);
  const [trialPhases, setTrialPhases] = useState([]);
  const [regulatoryActivity, setRegulatoryActivity] = useState([]);

  const loadAnalytics = async () => {
    try {
      const [ov, act, ther, ph, reg] = await Promise.allSettled([
        analyticsService.getOverview(),
        analyticsService.getResearchActivity(activeTimeframe),
        analyticsService.getTherapeuticAreas(),
        analyticsService.getTrialPhases(),
        analyticsService.getRegulatoryActivity(),
      ]);

      if (ov.status === 'fulfilled') setOverview(ov.value);
      if (act.status === 'fulfilled') setResearchActivity(act.value.series || []);
      if (ther.status === 'fulfilled') setTherapeuticAreas(ther.value.areas || []);
      if (ph.status === 'fulfilled') setTrialPhases(ph.value.phases || []);
      if (reg.status === 'fulfilled') setRegulatoryActivity(reg.value.years || []);
    } catch (e) {
      console.log('Error loading analytics:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [activeTimeframe]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAnalytics();
  };

  const handleExportData = async () => {
    setExporting(true);
    setExportMessage('');
    try {
      await reportService.generateReport({
        report_type: 'stratification',
        target_name: 'Analytics Intelligence Summary',
        format: 'CSV',
      });
      setExportMessage('✓ Analytics dataset exported to Reports repository.');
    } catch (e) {
      setExportMessage('Unable to export analytics report right now.');
    } finally {
      setExporting(false);
      setTimeout(() => setExportMessage(''), 4000);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header Bar */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Research Analytics</Text>
          <Text style={styles.subtitle}>Real-time clinical, molecular & regulatory metrics</Text>
        </View>

        <TouchableOpacity
          style={styles.exportBtn}
          onPress={handleExportData}
          disabled={exporting}
          activeOpacity={0.8}
        >
          {exporting ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <Ionicons name="download-outline" size={16} color={colors.white} style={{ marginRight: 4 }} />
              <Text style={styles.exportText}>Export</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Export notification */}
      {exportMessage !== '' && (
        <View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={16} color={colors.success} />
          <Text style={styles.toastText}>{exportMessage}</Text>
        </View>
      )}

      {/* Time Filters */}
      <View style={styles.timeFilterRow}>
        {TIME_FILTERS.map((tf) => (
          <TouchableOpacity
            key={tf}
            style={[styles.timeTab, activeTimeframe === tf && styles.activeTimeTab]}
            onPress={() => setActiveTimeframe(tf)}
            activeOpacity={0.8}
          >
            <Text style={[styles.timeTabText, activeTimeframe === tf && styles.activeTimeTabText]}>
              {tf}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content Scroll */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
        showsVerticalScrollIndicator={false}
      >
        {/* KPI Counter Cards */}
        <View style={styles.kpiRow}>
          <MetricCard
            label="Total Drugs"
            value={overview?.total_drugs ?? 0}
            change="Database"
            trend="up"
            icon="medical-outline"
          />
          <MetricCard
            label="Clinical Trials"
            value={overview?.total_trials ?? 0}
            change="Database"
            trend="up"
            icon="git-network-outline"
          />
        </View>

        <View style={[styles.kpiRow, { marginTop: spacing.sm }]}>
          <MetricCard
            label="Biomarkers"
            value={overview?.total_biomarkers ?? 0}
            change="Database"
            trend="up"
            icon="finger-print-outline"
          />
          <MetricCard
            label="Regulatory Approvals"
            value={overview?.total_fda_approvals ?? 0}
            change="Database"
            trend="up"
            icon="shield-checkmark-outline"
          />
        </View>

        {/* Charts */}
        <View style={{ marginTop: spacing.lg }}>
          <ResearchChart
            type="line"
            title="Research Activity Index"
            subtitle={`Aggregated platform inquiries across ${activeTimeframe}`}
            data={researchActivity}
          />

          <ResearchChart
            type="bar"
            title="Trial Phase Distribution"
            subtitle="Active clinical studies grouped by regulatory phase"
            data={trialPhases}
          />

          <ResearchChart
            type="breakdown"
            title="Therapeutic Indication Distribution"
            subtitle="Molecular targets mapped across disease classes"
            data={therapeuticAreas}
          />

          <ResearchChart
            type="bar"
            title="Annual Regulatory Milestones"
            subtitle="Approvals, safety communications & label changes"
            data={regulatoryActivity}
          />
        </View>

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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: spacing.radiusSmall,
    ...spacing.shadowSubtle,
  },
  exportText: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '700',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.successLight,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    marginHorizontal: spacing.base,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.xs,
  },
  toastText: {
    ...typography.bodySmall,
    color: colors.success,
    fontWeight: '600',
    marginLeft: 6,
  },
  timeFilterRow: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    marginHorizontal: spacing.base,
    marginVertical: spacing.xs,
    borderRadius: spacing.radiusSmall,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  timeTab: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTimeTab: {
    backgroundColor: colors.primary,
  },
  timeTabText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  activeTimeTabText: {
    color: colors.white,
  },
  scrollContent: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  kpiRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.base - 4,
  },
});
