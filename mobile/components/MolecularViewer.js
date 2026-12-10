import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import Svg, { Rect, Polygon, Line, Circle, Text as SvgText, G } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';

const { width } = Dimensions.get('window');
const CANVAS_WIDTH = width - 48;
const CANVAS_HEIGHT = 220;

export const MolecularViewer = ({ compoundName = 'Aspirin', smiles = '', formula = 'C9H8O4' }) => {
  const [scale, setScale] = useState(1.0);
  const [rotation, setRotation] = useState(0);

  const handleZoomIn = () => setScale((s) => Math.min(s + 0.2, 2.2));
  const handleZoomOut = () => setScale((s) => Math.max(s - 0.2, 0.6));
  const handleRotate = () => setRotation((r) => (r + 45) % 360);
  const handleReset = () => {
    setScale(1.0);
    setRotation(0);
  };

  const isMetformin = (compoundName || '').toLowerCase().includes('metformin') || (smiles || '').includes('C(=N)');

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.infoCol}>
          <Text style={styles.title}>{compoundName}</Text>
          <Text style={styles.formula}>{formula}</Text>
        </View>

        {/* Interactive Controls: Zoom, Rotate, Reset */}
        <View style={styles.controlsRow}>
          <TouchableOpacity style={styles.btn} onPress={handleZoomIn} activeOpacity={0.7}>
            <Ionicons name="add" size={16} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.btn} onPress={handleZoomOut} activeOpacity={0.7}>
            <Ionicons name="remove" size={16} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.btn} onPress={handleRotate} activeOpacity={0.7}>
            <Ionicons name="sync-outline" size={16} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.btn} onPress={handleReset} activeOpacity={0.7}>
            <Ionicons name="contract-outline" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Dynamic 2D Vector Molecular Canvas */}
      <View style={styles.canvasWrapper}>
        <Svg width={CANVAS_WIDTH} height={CANVAS_HEIGHT} viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}>
          <Rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} rx={16} fill="#F4F8F2" />

          <G
            transform={`translate(${CANVAS_WIDTH / 2}, ${CANVAS_HEIGHT / 2}) scale(${scale}) rotate(${rotation}) translate(-${CANVAS_WIDTH / 2}, -${CANVAS_HEIGHT / 2})`}
          >
            {isMetformin ? (
              // Metformin Topology
              <G>
                {/* Bonds */}
                <Line x1="75" y1="85" x2="115" y2="110" stroke="#25382C" strokeWidth="2.5" />
                <Line x1="75" y1="135" x2="115" y2="110" stroke="#25382C" strokeWidth="2.5" />
                <Line x1="125" y1="110" x2="165" y2="110" stroke="#25382C" strokeWidth="2.5" />
                <Line x1="163" y1="110" x2="163" y2="70" stroke="#527A60" strokeWidth="2.5" />
                <Line x1="167" y1="110" x2="167" y2="70" stroke="#527A60" strokeWidth="2.5" />
                <Line x1="175" y1="110" x2="205" y2="110" stroke="#25382C" strokeWidth="2.5" />
                <Line x1="220" y1="110" x2="250" y2="110" stroke="#25382C" strokeWidth="2.5" />
                <Line x1="248" y1="110" x2="248" y2="70" stroke="#527A60" strokeWidth="2.5" />
                <Line x1="252" y1="110" x2="252" y2="70" stroke="#527A60" strokeWidth="2.5" />
                <Line x1="260" y1="110" x2="285" y2="110" stroke="#25382C" strokeWidth="2.5" />

                {/* Atoms */}
                <SvgText x="50" y="88" fontSize="12" fill="#77748B" fontWeight="600">CH3</SvgText>
                <SvgText x="50" y="140" fontSize="12" fill="#77748B" fontWeight="600">CH3</SvgText>
                <Circle cx="120" cy="110" r="7" fill="#527A60" />
                <SvgText x="116" y="114" fontSize="11" fill="#FFFFFF" fontWeight="bold">N</SvgText>
                <SvgText x="156" y="62" fontSize="12" fill="#527A60" fontWeight="bold">NH</SvgText>
                <SvgText x="207" y="114" fontSize="12" fill="#527A60" fontWeight="bold">NH</SvgText>
                <SvgText x="242" y="62" fontSize="12" fill="#527A60" fontWeight="bold">NH</SvgText>
                <SvgText x="288" y="114" fontSize="12" fill="#527A60" fontWeight="bold">NH2</SvgText>
              </G>
            ) : (
              // Aspirin / Standard Aromatic Core
              <G>
                {/* Benzene Ring */}
                <Polygon
                  points="110,65 155,65 178,105 155,145 110,145 88,105"
                  stroke="#25382C"
                  strokeWidth="2.5"
                  fill="#527A60"
                  fillOpacity="0.04"
                />
                <Circle cx="133" cy="105" r="20" stroke="#527A60" strokeWidth="1.5" strokeDasharray="5,3" fill="none" />

                {/* Carboxylic Acid Group */}
                <Line x1="155" y1="65" x2="185" y2="35" stroke="#25382C" strokeWidth="2.5" />
                <Line x1="185" y1="35" x2="215" y2="35" stroke="#25382C" strokeWidth="2.5" />
                <Line x1="183" y1="35" x2="183" y2="10" stroke="#F05268" strokeWidth="2.2" />
                <Line x1="187" y1="35" x2="187" y2="10" stroke="#F05268" strokeWidth="2.2" />
                <Circle cx="185" cy="8" r="5" fill="#F05268" />
                <SvgText x="220" y="40" fontSize="12" fill="#F05268" fontWeight="bold">OH</SvgText>

                {/* Ester Group */}
                <Line x1="155" y1="145" x2="180" y2="170" stroke="#25382C" strokeWidth="2.5" />
                <Circle cx="180" cy="170" r="5" fill="#F05268" />
                <SvgText x="187" y="174" fontSize="11" fill="#F05268" fontWeight="bold">O</SvgText>
                <Line x1="198" y1="170" x2="225" y2="170" stroke="#25382C" strokeWidth="2.5" />
                <Line x1="225" y1="170" x2="250" y2="195" stroke="#25382C" strokeWidth="2.5" />
                <Line x1="223" y1="170" x2="223" y2="145" stroke="#F05268" strokeWidth="2.2" />
                <Line x1="227" y1="170" x2="227" y2="145" stroke="#F05268" strokeWidth="2.2" />
                <Circle cx="225" cy="142" r="5" fill="#F05268" />
                <SvgText x="254" y="200" fontSize="11" fill="#77748B" fontWeight="600">CH3</SvgText>
              </G>
            )}
          </G>

          {/* Coordinate Scale Footnote */}
          <SvgText x="16" y={CANVAS_HEIGHT - 12} fontSize="10" fill="#77748B" fontWeight="500">
            {`Scale: ${(scale * 100).toFixed(0)}%  •  Orientation: ${rotation}°  •  RDKit 2D Layout`}
          </SvgText>
        </Svg>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusLarge,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
    marginBottom: spacing.base,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  infoCol: {
    flex: 1,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  formula: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    marginTop: 2,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  btn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },
  canvasWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    overflow: 'hidden',
  },
});

export default MolecularViewer;
