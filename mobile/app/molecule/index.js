import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { moleculeService } from '../../services/moleculeService';
import { MolecularViewer } from '../../components/MolecularViewer';

const PRESETS = [
  { name: 'Aspirin', smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O' },
  { name: 'Metformin', smiles: 'CN(C)C(=N)NC(=N)N' },
  { name: 'Ibuprofen', smiles: 'CC(C)CC1=CC=C(C=C1)C(C)C(=O)O' },
  { name: 'Sotorasib', smiles: 'CC1=C(C=C(C(=C1)F)C2=NC3=C(C(=O)N2)N=C(N=C3NC4=CC(=C(C=C4)F)O)N5CCN(CC5)C(=O)C=C)F' },
  { name: 'Adagrasib', smiles: 'CC1=NC2=C(C(=N1)N3CCN(CC3)C(=O)C=C)C(=O)N(C2=O)C4=CC(=CC=C4Cl)Cl' },
];

export default function MoleculeAnalyzerScreen() {
  const params = useLocalSearchParams();
  const initialCompound = params.compound || 'Aspirin';
  const initialSmiles = params.smiles || 'CC(=O)OC1=CC=CC=C1C(=O)O';

  const [compoundName, setCompoundName] = useState(initialCompound);
  const [smilesInput, setSmilesInput] = useState(initialSmiles);
  const [properties, setProperties] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const analyze = async (smi, name) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await moleculeService.analyzeMolecule({
        smiles: smi.trim(),
        compound_name: name,
      });
      setProperties(data);
    } catch (e) {
      setError('Cheminformatics engine could not parse molecular SMILES string.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    analyze(smilesInput, compoundName);
  }, []);

  const handleSelectPreset = (preset) => {
    setCompoundName(preset.name);
    setSmilesInput(preset.smiles);
    analyze(preset.smiles, preset.name);
  };

  const handleManualAnalyze = () => {
    if (smilesInput.trim()) {
      analyze(smilesInput, compoundName || 'Custom Molecule');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentScroll} showsVerticalScrollIndicator={false}>
      {/* Search & SMILES Input Card */}
      <View style={styles.inputCard}>
        <Text style={styles.cardHeader}>Molecular Input & SMILES String</Text>
        <Text style={styles.inputSub}>Enter IUPAC SMILES or select a validated pharmacological prototype</Text>

        <TextInput
          style={styles.textInput}
          value={smilesInput}
          onChangeText={setSmilesInput}
          placeholder="e.g. CC(=O)OC1=CC=CC=C1C(=O)O"
          placeholderTextColor={colors.textSecondary}
          multiline
        />

        <TouchableOpacity
          style={styles.analyzeBtn}
          onPress={handleManualAnalyze}
          disabled={isLoading}
          activeOpacity={0.88}
        >
          {isLoading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Ionicons name="sparkles" size={16} color={colors.white} style={{ marginRight: 6 }} />
              <Text style={styles.analyzeBtnText}>Compute Molecular Properties</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Preset Pills */}
        <Text style={styles.presetsLabel}>REFERENCE COMPOUNDS</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetsRow}>
          {PRESETS.map((p, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.presetChip, compoundName === p.name && styles.presetChipActive]}
              onPress={() => handleSelectPreset(p)}
            >
              <Text style={[styles.presetText, compoundName === p.name && styles.presetTextActive]}>
                {p.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Error Message */}
      {error && (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={18} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Interactive 2D Vector Viewer */}
      {properties && (
        <MolecularViewer
          compoundName={properties.compound_name || compoundName}
          smiles={properties.smiles}
          formula={properties.molecular_formula}
        />
      )}

      {/* Calculated Properties Grid */}
      {properties && (
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.cardHeader}>Calculated Physicochemical Properties</Text>
            <View style={styles.sourceTag}>
              <Text style={styles.sourceTagText}>RDKit Algorithmic Engine</Text>
            </View>
          </View>

          <View style={styles.propertiesGrid}>
            <View style={styles.gridItem}>
              <Text style={styles.propLabel}>Formula</Text>
              <Text style={styles.propVal}>{properties.molecular_formula}</Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.propLabel}>Molecular Weight</Text>
              <Text style={styles.propVal}>{properties.molecular_weight.toFixed(2)} g/mol</Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.propLabel}>LogP (Lipophilicity)</Text>
              <Text style={styles.propVal}>{properties.log_p.toFixed(2)}</Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.propLabel}>Polar Surface Area (TPSA)</Text>
              <Text style={styles.propVal}>{properties.tpsa.toFixed(1)} Å²</Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.propLabel}>H-Bond Donors</Text>
              <Text style={styles.propVal}>{properties.h_donors}</Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.propLabel}>H-Bond Acceptors</Text>
              <Text style={styles.propVal}>{properties.h_acceptors}</Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.propLabel}>Rotatable Bonds</Text>
              <Text style={styles.propVal}>{properties.rotatable_bonds}</Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.propLabel}>Heavy Atom Count</Text>
              <Text style={styles.propVal}>{properties.heavy_atoms || 12}</Text>
            </View>
          </View>
        </View>
      )}

      {/* Lipinski's Rule of 5 Evaluation */}
      {properties && (
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.cardHeader}>Lipinski's Rule of 5 (Druglikeness)</Text>
            <View style={[styles.statusBadge, properties.lipinski_passed ? styles.badgeSuccess : styles.badgeWarn]}>
              <Text style={[styles.statusBadgeText, properties.lipinski_passed ? styles.textSuccess : styles.textWarn]}>
                {properties.lipinski_passed ? 'COMPLIANT (Pass)' : `${properties.lipinski_violations} Violations`}
              </Text>
            </View>
          </View>

          <Text style={[styles.bodyText, { marginBottom: spacing.md }]}>
            Evaluation of oral bioavailability based on Christopher Lipinski's pharmacokinetic criteria for drug candidates.
          </Text>

          {properties.lipinski_breakdown?.map((rule, idx) => (
            <View key={idx} style={styles.ruleRow}>
              <View style={styles.ruleLeft}>
                <Ionicons
                  name={rule.passed ? 'checkmark-circle' : 'close-circle'}
                  size={18}
                  color={rule.passed ? colors.success : colors.error}
                  style={{ marginRight: 8 }}
                />
                <View>
                  <Text style={styles.ruleTitle}>{rule.rule}</Text>
                  <Text style={styles.ruleThreshold}>Threshold: {rule.threshold}</Text>
                </View>
              </View>

              <Text style={[styles.ruleValue, !rule.passed && { color: colors.error }]}>
                {rule.value.toFixed(1)}
              </Text>
            </View>
          ))}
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
  inputCard: {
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
  },
  inputSub: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  textInput: {
    backgroundColor: colors.background,
    borderRadius: spacing.radiusSmall,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.md,
    ...typography.bodySmall,
    fontFamily: 'monospace',
    color: colors.textPrimary,
    minHeight: 56,
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: spacing.radiusSmall,
    height: 46,
    marginTop: spacing.md,
    ...spacing.shadowSubtle,
  },
  analyzeBtnText: {
    ...typography.button,
    color: colors.white,
    fontSize: 14,
  },
  presetsLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.8,
    marginTop: spacing.md,
    marginBottom: 6,
  },
  presetsRow: {
    flexDirection: 'row',
    paddingVertical: 2,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: colors.background,
    marginRight: 6,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  presetChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  presetText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  presetTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.errorLight,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.base,
  },
  errorText: {
    ...typography.bodySmall,
    color: colors.error,
    marginLeft: 8,
    flex: 1,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sourceTag: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sourceTagText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    fontSize: 10,
  },
  propertiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '48%',
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.sm,
  },
  propLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  propVal: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeSuccess: {
    backgroundColor: colors.successLight,
  },
  badgeWarn: {
    backgroundColor: colors.warningLight,
  },
  statusBadgeText: {
    ...typography.caption,
    fontWeight: '700',
  },
  textSuccess: {
    color: colors.success,
  },
  textWarn: {
    color: colors.warning,
  },
  bodyText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  ruleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  ruleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ruleTitle: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  ruleThreshold: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  ruleValue: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
