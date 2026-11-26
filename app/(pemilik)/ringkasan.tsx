import React, { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useMyBusiness } from '@/hooks/useMyBusiness';
import {
  formatWibDateLabel,
  getTodayWibDateString,
  shiftWibDateString,
  useOwnerHourlyStats,
  useOwnerSummary,
  useOwnerWeeklyTrend,
} from '@/hooks/useOwnerSession';
import { OfflineBanner } from '@/components/OfflineBanner';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { theme } from '@/lib/theme';
import {
  Banner,
  BarChart,
  Card,
  Chip,
  EmptyState,
  Icon,
  Screen,
  ScreenHeader,
  Skeleton,
  StatTile,
} from '@/components/ui';

function formatShortDateWib(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) {
    return dateStr;
  }
  return `${parts[2]}/${parts[1]}`;
}

export default function RingkasanPemilikScreen() {
  const todayWib = getTodayWibDateString();
  const [selectedDate, setSelectedDate] = useState<string>(todayWib);

  const {
    data: business,
    isLoading: businessLoading,
    error: businessError,
    refetch: refetchBusiness,
  } = useMyBusiness();

  const {
    data: summary,
    isLoading: summaryLoading,
    isRefetching: summaryRefetching,
    error: summaryError,
    refetch: refetchSummary,
  } = useOwnerSummary(business?.id, selectedDate);

  const {
    data: hourlyStats,
    isRefetching: hourlyRefetching,
    refetch: refetchHourly,
  } = useOwnerHourlyStats(business?.id, selectedDate);

  const {
    data: weeklyTrend,
    isRefetching: weeklyRefetching,
    refetch: refetchWeekly,
  } = useOwnerWeeklyTrend(business?.id, selectedDate);

  const isToday = selectedDate === todayWib;
  const isRefetching = summaryRefetching || hourlyRefetching || weeklyRefetching;
  const isBusy = businessLoading || summaryLoading || isRefetching;

  async function handleRefreshAll(): Promise<void> {
    await Promise.all([refetchSummary(), refetchHourly(), refetchWeekly()]);
  }

  function handlePrevDay(): void {
    if (isBusy) {
      return;
    }
    setSelectedDate((prev) => shiftWibDateString(prev, -1));
  }

  function handleNextDay(): void {
    if (isBusy) {
      return;
    }
    setSelectedDate((prev) => shiftWibDateString(prev, 1));
  }

  if (businessLoading) {
    return (
      <Screen header={<ScreenHeader title="Ringkasan Harian" />}>
        <View style={styles.skeletonStack} accessibilityLabel="Memuat ringkasan harian">
          <Skeleton width="100%" height={56} radius={theme.radii.pill} />
          <View style={styles.gridRow}>
            <Skeleton width="48%" height={104} radius={theme.radii.tile} />
            <Skeleton width="48%" height={104} radius={theme.radii.tile} />
          </View>
          <View style={styles.gridRow}>
            <Skeleton width="48%" height={104} radius={theme.radii.tile} />
            <Skeleton width="48%" height={104} radius={theme.radii.tile} />
          </View>
        </View>
      </Screen>
    );
  }

  if (businessError || !business) {
    return (
      <Screen header={<ScreenHeader title="Ringkasan Harian" />}>
        <OfflineBanner />
        <Card>
          <EmptyState
            illustration="empty"
            title="Gagal Memuat Usaha"
            description={
              businessError
                ? getFriendlyErrorMessage(businessError)
                : 'Data usaha tidak ditemukan.'
            }
            actionLabel="Coba Lagi"
            onAction={() => {
              void refetchBusiness();
            }}
          />
        </Card>
      </Screen>
    );
  }

  const hasData = Boolean(summary && summary.total > 0);
  const avgServiceValue =
    summary?.avg_service_minutes !== null &&
    summary?.avg_service_minutes !== undefined
      ? summary.avg_service_minutes.toFixed(1)
      : '-';
  const avgServiceUnit =
    summary?.avg_service_minutes !== null &&
    summary?.avg_service_minutes !== undefined
      ? 'menit'
      : undefined;

  const hourlyItems = hourlyStats?.items ?? [];
  const peakHour = hourlyItems.reduce<(typeof hourlyItems)[number] | null>(
    (best, curr) => {
      if (!best || curr.ticket_count > best.ticket_count) {
        return curr;
      }
      return best;
    },
    null
  );

  const hourlyChartItems = hourlyItems.map((item) => {
    const hourLabel = `${String(item.hour_wib).padStart(2, '0')}:00`;
    return {
      key: String(item.hour_wib),
      label: hourLabel,
      value: item.ticket_count,
      highlight: Boolean(peakHour && item.hour_wib === peakHour.hour_wib),
      accessibilityLabel: `Pukul ${hourLabel} WIB, ${item.ticket_count} tiket`,
    };
  });

  const weeklyItems = weeklyTrend?.items ?? [];
  const weeklyTotals = weeklyItems.reduce(
    (acc, item) => ({
      total: acc.total + item.total,
      done: acc.done + item.done,
    }),
    { total: 0, done: 0 }
  );
  const weeklyDoneRate =
    weeklyTotals.total > 0
      ? Math.round((weeklyTotals.done / weeklyTotals.total) * 100)
      : 0;

  const weeklyChartItems = weeklyItems.map((item) => {
    const shortDate = formatShortDateWib(item.queue_date);
    return {
      key: item.queue_date,
      label: shortDate,
      value: item.total,
      highlight: item.queue_date === selectedDate,
      accessibilityLabel: `Tanggal ${item.queue_date}, total ${item.total} tiket`,
    };
  });

  const showAnalyticsMigrationBanner = Boolean(
    hourlyStats?.isMigrationMissing || weeklyTrend?.isMigrationMissing
  );

  return (
    <Screen
      header={
        <ScreenHeader
          title="Ringkasan Harian"
          eyebrow={business.name}
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => {
            void handleRefreshAll();
          }}
          colors={[theme.colors.primary]}
        />
      }
    >
      <OfflineBanner />

      <View style={styles.contentStack}>
        {/* Pemilih Tanggal Berbentuk Pil dengan Panah */}
        <View style={styles.dateSelectorWrap}>
          <View style={styles.datePillBar}>
            <Pressable
              onPress={handlePrevDay}
              disabled={isBusy}
              accessibilityRole="button"
              accessibilityLabel="Lihat ringkasan hari sebelumnya"
              accessibilityState={{ disabled: isBusy }}
              style={({ pressed }) => [
                styles.arrowCircle,
                pressed && !isBusy ? styles.arrowCirclePressed : null,
                isBusy ? styles.arrowCircleDisabled : null,
              ]}
            >
              <Icon
                name="chevron-back"
                size={20}
                color={isBusy ? theme.colors.muted : theme.colors.ink}
              />
            </Pressable>

            <View style={styles.dateCenter}>
              <View style={styles.dateTitleRow}>
                <Icon
                  name="calendar-outline"
                  size={16}
                  color={theme.colors.accent}
                />
                <Text style={styles.dateLabelText} numberOfLines={1}>
                  {formatWibDateLabel(selectedDate)}
                </Text>
              </View>
              <Text style={styles.dateSubText}>
                {isToday ? 'Hari Ini (WIB)' : `${selectedDate} (WIB)`}
              </Text>
            </View>

            <Pressable
              onPress={handleNextDay}
              disabled={isBusy}
              accessibilityRole="button"
              accessibilityLabel="Lihat ringkasan hari sesudahnya"
              accessibilityState={{ disabled: isBusy }}
              style={({ pressed }) => [
                styles.arrowCircle,
                pressed && !isBusy ? styles.arrowCirclePressed : null,
                isBusy ? styles.arrowCircleDisabled : null,
              ]}
            >
              <Icon
                name="chevron-forward"
                size={20}
                color={isBusy ? theme.colors.muted : theme.colors.ink}
              />
            </Pressable>
          </View>

          {!isToday ? (
            <View style={styles.resetChipRow}>
              <Chip
                label="Kembali ke Hari Ini"
                icon="today-outline"
                active
                disabled={isBusy}
                onPress={() => {
                  if (!isBusy) {
                    setSelectedDate(todayWib);
                  }
                }}
                accessibilityLabel="Kembali ke ringkasan hari ini"
              />
            </View>
          ) : null}
        </View>

        {/* Isi Ringkasan Harian */}
        {summaryLoading ? (
          <View style={styles.skeletonStack} accessibilityLabel="Memuat data ringkasan">
            <View style={styles.gridRow}>
              <Skeleton width="48%" height={104} radius={theme.radii.tile} />
              <Skeleton width="48%" height={104} radius={theme.radii.tile} />
            </View>
            <View style={styles.gridRow}>
              <Skeleton width="48%" height={104} radius={theme.radii.tile} />
              <Skeleton width="48%" height={104} radius={theme.radii.tile} />
            </View>
            <View style={styles.gridRow}>
              <Skeleton width="48%" height={104} radius={theme.radii.tile} />
              <Skeleton width="48%" height={104} radius={theme.radii.tile} />
            </View>
          </View>
        ) : summaryError ? (
          <Banner
            tone="danger"
            title="Gagal Memuat Ringkasan"
            message={getFriendlyErrorMessage(summaryError)}
            actionLabel="Coba Lagi"
            onAction={() => {
              void handleRefreshAll();
            }}
          />
        ) : !hasData ? (
          <Card>
            <EmptyState
              illustration="empty"
              title="Belum ada data"
              description="Belum terdapat tiket antrean yang tercatat pada tanggal ini."
            />
          </Card>
        ) : (
          <View style={styles.metricsGrid}>
            {/* Baris 1: Total Tiket & Selesai */}
            <View style={styles.gridRow}>
              <StatTile
                label="Total Tiket"
                value={summary?.total ?? 0}
                variant="filledPrimary"
                icon="ticket-outline"
              />
              <StatTile
                label="Selesai"
                value={summary?.done ?? 0}
                variant="card"
                icon="checkmark-circle"
                iconTone="success"
              />
            </View>

            {/* Baris 2: Tidak Hadir & Dibatalkan */}
            <View style={styles.gridRow}>
              <StatTile
                label="Tidak Hadir"
                value={summary?.no_show ?? 0}
                variant="card"
                icon="person-remove-outline"
                iconTone="warning"
              />
              <StatTile
                label="Dibatalkan"
                value={summary?.cancelled ?? 0}
                variant="card"
                icon="close-circle"
                iconTone="danger"
              />
            </View>

            {/* Baris 3: Kedaluwarsa & Rata-rata layanan */}
            <View style={styles.gridRow}>
              <StatTile
                label="Kedaluwarsa"
                value={summary?.expired ?? 0}
                variant="card"
                icon="alert-circle-outline"
                iconTone="muted"
              />
              <StatTile
                label="Rata-rata layanan"
                value={avgServiceValue}
                unit={avgServiceUnit}
                variant="filledAccent"
                icon="timer-outline"
              />
            </View>
          </View>
        )}

        {showAnalyticsMigrationBanner ? (
          <Banner
            tone="info"
            icon="bar-chart-outline"
            message="Grafik analitik jam ramai dan tren 7 hari akan aktif setelah migrasi 0005_walkin_recall_and_analytics.sql dijalankan di Supabase."
          />
        ) : null}

        {/* Grafik 1: Distribusi Antrean per Jam (WIB) */}
        <Card style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <View style={styles.chartTitleCol}>
              <Text style={styles.chartTitle} accessibilityRole="header">
                Distribusi Antrean per Jam
              </Text>
              <Text style={styles.chartSubtitle}>
                Jumlah tiket masuk tiap jam (WIB)
              </Text>
            </View>
            {peakHour && peakHour.ticket_count > 0 ? (
              <View style={styles.chartBadge}>
                <Icon
                  name="flame-outline"
                  size={13}
                  color={theme.colors.primary}
                />
                <Text style={styles.chartBadgeText}>
                  Jam tersibuk: {String(peakHour.hour_wib).padStart(2, '0')}:00
                  WIB ({peakHour.ticket_count})
                </Text>
              </View>
            ) : null}
          </View>

          <BarChart
            items={hourlyChartItems}
            height={138}
            emptyLabel="Belum ada aktivitas antrean per jam pada tanggal ini."
          />
        </Card>

        {/* Grafik 2: Tren 7 Hari Terakhir */}
        <Card style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <View style={styles.chartTitleCol}>
              <Text style={styles.chartTitle} accessibilityRole="header">
                Tren 7 Hari Terakhir
              </Text>
              <Text style={styles.chartSubtitle}>
                Perbandingan kunjungan hingga {formatWibDateLabel(selectedDate)}
              </Text>
            </View>
            {weeklyTotals.total > 0 ? (
              <View style={styles.chartBadge}>
                <Text style={styles.chartBadgeText}>
                  Total {weeklyTotals.total} tiket • {weeklyDoneRate}% selesai
                </Text>
              </View>
            ) : null}
          </View>

          <BarChart
            items={weeklyChartItems}
            height={142}
            emptyLabel="Belum ada riwayat tren 7 hari."
          />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  skeletonStack: {
    gap: theme.spacing.md,
  },
  contentStack: {
    gap: theme.spacing.lg,
  },
  dateSelectorWrap: {
    gap: theme.spacing.sm,
  },
  datePillBar: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radii.pill,
    padding: theme.spacing.xs + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    ...theme.shadows.soft,
  },
  arrowCircle: {
    width: theme.sizes.touchMin,
    height: theme.sizes.touchMin,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowCirclePressed: {
    backgroundColor: theme.colors.primarySoft,
  },
  arrowCircleDisabled: {
    opacity: 0.45,
  },
  dateCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dateTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs + 2,
  },
  dateLabelText: {
    ...theme.typography.bodyLgStrong,
    color: theme.colors.ink,
    textAlign: 'center',
  },
  dateSubText: {
    ...theme.typography.caption,
    textAlign: 'center',
  },
  resetChipRow: {
    alignItems: 'center',
  },
  metricsGrid: {
    gap: theme.spacing.md,
  },
  gridRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  chartCard: {
    gap: theme.spacing.md,
  },
  chartHeader: {
    gap: theme.spacing.xs + 2,
  },
  chartTitleCol: {
    gap: 2,
  },
  chartTitle: {
    ...theme.typography.subtitle,
    fontSize: 17,
  },
  chartSubtitle: {
    ...theme.typography.caption,
  },
  chartBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.pill,
  },
  chartBadgeText: {
    ...theme.typography.captionStrong,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },
});
