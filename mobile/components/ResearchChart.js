import React, { useState } from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity, Platform } from 'react-native';
import Svg, { Rect, Path, Line, Circle, Text as SvgText, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';

const { width } = Dimensions.get('window');
const CHART_WIDTH = width - 48;
const CHART_HEIGHT = 160;

const getInteractiveProps = (handler) => {
  if (Platform.OS === 'web') {
    return { onClick: handler, style: { cursor: 'pointer' } };
  }
  return { onPress: handler };
};

export const ResearchChart = ({ type = 'line', data = [], title = 'Research Activity', subtitle = 'Monthly intelligence queries' }) => {
  const [selectedIndex, setSelectedIndex] = useState(null);

  if (!data || data.length === 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.emptyText}>No data points available</Text>
      </View>
    );
  }

  // --- 1. Line/Area Chart ---
  if (type === 'line') {
    const maxValue = Math.max(...data.map((d) => d.value), 100);
    const paddingX = 30;
    const paddingY = 24;
    const availableWidth = CHART_WIDTH - paddingX * 2;
    const availableHeight = CHART_HEIGHT - paddingY * 2;

    const points = data.map((d, i) => {
      const x = paddingX + (i / Math.max(1, data.length - 1)) * availableWidth;
      const y = paddingY + availableHeight - (d.value / maxValue) * availableHeight;
      return { x, y, label: d.label, value: d.value };
    });

    let pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const cx = (prev.x + curr.x) / 2;
      pathD += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }

    const areaD = `${pathD} L ${points[points.length - 1].x} ${CHART_HEIGHT - 10} L ${points[0].x} ${CHART_HEIGHT - 10} Z`;

    return (
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
          {selectedIndex !== null && (
            <View style={styles.highlightBadge}>
              <Text style={styles.highlightText}>
                {points[selectedIndex].label}: {points[selectedIndex].value.toFixed(0)}
              </Text>
            </View>
          )}
        </View>

        <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
          <Defs>
            <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.28" />
              <Stop offset="100%" stopColor={colors.primary} stopOpacity="0.0" />
            </LinearGradient>
          </Defs>

          {/* Horizontal gridlines */}
          {[0.25, 0.5, 0.75, 1].map((ratio, idx) => (
            <Line
              key={idx}
              x1={paddingX}
              y1={paddingY + availableHeight * (1 - ratio)}
              x2={CHART_WIDTH - paddingX}
              y2={paddingY + availableHeight * (1 - ratio)}
              stroke={colors.borderLight}
              strokeWidth="1"
              strokeDasharray="4,4"
            />
          ))}

          {/* Shaded Area */}
          <Path d={areaD} fill="url(#areaGrad)" />

          {/* Primary Trend Line */}
          <Path d={pathD} stroke={colors.primary} strokeWidth="3" fill="none" strokeLinecap="round" />

          {/* Interactive Data points */}
          {points.map((pt, idx) => (
            <G key={idx}>
              <Circle
                cx={pt.x}
                cy={pt.y}
                r={selectedIndex === idx ? 7 : 4.5}
                fill={selectedIndex === idx ? colors.primary : colors.white}
                stroke={colors.primary}
                strokeWidth={selectedIndex === idx ? 3 : 2}
                {...getInteractiveProps(() => setSelectedIndex(idx))}
              />
              <SvgText
                x={pt.x}
                y={CHART_HEIGHT - 6}
                fontSize="10"
                fill={colors.textSecondary}
                textAnchor="middle"
              >
                {pt.label}
              </SvgText>
            </G>
          ))}
        </Svg>
      </View>
    );
  }

  // --- 2. Bar Chart (Phases / Distribution) ---
  if (type === 'bar') {
    const maxValue = Math.max(...data.map((d) => d.value), 10);
    const barWidth = Math.min(36, (CHART_WIDTH - 60) / data.length);

    return (
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
        </View>

        <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
          {data.map((d, i) => {
            const barHeight = (d.value / maxValue) * (CHART_HEIGHT - 45);
            const x = 30 + i * ((CHART_WIDTH - 60) / data.length) + (barWidth / 2);
            const y = CHART_HEIGHT - 26 - barHeight;

            return (
              <G key={i} {...getInteractiveProps(() => setSelectedIndex(i))}>
                <Rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={6}
                  fill={selectedIndex === i ? colors.secondary : colors.primary}
                />
                <SvgText
                  x={x + barWidth / 2}
                  y={y - 5}
                  fontSize="10"
                  fontWeight="bold"
                  fill={colors.textPrimary}
                  textAnchor="middle"
                >
                  {d.value.toFixed(0)}
                </SvgText>
                <SvgText
                  x={x + barWidth / 2}
                  y={CHART_HEIGHT - 8}
                  fontSize="10"
                  fill={colors.textSecondary}
                  textAnchor="middle"
                >
                  {d.label}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </View>
    );
  }

  // --- 3. Progress / Horizontal Breakdown (Therapeutic Areas) ---
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <View style={{ marginTop: spacing.md }}>
        {data.slice(0, 5).map((item, idx) => {
          const pct = item.secondary_value || 20;
          return (
            <View key={idx} style={styles.areaRow}>
              <View style={styles.areaLabels}>
                <Text style={styles.areaName}>{item.label}</Text>
                <Text style={styles.areaCount}>{item.value.toFixed(0)} compounds ({pct}%)</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.min(100, Math.max(8, pct * 2))}%`, backgroundColor: idx % 2 === 0 ? colors.primary : colors.secondary }]} />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    padding: spacing.base,
    marginHorizontal: spacing.base,
    marginBottom: spacing.base,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  highlightBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  highlightText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  emptyText: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  areaRow: {
    marginBottom: 10,
  },
  areaLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  areaName: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  areaCount: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  track: {
    height: 7,
    backgroundColor: colors.background,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
});

export default ResearchChart;
