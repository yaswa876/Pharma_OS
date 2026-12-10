import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../components/SearchBar';
import { EmptyState } from '../../components/EmptyState';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { regulatoryService } from '../../services/regulatoryService';

const AGENCIES = ['All', 'FDA', 'EMA', 'PMDA', 'MHRA', 'Health Canada'];
const EVENT_TYPES = ['All', 'Approval', 'Label Update', 'Safety Alert', 'Recall'];

export default function RegulatoryIntelligenceScreen() {
  const [records, setRecords] = useState([]);
  const [timeline, setTimeline] = useState(null);
  const [selectedAgency, setSelectedAgency] = useState('All');
  const [selectedEventType, setSelectedEventType] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeView, setActiveView] = useState('Records'); // 'Records' | 'Timeline'
  const [timelineDrug, setTimelineDrug] = useState('Pembrolizumab');
  const [isLoading, setIsLoading] = useState(true);

  const fetchRecords = async () => {
    setIsLoading(true);
    try {
      const params = {};
      if (selectedAgency !== 'All') params.agency = selectedAgency;
      if (selectedEventType !== 'All') params.event_type = selectedEventType;
      if (searchQuery.trim()) params.drug = searchQuery.trim();

      const data = await regulatoryService.getRecords(params);
      setRecords(data || []);
    } catch (e) {
      console.log('Error fetching regulatory records:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTimeline = async (drugName) => {
    try {
      const data = await regulatoryService.getTimeline(drugName);
      setTimeline(data);
    } catch (e) {}
  };

  useEffect(() => {
    fetchRecords();
    fetchTimeline(timelineDrug);
  }, [selectedAgency, selectedEventType]);

  const handleSearch = () => {
    fetchRecords();
    if (searchQuery.trim()) {
      setTimelineDrug(searchQuery.trim());
      fetchTimeline(searchQuery.trim());
    }
  };

  const handleClear = () => {
    setSearchQuery('');
    setSelectedAgency('All');
    setSelectedEventType('All');
    fetchRecords();
  };

  const openOfficialLink = (url) => {
    if (url) {
      Linking.openURL(url).catch(() => {});
    }
  };

  return (
    <View style={styles.container}>
      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        onSubmit={handleSearch}
        onClear={handleClear}
        placeholder="Filter by drug name or agency..."
      />

      {/* View Switcher: All Records vs Drug Timeline */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, activeView === 'Records' && styles.toggleBtnActive]}
          onPress={() => setActiveView('Records')}
        >
          <Ionicons
            name="list-outline"
            size={16}
            color={activeView === 'Records' ? colors.white : colors.textSecondary}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.toggleText, activeView === 'Records' && styles.toggleTextActive]}>
            Regulatory Records ({records.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.toggleBtn, activeView === 'Timeline' && styles.toggleBtnActive]}
          onPress={() => setActiveView('Timeline')}
        >
          <Ionicons
            name="git-commit-outline"
            size={16}
            color={activeView === 'Timeline' ? colors.white : colors.textSecondary}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.toggleText, activeView === 'Timeline' && styles.toggleTextActive]}>
            Approval Timeline
          </Text>
        </TouchableOpacity>
      </View>

      {/* Agency Filter Chips */}
      {activeView === 'Records' && (
        <View style={styles.filterRow}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {AGENCIES.map((ag) => (
              <TouchableOpacity
                key={ag}
                style={[styles.chip, selectedAgency === ag && styles.chipActive]}
                onPress={() => setSelectedAgency(ag)}
              >
                <Text style={[styles.chipText, selectedAgency === ag && styles.chipTextActive]}>{ag}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Main Content */}
      <ScrollView contentContainerStyle={styles.contentScroll} showsVerticalScrollIndicator={false}>
        {isLoading && (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Syncing FDA & EMA regulatory records...</Text>
          </View>
        )}

        {/* --- RECORDS VIEW --- */}
        {!isLoading && activeView === 'Records' && (
          <View>
            {records.length === 0 ? (
              <EmptyState
                title="No Regulatory Records"
                message="No records found for the selected agency and event criteria."
              />
            ) : (
              records.map((rec) => (
                <View key={rec.id} style={styles.recordCard}>
                  <View style={styles.recordHeader}>
                    <Text style={styles.recordDrug}>{rec.drug_name}</Text>
                    <View style={styles.agencyBadge}>
                      <Text style={styles.agencyText}>{rec.agency}</Text>
                    </View>
                  </View>

                  <View style={styles.eventRow}>
                    <View style={[styles.eventPill, rec.event_type.includes('Alert') ? styles.pillAlert : styles.pillApprove]}>
                      <Text style={[styles.eventPillText, rec.event_type.includes('Alert') ? styles.pillTextAlert : styles.pillTextApprove]}>
                        {rec.event_type}
                      </Text>
                    </View>
                    <Text style={styles.recordDate}>{rec.event_date}</Text>
                  </View>

                  <Text style={styles.recordDesc}>{rec.description}</Text>

                  <View style={styles.recordFooter}>
                    <Text style={styles.recordStatus}>Status: {rec.status || 'Official'}</Text>
                    {rec.source_url && (
                      <TouchableOpacity
                        style={styles.linkBtn}
                        onPress={() => openOfficialLink(rec.source_url)}
                      >
                        <Text style={styles.linkText}>Agency Source</Text>
                        <Ionicons name="open-outline" size={13} color={colors.primary} style={{ marginLeft: 3 }} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* --- TIMELINE VIEW --- */}
        {!isLoading && activeView === 'Timeline' && (
          <View style={styles.timelineWrapper}>
            <View style={styles.timelineHeaderCard}>
              <Text style={styles.timelineDrugName}>{timeline?.drug_name || timelineDrug}</Text>
              <Text style={styles.timelineSub}>Discovery to Post-Market Regulatory History</Text>
            </View>

            {timeline?.timeline?.map((step, idx) => (
              <View key={idx} style={styles.timelineStep}>
                <View style={styles.lineCol}>
                  <View style={styles.nodeCircle}>
                    <Text style={styles.nodeNum}>{idx + 1}</Text>
                  </View>
                  {idx < (timeline.timeline.length - 1) && <View style={styles.verticalLine} />}
                </View>

                <View style={styles.stepContentCard}>
                  <View style={styles.stepTop}>
                    <Text style={styles.stepPhase}>{step.phase}</Text>
                    <Text style={styles.stepDate}>{step.date}</Text>
                  </View>
                  <Text style={styles.stepDesc}>{step.description}</Text>
                  <View style={styles.stepBottom}>
                    <Text style={styles.stepAgency}>Authority: {step.agency}</Text>
                    <View style={styles.clearedBadge}>
                      <Text style={styles.clearedText}>{step.status}</Text>
                    </View>
                  </View>
                </View>
              </View>
            ))}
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
  toggleRow: {
    flexDirection: 'row',
    marginHorizontal: spacing.base,
    marginVertical: spacing.xs,
    backgroundColor: colors.card,
    borderRadius: spacing.radiusSmall,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  toggleBtnActive: {
    backgroundColor: colors.primary,
  },
  toggleText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  toggleTextActive: {
    color: colors.white,
  },
  filterRow: {
    paddingVertical: spacing.xs,
  },
  filterScroll: {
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
  contentScroll: {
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
  recordCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginHorizontal: spacing.base,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  recordDrug: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  agencyBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  agencyText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  eventPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 8,
  },
  pillApprove: {
    backgroundColor: colors.successLight,
  },
  pillAlert: {
    backgroundColor: colors.warningLight,
  },
  eventPillText: {
    ...typography.caption,
    fontWeight: '700',
  },
  pillTextApprove: {
    color: colors.success,
  },
  pillTextAlert: {
    color: colors.warning,
  },
  recordDate: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  recordDesc: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: 8,
  },
  recordFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  recordStatus: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  linkText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  timelineWrapper: {
    paddingHorizontal: spacing.base,
  },
  timelineHeaderCard: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginBottom: spacing.base,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowSubtle,
  },
  timelineDrugName: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  timelineSub: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  timelineStep: {
    flexDirection: 'row',
    marginBottom: spacing.base,
  },
  lineCol: {
    alignItems: 'center',
    width: 32,
    marginRight: 10,
  },
  nodeCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  nodeNum: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '800',
  },
  verticalLine: {
    width: 2,
    flex: 1,
    backgroundColor: colors.primaryLight,
    marginTop: -2,
  },
  stepContentCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowSubtle,
  },
  stepTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  stepPhase: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
    flex: 1,
    paddingRight: 6,
  },
  stepDate: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  stepDesc: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 6,
  },
  stepBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  stepAgency: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  clearedBadge: {
    backgroundColor: colors.successLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  clearedText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '700',
    fontSize: 10,
  },
});
