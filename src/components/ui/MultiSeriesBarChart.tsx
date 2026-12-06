/**
 * MultiSeriesBarChart — grafik batang multi-seri murni React Native (tanpa SVG/Canvas)
 * mendukung mode 'grouped' (batang berdampingan) dan 'stacked' (batang bertumpuk),
 * garis kisi Y-axis, legenda terpadu, dan tooltip interaktif saat batang diketuk.
 */
import React, { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { theme } from '@/lib/theme';
import { AnimatedPopIn, PressableScale } from './GlassMotion';
import { useReducedMotion } from './useReducedMotion';

const EXP_OUT = Easing.bezier(0.16, 1, 0.3, 1);

interface AnimatedRiseBarProps {
  height: number;
  delay: number;
  triggerKey: string;
  reduceMotion: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * Mengangkat batang grafik dari garis dasar 0 ke tinggi aktualnya
 * (useNativeDriver: true di dalam kontainer overflow: 'hidden') agar
 * sudut membulat & celah tumpukan tetap presisi tanpa distorsi.
 */
function AnimatedRiseBar({
  height,
  delay,
  triggerKey,
  reduceMotion,
  style,
  children,
}: AnimatedRiseBarProps) {
  const startOffset = reduceMotion || height <= 2 ? 0 : height;
  const translateY = useRef(new Animated.Value(startOffset)).current;
  const opacity = useRef(new Animated.Value(startOffset === 0 ? 1 : 0.15)).current;

  useEffect(() => {
    if (reduceMotion || height <= 2) {
      translateY.setValue(0);
      opacity.setValue(1);
      return;
    }

    translateY.setValue(height);
    opacity.setValue(0.15);

    const anim = Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 480,
        delay,
        easing: EXP_OUT,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, height, opacity, reduceMotion, translateY, triggerKey]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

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
  /** Ubah kunci ini untuk memutar ulang animasi pertumbuhan batang (mis. saat tab fokus atau ganti tanggal). */
  animationKey?: string | number;
  /** Permukaan latar tempat grafik dirender. Default 'light' (kartu putih bersih). */
  surface?: 'light' | 'glass';
}

export function MultiSeriesBarChart({
  items,
  mode,
  legend,
  height = 166,
  emptyLabel = 'Belum ada data untuk ditampilkan.',
  animationKey,
  surface = 'light',
}: MultiSeriesBarChartProps) {
  const isGlass = surface === 'glass';
  const reduceMotion = useReducedMotion();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const dataSignature = useMemo(
    () =>
      items
        .map(
          (item) =>
            `${item.key}:${item.segments.map((s) => s.value).join(',')}`
        )
        .join('|'),
    [items]
  );

  const replayKey = `${animationKey ?? ''}__${mode}__${dataSignature}`;

  // Reset pilihan bila data atau mode berubah
  useEffect(() => {
    setSelectedKey(null);
  }, [mode, items.length, animationKey]);

  if (items.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={[styles.emptyText, isGlass ? styles.emptyTextGlass : null]}>
          {emptyLabel}
        </Text>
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
  const colWaveStep =
    items.length > 1
      ? Math.min(58, Math.max(24, Math.round(300 / (items.length - 1))))
      : 0;

  const barsGrid = (
    <View style={[styles.plotRow, isScrollable ? styles.plotRowScrollable : null]}>
      {items.map((item, colIdx) => {
        const isSelected = selectedKey === item.key;
        const isHighlighted = Boolean(item.highlight) || isSelected;
        const totalStacked = item.segments.reduce(
          (acc, seg) => acc + Math.max(0, seg.value),
          0
        );
        const colDelay = colIdx * colWaveStep;
        const visibleStackedSegs = item.segments
          .filter((seg) => seg.value > 0)
          .map((seg) => ({
            ...seg,
            segH: Math.max(4, Math.round((seg.value / scaleMax) * plotHeight)),
          }));
        const totalStackHeight =
          visibleStackedSegs.reduce((acc, seg) => acc + seg.segH, 0) +
          Math.max(0, visibleStackedSegs.length - 1) * 2;

        return (
          <PressableScale
            key={item.key}
            onPress={() =>
              setSelectedKey((prev) => (prev === item.key ? null : item.key))
            }
            scaleTo={0.95}
            containerStyle={isScrollable ? styles.barColFixed : styles.barColFlex}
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
              isSelected
                ? isGlass
                  ? styles.barColSelectedGlass
                  : styles.barColSelected
                : null,
              pressed ? styles.barColPressed : null,
            ]}
          >
            <View style={[styles.barArea, { height: plotHeight }]}>
              {mode === 'grouped' ? (
                <View style={styles.groupedTrack}>
                  {item.segments.map((seg, segIdx) => {
                    const barH =
                      seg.value > 0
                        ? Math.max(
                            5,
                            Math.round((seg.value / scaleMax) * plotHeight)
                          )
                        : 2;
                    return (
                      <AnimatedRiseBar
                        key={seg.key}
                        height={barH}
                        delay={colDelay + segIdx * 55}
                        triggerKey={replayKey}
                        reduceMotion={reduceMotion}
                      >
                        <View
                          style={[
                            styles.groupedBar,
                            {
                              height: barH,
                              backgroundColor:
                                seg.value > 0
                                  ? seg.color
                                  : isGlass
                                    ? theme.colors.glass.divider
                                    : theme.colors.borderSoft,
                            },
                          ]}
                        />
                      </AnimatedRiseBar>
                    );
                  })}
                </View>
              ) : totalStacked === 0 ? (
                <View style={styles.stackedTrack}>
                  <View
                    style={[
                      styles.zeroDash,
                      isGlass ? styles.zeroDashGlass : null,
                    ]}
                  />
                </View>
              ) : (
                <AnimatedRiseBar
                  height={totalStackHeight}
                  delay={colDelay}
                  triggerKey={replayKey}
                  reduceMotion={reduceMotion}
                  style={styles.stackedTrack}
                >
                  {visibleStackedSegs.map((seg) => (
                    <View
                      key={seg.key}
                      style={[
                        styles.stackedSegment,
                        {
                          height: seg.segH,
                          backgroundColor: seg.color,
                        },
                      ]}
                    />
                  ))}
                </AnimatedRiseBar>
              )}
            </View>

            <Text
              style={[
                styles.xLabel,
                isGlass ? styles.xLabelGlass : null,
                isHighlighted
                  ? isGlass
                    ? styles.xLabelHighlightGlass
                    : styles.xLabelHighlight
                  : null,
              ]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );

  return (
    <View style={styles.root}>
      {/* Tooltip interaktif saat batang diketuk */}
      {selectedItem ? (
        <AnimatedPopIn
          triggerKey={selectedItem.key}
          offsetY={-4}
          fromScale={0.98}
          duration={180}
        >
          <View
            style={[
              styles.tooltipPill,
              isGlass ? styles.tooltipPillGlass : null,
            ]}
            accessibilityLiveRegion="polite"
          >
            <Text
              style={[
                styles.tooltipTitle,
                isGlass ? styles.tooltipTitleGlass : null,
              ]}
              numberOfLines={1}
            >
              {selectedItem.tooltipTitle}
            </Text>
            <View style={styles.tooltipValuesRow}>
              {selectedItem.segments.map((seg) => (
                <View key={seg.key} style={styles.tooltipValueItem}>
                  <View
                    style={[styles.tooltipDot, { backgroundColor: seg.color }]}
                  />
                  <Text
                    style={[
                      styles.tooltipValueText,
                      isGlass ? styles.tooltipValueTextGlass : null,
                    ]}
                  >
                    {seg.label}: {seg.value}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </AnimatedPopIn>
      ) : null}

      {/* Area grafik + garis kisi Y-axis */}
      <View style={styles.chartFrame}>
        <View style={[styles.yAxisCol, { height: plotHeight }]}>
          <Text style={[styles.yTick, isGlass ? styles.yTickGlass : null]}>
            {scaleMax}
          </Text>
          <Text style={[styles.yTick, isGlass ? styles.yTickGlass : null]}>
            {scaleMid}
          </Text>
          <Text style={[styles.yTick, isGlass ? styles.yTickGlass : null]}>0</Text>
        </View>

        <View style={styles.gridAndBarsWrap}>
          {/* 3 garis kisi horizontal */}
          <View
            pointerEvents="none"
            style={[styles.gridOverlay, { height: plotHeight }]}
          >
            <View style={[styles.gridLine, isGlass ? styles.gridLineGlass : null]} />
            <View style={[styles.gridLine, isGlass ? styles.gridLineGlass : null]} />
            <View style={[styles.gridLine, isGlass ? styles.gridLineGlass : null]} />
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
              <Text
                style={[
                  styles.legendLabel,
                  isGlass ? styles.legendLabelGlass : null,
                ]}
              >
                {entry.label}
              </Text>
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
    color: theme.colors.slateText,
    textAlign: 'center',
  },
  emptyTextGlass: {
    color: theme.colors.glass.textSecondary,
  },
  tooltipPill: {
    backgroundColor: theme.colors.primarySoft,
    borderWidth: 1,
    borderColor: theme.colors.statusBorder.info,
    borderRadius: theme.radii.button,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: 4,
  },
  tooltipPillGlass: {
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderColor: theme.colors.glass.borderHighlight,
  },
  tooltipTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.primary,
  },
  tooltipTitleGlass: {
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
    color: theme.colors.ink,
    fontVariant: ['tabular-nums'],
  },
  tooltipValueTextGlass: {
    color: theme.colors.glass.textSecondary,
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
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  yTickGlass: {
    color: theme.colors.glass.textMuted,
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
    backgroundColor: theme.colors.borderSoft,
  },
  gridLineGlass: {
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
    backgroundColor: theme.colors.canvas,
  },
  barColSelectedGlass: {
    backgroundColor: theme.colors.glass.surfaceMuted,
  },
  barColPressed: {
    opacity: 0.78,
  },
  barArea: {
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    overflow: 'hidden',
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
    backgroundColor: theme.colors.borderSoft,
  },
  zeroDashGlass: {
    backgroundColor: theme.colors.glass.divider,
  },
  xLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 10,
    lineHeight: 14,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  xLabelGlass: {
    color: theme.colors.glass.textMuted,
  },
  xLabelHighlight: {
    fontFamily: theme.fonts.sansBold,
    color: theme.colors.primary,
  },
  xLabelHighlightGlass: {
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
    color: theme.colors.slateText,
  },
  legendLabelGlass: {
    color: theme.colors.glass.textSecondary,
  },
});
