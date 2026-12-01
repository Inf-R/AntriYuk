import React, { ComponentRef, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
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
  type ChartLegendEntry,
  GLASS_TAB_BAR_HEIGHT,
  GlassAmbientBackdrop,
  GlassPanel,
  Icon,
  MultiSeriesBarChart,
  type MultiSeriesBarItem,
  TrendLineChart,
  type TrendLinePoint,
} from '@/components/ui';

type TrendViewMode = 'detail' | 'compact';

function formatShortDateWib(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) {
    return dateStr;
  }
  return `${parts[2]}/${parts[1]}`;
}

export default function RingkasanPemilikScreen() {
  const insets = useSafeAreaInsets();
  const backdropRef = useRef<ComponentRef<typeof View> | null>(null);
  const todayWib = getTodayWibDateString();
  const yesterdayWib = shiftWibDateString(todayWib, -1);

  const [selectedDate, setSelectedDate] = useState<string>(todayWib);
  const [trendMode, setTrendMode] = useState<TrendViewMode>('detail');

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
  const isYesterday = selectedDate === yesterdayWib;
  const isRefetching =
    summaryRefetching || hourlyRefetching || weeklyRefetching;
  const isBusy = businessLoading || summaryLoading || isRefetching;

  const floatingBottomClearance =
    Math.max(insets.bottom, theme.spacing.md) +
    GLASS_TAB_BAR_HEIGHT +
    theme.spacing.xl;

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
    if (isBusy || isToday) {
      return;
    }
    setSelectedDate((prev) => shiftWibDateString(prev, 1));
  }

  if (businessLoading) {
    return (
      <View style={styles.root} accessibilityLabel="Memuat ringkasan laporan">
        <StatusBar style="light" />
        <GlassAmbientBackdrop backdropRef={backdropRef} />
        <View
          style={[
            styles.skeletonWrap,
            {
              paddingTop: insets.top + theme.spacing.md,
              paddingBottom: floatingBottomClearance,
            },
          ]}
        >
          <View style={styles.skeletonHeaderRow}>
            <View style={styles.skeletonTitleBar} />
            <View style={styles.skeletonTzBadge} />
          </View>
          <View style={styles.skeletonDatePill} />
          <View style={styles.skeletonHero} />
          <View style={styles.threeColRow}>
            <View style={styles.skeletonSmallTile} />
            <View style={styles.skeletonSmallTile} />
            <View style={styles.skeletonSmallTile} />
          </View>
          <View style={styles.skeletonStrip} />
          <View style={styles.skeletonChart} />
        </View>
      </View>
    );
  }

  if (businessError || !business) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <GlassAmbientBackdrop backdropRef={backdropRef} />
        <View
          style={[
            styles.errorScreenWrap,
            {
              paddingTop: insets.top + theme.spacing.xl,
              paddingBottom: floatingBottomClearance,
            },
          ]}
        >
          <OfflineBanner />
          <GlassPanel
            blurTarget={backdropRef}
            variant="elevated"
            radius={24}
            padding={24}
          >
            <View style={styles.errorCardBody}>
              <View style={styles.errorIconCircle}>
                <Icon
                  name="alert-circle-outline"
                  size={28}
                  color={theme.colors.glass.statusDangerAccent}
                />
              </View>
              <Text style={styles.errorTitle} accessibilityRole="header">
                Gagal Memuat Usaha
              </Text>
              <Text style={styles.errorDesc}>
                {businessError
                  ? getFriendlyErrorMessage(businessError)
                  : 'Data usaha tidak ditemukan.'}
              </Text>
              <Pressable
                onPress={() => {
                  void refetchBusiness();
                }}
                accessibilityRole="button"
                accessibilityLabel="Muat ulang data usaha"
                style={({ pressed }) => [
                  styles.whitePillBtn,
                  pressed ? styles.pressedOpacity : null,
                ]}
              >
                <Icon
                  name="refresh-outline"
                  size={18}
                  color={theme.colors.glass.ctaText}
                />
                <Text style={styles.whitePillBtnText}>Coba Lagi</Text>
              </Pressable>
            </View>
          </GlassPanel>
        </View>
      </View>
    );
  }

  const totalCount = summary?.total ?? 0;
  const doneCount = summary?.done ?? 0;
  const noShowCount = summary?.no_show ?? 0;
  const cancelledCount = summary?.cancelled ?? 0;
  const expiredCount = summary?.expired ?? 0;
  const isEmptyDay = totalCount === 0;
  const doneRate =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const hasAvgService =
    summary?.avg_service_minutes !== null &&
    summary?.avg_service_minutes !== undefined;
  const avgServiceText = hasAvgService
    ? `${Number.isInteger(summary.avg_service_minutes) ? summary.avg_service_minutes : summary.avg_service_minutes?.toFixed(1)} mnt`
    : '—';

  const dateSubTag = isToday
    ? 'Hari Ini'
    : isYesterday
      ? 'Kemarin'
      : selectedDate;

  /* ---- DATA GRAFIK 1: AKTIVITAS PER JAM (GROUPED: MASUK vs SELESAI) ---- */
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

  const hourlyChartData: MultiSeriesBarItem[] = hourlyItems.map((item) => {
    const hourStr = String(item.hour_wib).padStart(2, '0');
    const isPeak = Boolean(
      peakHour &&
        peakHour.ticket_count > 0 &&
        item.hour_wib === peakHour.hour_wib
    );
    return {
      key: String(item.hour_wib),
      label: hourStr,
      tooltipTitle: `Pukul ${hourStr}:00 WIB`,
      highlight: isPeak,
      accessibilityLabel: `Pukul ${hourStr}:00 WIB, masuk ${item.ticket_count}, selesai ${item.done_count}`,
      segments: [
        {
          key: 'in',
          label: 'Masuk',
          value: item.ticket_count,
          color: theme.colors.muted,
        },
        {
          key: 'done',
          label: 'Selesai',
          value: item.done_count,
          color: isPeak
            ? theme.colors.glass.ctaSurface
            : theme.colors.accent,
        },
      ],
    };
  });

  const hourlyLegend: readonly ChartLegendEntry[] = [
    { key: 'in', label: 'Masuk', color: theme.colors.muted },
    { key: 'done', label: 'Selesai', color: theme.colors.accent },
  ];

  /* ---- DATA GRAFIK 2: TREN 7 HARI (DETAIL STATUS / RINGKAS) ---- */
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

  const trendDetailData: MultiSeriesBarItem[] = weeklyItems.map((item) => {
    const shortDate = formatShortDateWib(item.queue_date);
    const otherCount = Math.max(0, item.total - item.done - item.no_show);
    const isSelectedDay = item.queue_date === selectedDate;

    return {
      key: item.queue_date,
      label: shortDate,
      tooltipTitle: `Tanggal ${shortDate}`,
      highlight: isSelectedDay,
      accessibilityLabel: `Tanggal ${shortDate}, selesai ${item.done}, tidak hadir ${item.no_show}, batal atau lainnya ${otherCount}`,
      segments: [
        {
          key: 'done',
          label: 'Selesai',
          value: item.done,
          color: theme.colors.glass.statusOpenDot,
        },
        {
          key: 'noshow',
          label: 'Tidak Hadir',
          value: item.no_show,
          color: theme.colors.glass.statusWarningAccent,
        },
        {
          key: 'other',
          label: 'Batal/Lain',
          value: otherCount,
          color: theme.colors.glass.statusDangerAccent,
        },
      ],
    };
  });

  const trendLinePoints: TrendLinePoint[] = weeklyItems.map((item) => {
    const shortDate = formatShortDateWib(item.queue_date);
    return {
      key: item.queue_date,
      label: shortDate,
      tooltipTitle: `Tanggal ${shortDate}`,
      primaryValue: item.total,
      secondaryValue: item.done,
      highlight: item.queue_date === selectedDate,
      accessibilityLabel: `Tanggal ${shortDate}, total ${item.total}, selesai ${item.done}`,
    };
  });

  const trendDetailLegend: readonly ChartLegendEntry[] = [
    {
      key: 'done',
      label: 'Selesai',
      color: theme.colors.glass.statusOpenDot,
    },
    {
      key: 'noshow',
      label: 'Tidak Hadir',
      color: theme.colors.glass.statusWarningAccent,
    },
    {
      key: 'other',
      label: 'Batal / Lainnya',
      color: theme.colors.glass.statusDangerAccent,
    },
  ];

  const showAnalyticsMigrationBanner = Boolean(
    hourlyStats?.isMigrationMissing || weeklyTrend?.isMigrationMissing
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <GlassAmbientBackdrop backdropRef={backdropRef} />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + theme.spacing.md,
            paddingBottom: floatingBottomClearance,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void handleRefreshAll();
            }}
            tintColor={theme.colors.glass.textPrimary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* 1. HEADER IDENTITAS USAHA + BADGE WIB */}
        <View style={styles.bizHeader}>
          <View style={styles.bizTitleWrap}>
            <Text
              style={styles.bizNameSerif}
              numberOfLines={1}
              accessibilityRole="header"
            >
              {business.name}
            </Text>
            <Text style={styles.bizSubtitle}>Ringkasan Laporan Harian</Text>
          </View>
          <View style={styles.tzGlassBadge}>
            <Text style={styles.tzBadgeText}>WIB</Text>
          </View>
        </View>

        {/* 2. NAVIGASI TANGGAL KAPSUL KACA */}
        <View style={styles.dateNavWrap}>
          <GlassPanel
            blurTarget={backdropRef}
            variant="elevated"
            intensity={40}
            radius={theme.radii.pill}
            padding={5}
          >
            <View style={styles.datePillInner}>
              <Pressable
                onPress={handlePrevDay}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityLabel="Tanggal sebelumnya"
                accessibilityState={{ disabled: isBusy }}
                style={({ pressed }) => [
                  styles.arrowGlassCircle,
                  pressed && !isBusy ? styles.pressedOpacity : null,
                  isBusy ? styles.disabledOpacity : null,
                ]}
              >
                <Icon
                  name="chevron-back"
                  size={20}
                  color={theme.colors.glass.textPrimary}
                />
              </Pressable>

              <View style={styles.dateCenter}>
                <Text style={styles.dateLabelText} numberOfLines={1}>
                  {formatWibDateLabel(selectedDate)}
                </Text>
                <Text style={styles.dateSubText}>{dateSubTag}</Text>
              </View>

              <Pressable
                onPress={handleNextDay}
                disabled={isBusy || isToday}
                accessibilityRole="button"
                accessibilityLabel="Tanggal berikutnya"
                accessibilityState={{ disabled: isBusy || isToday }}
                style={({ pressed }) => [
                  styles.arrowGlassCircle,
                  pressed && !isBusy && !isToday ? styles.pressedOpacity : null,
                  isBusy || isToday ? styles.disabledOpacity : null,
                ]}
              >
                <Icon
                  name="chevron-forward"
                  size={20}
                  color={theme.colors.glass.textPrimary}
                />
              </Pressable>
            </View>
          </GlassPanel>

          {!isToday ? (
            <View style={styles.resetRow}>
              <Pressable
                onPress={() => {
                  if (!isBusy) {
                    setSelectedDate(todayWib);
                  }
                }}
                disabled={isBusy}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Kembali ke Hari Ini"
                style={({ pressed }) => [
                  styles.resetTodayPill,
                  pressed ? styles.pressedOpacity : null,
                  isBusy ? styles.disabledOpacity : null,
                ]}
              >
                <Icon
                  name="today-outline"
                  size={14}
                  color={theme.colors.glass.ctaText}
                />
                <Text style={styles.resetTodayText}>Kembali ke Hari Ini</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <OfflineBanner />

        {/* 3. ZONA KONTEN UTAMA (LOADING / ERROR / EMPTY / DATA) */}
        {summaryLoading ? (
          <View
            style={styles.dailyStack}
            accessibilityLabel="Memuat data laporan harian"
          >
            <View style={styles.skeletonHero} />
            <View style={styles.threeColRow}>
              <View style={styles.skeletonSmallTile} />
              <View style={styles.skeletonSmallTile} />
              <View style={styles.skeletonSmallTile} />
            </View>
            <View style={styles.skeletonStrip} />
            <View style={styles.skeletonChart} />
          </View>
        ) : summaryError ? (
          <GlassPanel
            blurTarget={backdropRef}
            variant="danger"
            radius={24}
            padding={24}
          >
            <View style={styles.errorCardBody}>
              <View style={styles.errorIconCircle}>
                <Icon
                  name="alert-circle-outline"
                  size={26}
                  color={theme.colors.glass.statusDangerAccent}
                />
              </View>
              <Text style={styles.errorTitle} accessibilityRole="header">
                Gagal Memuat Ringkasan
              </Text>
              <Text style={styles.errorDesc}>
                {getFriendlyErrorMessage(summaryError)}
              </Text>
              <Pressable
                onPress={() => {
                  void handleRefreshAll();
                }}
                accessibilityRole="button"
                accessibilityLabel="Coba lagi memuat ringkasan"
                style={({ pressed }) => [
                  styles.whitePillBtn,
                  pressed ? styles.pressedOpacity : null,
                ]}
              >
                <Icon
                  name="refresh-outline"
                  size={18}
                  color={theme.colors.glass.ctaText}
                />
                <Text style={styles.whitePillBtnText}>Coba Lagi</Text>
              </Pressable>
            </View>
          </GlassPanel>
        ) : (
          <View style={styles.contentStack}>
            {isEmptyDay ? (
              /* STATE KOSONG HARIAN (TREN 7 HARI TETAP TAMPIL DI BAWAH) */
              <GlassPanel
                blurTarget={backdropRef}
                variant="default"
                intensity={38}
                radius={24}
                padding={22}
              >
                <View style={styles.emptyBlock}>
                  <View style={styles.emptyIconCircle}>
                    <Icon
                      name="calendar-outline"
                      size={22}
                      color={theme.colors.glass.textSecondary}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>
                    Tidak Ada Aktivitas Antrean
                  </Text>
                  <Text style={styles.emptyDesc}>
                    Belum ada tiket masuk pada{' '}
                    {formatWibDateLabel(selectedDate)}. Tren 7 hari tetap
                    tersedia di bawah.
                  </Text>
                </View>
              </GlassPanel>
            ) : (
              /* ZONA METRIK HARIAN + GRAFIK PER JAM */
              <View style={styles.dailyStack}>
                {/* 3A. HERO KPI CARD + PROGRESS PENYELESAIAN */}
                <GlassPanel
                  blurTarget={backdropRef}
                  variant="elevated"
                  intensity={44}
                  radius={24}
                  padding={18}
                  accessibilityLabel={`Total ${totalCount} tiket, ${doneCount} selesai atau ${doneRate} persen`}
                >
                  <View style={styles.heroCardBody}>
                    <View style={styles.heroTopRow}>
                      <View style={styles.heroLeftGroup}>
                        <Text style={styles.heroLabel}>Total Tiket</Text>
                        <Text
                          style={styles.heroValue}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          {totalCount}
                        </Text>
                      </View>

                      <View style={styles.heroRightGroup}>
                        <Text style={styles.heroPctValue}>{doneRate}%</Text>
                        <Text style={styles.heroDoneSub}>
                          {doneCount} selesai
                        </Text>
                      </View>
                    </View>

                    <View
                      style={styles.progressTrack}
                      accessible
                      accessibilityRole="progressbar"
                      accessibilityValue={{
                        min: 0,
                        max: 100,
                        now: doneRate,
                      }}
                    >
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${Math.max(0, Math.min(100, doneRate))}%` },
                        ]}
                      />
                    </View>

                    <View style={styles.heroFootnoteRow}>
                      <Text style={styles.heroFootnoteText}>
                        Tingkat Penyelesaian
                      </Text>
                      <Text style={styles.heroFootnoteRatio}>
                        {doneCount} / {totalCount} tiket
                      </Text>
                    </View>
                  </View>
                </GlassPanel>

                {/* 3B. GRID 3-KOLOM METRIK SEKUNDER */}
                <View style={styles.threeColRow}>
                  <GlassPanel
                    blurTarget={backdropRef}
                    variant="default"
                    intensity={36}
                    radius={18}
                    padding={12}
                    style={styles.flex}
                    accessibilityLabel={`Tidak Hadir: ${noShowCount}`}
                  >
                    <View style={styles.miniTileBody}>
                      <Text style={styles.miniTileVal}>{noShowCount}</Text>
                      <View style={styles.miniTileLabelRow}>
                        <View
                          style={[
                            styles.miniDot,
                            {
                              backgroundColor:
                                theme.colors.glass.statusWarningAccent,
                            },
                          ]}
                        />
                        <Text style={styles.miniTileLabel} numberOfLines={1}>
                          Tidak Hadir
                        </Text>
                      </View>
                    </View>
                  </GlassPanel>

                  <GlassPanel
                    blurTarget={backdropRef}
                    variant="default"
                    intensity={36}
                    radius={18}
                    padding={12}
                    style={styles.flex}
                    accessibilityLabel={`Dibatalkan: ${cancelledCount}`}
                  >
                    <View style={styles.miniTileBody}>
                      <Text style={styles.miniTileVal}>{cancelledCount}</Text>
                      <View style={styles.miniTileLabelRow}>
                        <View
                          style={[
                            styles.miniDot,
                            {
                              backgroundColor:
                                theme.colors.glass.statusDangerAccent,
                            },
                          ]}
                        />
                        <Text style={styles.miniTileLabel} numberOfLines={1}>
                          Dibatalkan
                        </Text>
                      </View>
                    </View>
                  </GlassPanel>

                  <GlassPanel
                    blurTarget={backdropRef}
                    variant="default"
                    intensity={36}
                    radius={18}
                    padding={12}
                    style={styles.flex}
                    accessibilityLabel={`Kedaluwarsa: ${expiredCount}`}
                  >
                    <View style={styles.miniTileBody}>
                      <Text style={styles.miniTileVal}>{expiredCount}</Text>
                      <View style={styles.miniTileLabelRow}>
                        <View
                          style={[
                            styles.miniDot,
                            { backgroundColor: theme.colors.muted },
                          ]}
                        />
                        <Text style={styles.miniTileLabel} numberOfLines={1}>
                          Kedaluwarsa
                        </Text>
                      </View>
                    </View>
                  </GlassPanel>
                </View>

                {/* 3C. STRIP RATA-RATA DURASI LAYANAN */}
                <GlassPanel
                  blurTarget={backdropRef}
                  variant="default"
                  intensity={36}
                  radius={18}
                  padding={14}
                  accessibilityLabel={`Rata-rata durasi layanan ${avgServiceText}`}
                >
                  <View style={styles.durationStripRow}>
                    <View style={styles.durationLeft}>
                      <View style={styles.durationIconBubble}>
                        <Icon
                          name="time-outline"
                          size={17}
                          color={theme.colors.glass.textPrimary}
                        />
                      </View>
                      <Text style={styles.durationLabel}>
                        Rata-rata Durasi Layanan
                      </Text>
                    </View>
                    <Text style={styles.durationVal}>{avgServiceText}</Text>
                  </View>
                </GlassPanel>

                {/* 3D. GRAFIK 1: AKTIVITAS PER JAM (GROUPED: MASUK vs SELESAI) */}
                <GlassPanel
                  blurTarget={backdropRef}
                  variant="default"
                  intensity={38}
                  radius={22}
                  padding={16}
                >
                  <View style={styles.chartInner}>
                    <View style={styles.chartHeaderRow}>
                      <View style={styles.mixedHeadingRow}>
                        <Text
                          style={styles.chartTitleSans}
                          accessibilityRole="header"
                        >
                          Aktivitas
                        </Text>
                        <Text style={styles.chartTitleSerif}>Per Jam</Text>
                      </View>

                      {peakHour && peakHour.ticket_count > 0 ? (
                        <View style={styles.peakGlassBadge}>
                          <Icon
                            name="flame-outline"
                            size={12}
                            color={theme.colors.glass.textPrimary}
                          />
                          <Text style={styles.peakGlassText}>
                            Puncak {String(peakHour.hour_wib).padStart(2, '0')}
                            :00 · {peakHour.ticket_count}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <MultiSeriesBarChart
                      mode="grouped"
                      items={hourlyChartData}
                      legend={hourlyLegend}
                      height={162}
                      emptyLabel="Belum ada aktivitas antrean per jam pada tanggal ini."
                    />
                  </View>
                </GlassPanel>
              </View>
            )}

            {showAnalyticsMigrationBanner ? (
              <GlassPanel
                blurTarget={backdropRef}
                variant="cobalt"
                radius={18}
                padding={14}
              >
                <View style={styles.migrationRow}>
                  <Icon
                    name="bar-chart-outline"
                    size={18}
                    color={theme.colors.glass.textPrimary}
                  />
                  <Text style={styles.migrationText}>
                    Grafik analitik jam ramai dan tren 7 hari akan aktif setelah
                    migrasi 0005_walkin_recall_and_analytics.sql dijalankan di
                    Supabase.
                  </Text>
                </View>
              </GlassPanel>
            ) : null}

            {/* 4. GRAFIK 2: TREN 7 HARI (SELALU TAMPIL + PENGALIH DETAIL / RINGKAS) */}
            <GlassPanel
              blurTarget={backdropRef}
              variant="default"
              intensity={38}
              radius={22}
              padding={16}
            >
              <View style={styles.chartInner}>
                <View style={styles.chartHeaderRow}>
                  <View style={styles.mixedHeadingRow}>
                    <Text
                      style={styles.chartTitleSans}
                      accessibilityRole="header"
                    >
                      Tren
                    </Text>
                    <Text style={styles.chartTitleSerif}>7 Hari</Text>
                  </View>

                  <View style={styles.trendChipsRow}>
                    <View style={styles.trendMetaChip}>
                      <Text style={styles.trendMetaText}>
                        Total {weeklyTotals.total}
                      </Text>
                    </View>
                    <View style={styles.trendMetaChip}>
                      <Text style={styles.trendMetaText}>
                        Selesai {weeklyDoneRate}%
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Pengalih Segmented Control Kaca */}
                <View
                  style={styles.segmentedTrack}
                  accessibilityRole="tablist"
                  accessibilityLabel="Mode tampilan tren 7 hari"
                >
                  <Pressable
                    onPress={() => setTrendMode('detail')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: trendMode === 'detail' }}
                    style={({ pressed }) => [
                      styles.segmentedBtn,
                      trendMode === 'detail'
                        ? styles.segmentedBtnActive
                        : null,
                      pressed ? styles.pressedOpacity : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentedText,
                        trendMode === 'detail'
                          ? styles.segmentedTextActive
                          : null,
                      ]}
                      numberOfLines={1}
                    >
                      Detail Status
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setTrendMode('compact')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: trendMode === 'compact' }}
                    style={({ pressed }) => [
                      styles.segmentedBtn,
                      trendMode === 'compact'
                        ? styles.segmentedBtnActive
                        : null,
                      pressed ? styles.pressedOpacity : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentedText,
                        trendMode === 'compact'
                          ? styles.segmentedTextActive
                          : null,
                      ]}
                      numberOfLines={1}
                    >
                      Ringkas
                    </Text>
                  </Pressable>
                </View>

                {trendMode === 'detail' ? (
                  <MultiSeriesBarChart
                    mode="stacked"
                    items={trendDetailData}
                    legend={trendDetailLegend}
                    height={166}
                    emptyLabel="Belum ada riwayat tren 7 hari."
                  />
                ) : (
                  <TrendLineChart
                    points={trendLinePoints}
                    primaryLabel="Total"
                    secondaryLabel="Selesai"
                    height={186}
                    emptyLabel="Belum ada riwayat tren 7 hari."
                  />
                )}
              </View>
            </GlassPanel>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.glass.backdropDeep,
  },
  flex: {
    flex: 1,
  },
  pressedOpacity: {
    opacity: 0.78,
  },
  disabledOpacity: {
    opacity: 0.36,
  },

  /* ---- SKELETON ---- */
  skeletonWrap: {
    flex: 1,
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.md,
  },
  skeletonHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skeletonTitleBar: {
    width: '58%',
    height: 30,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.glass.surfaceElevated,
  },
  skeletonTzBadge: {
    width: 48,
    height: 26,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surface,
  },
  skeletonDatePill: {
    width: '100%',
    height: 58,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surface,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },
  skeletonHero: {
    width: '100%',
    height: 128,
    borderRadius: 24,
    backgroundColor: theme.colors.glass.surface,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },
  skeletonSmallTile: {
    flex: 1,
    height: 76,
    borderRadius: 18,
    backgroundColor: theme.colors.glass.surface,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },
  skeletonStrip: {
    width: '100%',
    height: 54,
    borderRadius: 18,
    backgroundColor: theme.colors.glass.surface,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },
  skeletonChart: {
    width: '100%',
    height: 210,
    borderRadius: 22,
    backgroundColor: theme.colors.glass.surface,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },

  /* ---- ERROR ---- */
  errorScreenWrap: {
    flex: 1,
    paddingHorizontal: theme.spacing.screen,
    justifyContent: 'center',
    gap: theme.spacing.lg,
  },
  errorCardBody: {
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  errorIconCircle: {
    width: 54,
    height: 54,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 18,
    lineHeight: 25,
    color: theme.colors.glass.textPrimary,
    textAlign: 'center',
  },
  errorDesc: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
  },
  whitePillBtn: {
    minHeight: 50,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.ctaSurface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    alignSelf: 'stretch',
  },
  whitePillBtnText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.glass.ctaText,
  },

  /* ---- SCROLL & HEADER ---- */
  scrollContent: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.md + 2,
  },
  bizHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  bizTitleWrap: {
    flex: 1,
    gap: 1,
  },
  bizNameSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 29,
    lineHeight: 34,
    color: theme.colors.glass.textPrimary,
  },
  bizSubtitle: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textSecondary,
  },
  tzGlassBadge: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 5,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },
  tzBadgeText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: theme.colors.glass.textPrimary,
  },

  /* ---- DATE NAVIGATOR ---- */
  dateNavWrap: {
    gap: theme.spacing.sm,
  },
  datePillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  arrowGlassCircle: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  dateLabelText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    lineHeight: 20,
    color: theme.colors.glass.textPrimary,
    textAlign: 'center',
  },
  dateSubText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textMuted,
    textAlign: 'center',
  },
  resetRow: {
    alignItems: 'center',
  },
  resetTodayPill: {
    minHeight: 38,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.ctaSurface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resetTodayText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.glass.ctaText,
  },

  /* ---- CONTENT STACKS ---- */
  contentStack: {
    gap: theme.spacing.md + 2,
  },
  dailyStack: {
    gap: theme.spacing.md,
  },

  /* ---- EMPTY DAY ---- */
  emptyBlock: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: theme.spacing.xs,
  },
  emptyIconCircle: {
    width: 46,
    height: 46,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 16,
    color: theme.colors.glass.textPrimary,
    textAlign: 'center',
  },
  emptyDesc: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
  },

  /* ---- HERO KPI CARD ---- */
  heroCardBody: {
    gap: theme.spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  heroLeftGroup: {
    gap: 2,
  },
  heroLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    color: theme.colors.glass.textSecondary,
  },
  heroValue: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -1,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  heroRightGroup: {
    alignItems: 'flex-end',
    gap: 2,
  },
  heroPctValue: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 26,
    lineHeight: 30,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  heroDoneSub: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    color: theme.colors.glass.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.divider,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.accent,
  },
  heroFootnoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroFootnoteText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    color: theme.colors.glass.textMuted,
  },
  heroFootnoteRatio: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.glass.textSecondary,
    fontVariant: ['tabular-nums'],
  },

  /* ---- 3-COLUMN SECONDARY KPI ---- */
  threeColRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm + 2,
  },
  miniTileBody: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  miniTileVal: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 22,
    lineHeight: 28,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  miniTileLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniDot: {
    width: 6,
    height: 6,
    borderRadius: theme.radii.pill,
  },
  miniTileLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 11,
    color: theme.colors.glass.textSecondary,
  },

  /* ---- AVG DURATION STRIP ---- */
  durationStripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  durationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
    flex: 1,
  },
  durationIconBubble: {
    width: 34,
    height: 34,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusCobaltBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 14,
    color: theme.colors.glass.textPrimary,
    flexShrink: 1,
  },
  durationVal: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 16,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
  },

  /* ---- MIGRATION BANNER ---- */
  migrationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm + 2,
  },
  migrationText: {
    flex: 1,
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textPrimary,
  },

  /* ---- CHARTS & SEGMENTED CONTROL ---- */
  chartInner: {
    gap: theme.spacing.md,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  mixedHeadingRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  chartTitleSans: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 16,
    lineHeight: 22,
    color: theme.colors.glass.textPrimary,
  },
  chartTitleSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 22,
    lineHeight: 24,
    color: theme.colors.glass.textPrimary,
  },
  peakGlassBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: theme.spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusCobaltBorder,
  },
  peakGlassText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  trendChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trendMetaChip: {
    paddingHorizontal: theme.spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },
  trendMetaText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11,
    color: theme.colors.glass.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  segmentedTrack: {
    flexDirection: 'row',
    backgroundColor: theme.colors.glass.surfaceMuted,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    padding: 4,
    gap: 4,
  },
  segmentedBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.sm,
  },
  segmentedBtnActive: {
    backgroundColor: theme.colors.glass.ctaSurface,
  },
  segmentedText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
  },
  segmentedTextActive: {
    fontFamily: theme.fonts.sansBold,
    color: theme.colors.glass.ctaText,
  },
});
