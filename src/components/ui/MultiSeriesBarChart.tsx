/**
 * MultiSeriesBarChart — grafik batang multi-seri murni React Native (tanpa SVG/Canvas)
 * mendukung mode 'grouped' (batang berdampingan) dan 'stacked' (batang bertumpuk),
 * garis kisi Y-axis, legenda terpadu, dan tooltip interaktif saat batang diketuk.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/lib/theme';

export interface ChartSeriesSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

export interface MultiSeriesBarItem {
  key: string;
  label: string;
  /** Judul lengkap saat titik diketuk (mis. "Pukul 11:00 WIB" atau "01/12"). */
  tooltipTitle: string;
  segments: readonly ChartSeriesSegment[];
  highlight?: boolean;
  accessibilityLabel?: string;
}

export interface ChartLegendEntry {
  key: string;
  label: string;
  color: string;
}

export interface MultiSeriesBarChartProps {
  items: readonly MultiSeriesBarItem[];
  mode: 'grouped' | 'stacked';
  legend: readonly ChartLegendEntry[];
  height?: number;
  emptyLabel?: string;
}

export function MultiSeriesBarChart({
  items,
  mode,
  legend,
  height = 166,
  emptyLabel = 'Belum ada data untuk ditampilkan.',
}: MultiSeriesBarChartProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Reset pilihan bila data atau mode berubah
  useEffect(() => {
    setSelectedKey(null);
  }, [mode, items.length]);

  if (items.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyText}>{emptyLabel}</Text>
      </View>
    );
  }

  const rawMax = items.reduce((max, item) => {
    if (mode === 'stacked') {
      const sum = item.segments.reduce((acc, s) => acc + Math.max(0, s.value), 0);
      return Math.max(max, sum);
    }
    const peak = item.segments.reduce((m, s) => Math.max(m, Math.max(0, s.value)), 0);
    return Math.max(max, peak);
  }, 0);

  // Bulatkan skala atas ke kelipatan enak dibaca (min 2 agar garis tengah bersih)
  const scaleMax = rawMax <= 0 ? 4 : rawMax <= 4 ? 4 : Math.ceil(rawMax / 2) * 2;
  const scaleMid = Math.round(scaleMax / 2);

  const plotHeight = Math.max(96, height - 40);
  const isScrollable = items.length > 7;
  const selectedItem = items.find((it) => it.key === selectedKey) ?? null;

  const barsGrid = (
    <View style={[styles.plotRow, isScrollable ? styles.plotRowScrollable : null]}>
      {items.map((item) => {
        const isSelected = selectedKey === item.key;
        const isHighlighted = Boolean(item.highlight) || isSelected;
        const totalStacked = item.segments.reduce(
          (acc, seg) => acc + Math.max(0, seg.value),
          0
        );

        return (
          <Pressable
            key={item.key}
            onPress={() =>
              setSelectedKey((prev) => (prev === item.key ? null : item.key))
            }
            accessibilityRole="button"
            accessibilityLabel={
              item.accessibilityLabel ??
              `${item.tooltipTitle}: ${item.segments
                .map((s) => `${s.label} ${s.value}`)
                .join(', ')}`
            }
            accessibilityState={{ selected: isSelected }}
            style={({ pressed }) => [
              styles.barCol,
              isScrollable ? styles.barColFixed : styles.barColFlex,
              isSelected ? styles.barColSelected : null,
              pressed ? styles.barColPressed : null,
            ]}
          >
            <View style={[styles.barArea, { height: plotHeight }]}>
              {mode === 'grouped' ? (
                <View style={styles.groupedTrack}>
                  {item.segments.map((seg) => {
                    const barH =
                      seg.value > 0
                        ? Math.max(
                            5,
                            Math.round((seg.value / scaleMax) * plotHeight)
                          )
                        : 2;
                    return (
                      <View
                        key={seg.key}
                        style={[
                          styles.groupedBar,
                          {
                            height: barH,
                            backgroundColor:
                              seg.value > 0
                                ? seg.color
                                : theme.colors.glass.divider,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
              ) : (
                <View style={styles.stackedTrack}>
                  {totalStacked === 0 ? (
                    <View style={styles.zeroDash} />
                  ) : (
                    item.segments
                      .filter((seg) => seg.value > 0)
                      .map((seg) => {
                        const segH = Math.max(
                          4,
                          Math.round((seg.value / scaleMax) * plotHeight)
                        );
                        return (
                          <View
                            key={seg.key}
                            style={[
                              styles.stackedSegment,
                              {
                                height: segH,
                                backgroundColor: seg.color,
                              },
                            ]}
                          />
                        );
                      })
                  )}
                </View>
              )}
            </View>

            <Text
              style={[
                styles.xLabel,
                isHighlighted ? styles.xLabelHighlight : null,
              ]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={styles.root}>
      {/* Tooltip interaktif saat batang diketuk */}
      {selectedItem ? (
        <View style={styles.tooltipPill} accessibilityLiveRegion="polite">
          <Text style={styles.tooltipTitle} numberOfLines={1}>
            {selectedItem.tooltipTitle}
          </Text>
          <View style={styles.tooltipValuesRow}>
            {selectedItem.segments.map((seg) => (
              <View key={seg.key} style={styles.tooltipValueItem}>
                <View
                  style={[styles.tooltipDot, { backgroundColor: seg.color }]}
                />
                <Text style={styles.tooltipValueText}>
                  {seg.label}: {seg.value}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Area grafik + garis kisi Y-axis */}
      <View style={styles.chartFrame}>
        <View style={[styles.yAxisCol, { height: plotHeight }]}>
          <Text style={styles.yTick}>{scaleMax}</Text>
          <Text style={styles.yTick}>{scaleMid}</Text>
          <Text style={styles.yTick}>0</Text>
        </View>

        <View style={styles.gridAndBarsWrap}>
          {/* 3 garis kisi horizontal */}
          <View
            pointerEvents="none"
            style={[styles.gridOverlay, { height: plotHeight }]}
          >
            <View style={styles.gridLine} />
            <View style={styles.gridLine} />
            <View style={styles.gridLine} />
          </View>

          {isScrollable ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              {barsGrid}
            </ScrollView>
          ) : (
            barsGrid
          )}
        </View>
      </View>

      {/* Legenda terpadu */}
      {legend.length > 0 ? (
        <View style={styles.legendRow}>
          {legend.map((entry) => (
            <View key={entry.key} style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: entry.color }]}
              />
              <Text style={styles.legendLabel}>{entry.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: theme.spacing.md,
  },
  emptyWrap: {
    paddingVertical: theme.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
  },
  tooltipPill: {
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.borderHighlight,
    borderRadius: theme.radii.button,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: 4,
  },
  tooltipTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.glass.textPrimary,
  },
  tooltipValuesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  tooltipValueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tooltipDot: {
    width: 7,
    height: 7,
    borderRadius: theme.radii.pill,
  },
  tooltipValueText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.glass.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  chartFrame: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  yAxisCol: {
    width: 24,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  yTick: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 10,
    lineHeight: 12,
    color: theme.colors.glass.textMuted,
    fontVariant: ['tabular-nums'],
  },
  gridAndBarsWrap: {
    flex: 1,
    position: 'relative',
  },
  gridOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    justifyContent: 'space-between',
  },
  gridLine: {
    height: 1,
    backgroundColor: theme.colors.glass.divider,
  },
  scrollContent: {
    paddingRight: theme.spacing.xs,
  },
  plotRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    width: '100%',
  },
  plotRowScrollable: {
    width: 'auto',
    minWidth: '100%',
  },
  barCol: {
    alignItems: 'center',
    gap: 6,
    borderRadius: theme.radii.sm,
    paddingVertical: 2,
  },
  barColFlex: {
    flex: 1,
  },
  barColFixed: {
    width: 40,
  },
  barColSelected: {
    backgroundColor: theme.colors.glass.surfaceMuted,
  },
  barColPressed: {
    opacity: 0.78,
  },
  barArea: {
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  groupedTrack: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 3,
    width: '100%',
    paddingHorizontal: 3,
  },
  groupedBar: {
    width: 10,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  stackedTrack: {
    flexDirection: 'column-reverse',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 2,
    width: 20,
  },
  stackedSegment: {
    width: '100%',
    borderRadius: 4,
  },
  zeroDash: {
    width: '100%',
    height: 2,
    borderRadius: 1,
    backgroundColor: theme.colors.glass.divider,
  },
  xLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 10,
    lineHeight: 14,
    color: theme.colors.glass.textMuted,
    fontVariant: ['tabular-nums'],
  },
  xLabelHighlight: {
    fontFamily: theme.fonts.sansBold,
    color: theme.colors.glass.textPrimary,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.lg,
    paddingTop: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: theme.radii.pill,
  },
  legendLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    color: theme.colors.glass.textSecondary,
  },
});
