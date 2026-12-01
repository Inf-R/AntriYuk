import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/lib/theme';

export interface BarChartItem {
  key: string;
  label: string;
  value: number;
  highlight?: boolean;
  accessibilityLabel?: string;
}

export interface BarChartProps {
  items: readonly BarChartItem[];
  height?: number;
  emptyLabel?: string;
  variant?: 'light' | 'glass';
}

export function BarChart({
  items,
  height = 140,
  emptyLabel = 'Belum ada data untuk ditampilkan.',
  variant = 'light',
}: BarChartProps) {
  const isGlass = variant === 'glass';
  const maxValue = items.reduce(
    (max, item) => (item.value > max ? item.value : max),
    0
  );

  if (items.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text
          style={[styles.emptyText, isGlass ? styles.emptyTextGlass : null]}
        >
          {emptyLabel}
        </Text>
      </View>
    );
  }

  const isScrollable = items.length > 7;
  const maxBarHeight = Math.max(48, height - 42);

  const barsContent = (
    <View
      style={[
        styles.barsRow,
        !isScrollable ? styles.barsRowFull : styles.barsRowScrollable,
      ]}
    >
      {items.map((item) => {
        const ratio = maxValue > 0 ? item.value / maxValue : 0;
        const barHeight =
          item.value > 0
            ? Math.max(6, Math.round(ratio * maxBarHeight))
            : 2;

        const barColor = isGlass
          ? item.highlight
            ? theme.colors.glass.ctaSurface
            : item.value > 0
              ? theme.colors.accent
              : theme.colors.glass.border
          : item.highlight
            ? theme.colors.primary
            : item.value > 0
              ? theme.colors.accent
              : theme.colors.border;

        return (
          <View
            key={item.key}
            style={[
              styles.barCol,
              isScrollable ? styles.barColFixed : styles.barColFlex,
            ]}
            accessible
            accessibilityLabel={
              item.accessibilityLabel ?? `${item.label}: ${item.value}`
            }
          >
            <Text
              style={[
                styles.valueText,
                isGlass ? styles.valueTextGlass : null,
                item.highlight
                  ? isGlass
                    ? styles.valueTextHighlightGlass
                    : styles.valueTextHighlight
                  : null,
                item.value === 0
                  ? isGlass
                    ? styles.valueTextZeroGlass
                    : styles.valueTextZero
                  : null,
              ]}
              numberOfLines={1}
            >
              {item.value}
            </Text>

            <View style={[styles.barTrack, { height: maxBarHeight }]}>
              <View
                style={[
                  styles.barFill,
                  {
                    height: barHeight,
                    backgroundColor: barColor,
                  },
                ]}
              />
            </View>

            <Text
              style={[
                styles.axisLabel,
                isGlass ? styles.axisLabelGlass : null,
                item.highlight
                  ? isGlass
                    ? styles.axisLabelHighlightGlass
                    : styles.axisLabelHighlight
                  : null,
              ]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </View>
        );
      })}
    </View>
  );

  if (isScrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {barsContent}
      </ScrollView>
    );
  }

  return barsContent;
}

const styles = StyleSheet.create({
  emptyWrap: {
    paddingVertical: theme.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    ...theme.typography.caption,
    color: theme.colors.slateText,
    textAlign: 'center',
  },
  scrollContent: {
    paddingRight: theme.spacing.xs,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.xs,
  },
  barsRowFull: {
    width: '100%',
  },
  barsRowScrollable: {
    minWidth: '100%',
  },
  barCol: {
    alignItems: 'center',
    gap: 4,
  },
  barColFlex: {
    flex: 1,
  },
  barColFixed: {
    width: 44,
  },
  valueText: {
    ...theme.typography.captionStrong,
    fontSize: 12,
    color: theme.colors.ink,
    fontVariant: ['tabular-nums'],
  },
  valueTextHighlight: {
    color: theme.colors.primary,
  },
  valueTextZero: {
    color: theme.colors.slateText,
  },
  barTrack: {
    width: '100%',
    maxWidth: 28,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '100%',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  axisLabel: {
    ...theme.typography.caption,
    fontSize: 11,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  axisLabelHighlight: {
    fontWeight: '700',
    color: theme.colors.primary,
  },
  emptyTextGlass: {
    fontFamily: theme.fonts.sansRegular,
    color: theme.colors.glass.textSecondary,
  },
  valueTextGlass: {
    fontFamily: theme.fonts.sansSemiBold,
    fontWeight: undefined,
    color: theme.colors.glass.textSecondary,
  },
  valueTextHighlightGlass: {
    fontFamily: theme.fonts.sansBold,
    fontWeight: undefined,
    color: theme.colors.glass.textPrimary,
  },
  valueTextZeroGlass: {
    color: theme.colors.glass.textMuted,
  },
  axisLabelGlass: {
    fontFamily: theme.fonts.sansMedium,
    fontWeight: undefined,
    color: theme.colors.glass.textMuted,
  },
  axisLabelHighlightGlass: {
    fontFamily: theme.fonts.sansBold,
    fontWeight: undefined,
    color: theme.colors.glass.textPrimary,
  },
});
