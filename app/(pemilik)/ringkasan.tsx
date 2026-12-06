import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useIsFocused } from 'expo-router';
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
  AnimatedPopIn,
  type ChartLegendEntry,
  CobaltGradientButton,
  CurvedCobaltHeader,
  Icon,
  MultiSeriesBarChart,
  type MultiSeriesBarItem,
  PressableScale,
  Skeleton,
  TrendLineChart,
  type TrendLinePoint,
  useReducedMotion,
} from '@/components/ui';

type TrendViewMode = 'detail' | 'compact';

const EXP_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * Menghitung naik angka KPI dari 0 ke nilai target secara halus (cubic ease-out)
 * setiap kali kunci animasi berubah; langsung menampilkan target bila Reduce Motion aktif.
 */
function useCountUp(
  target: number,
  replayKey: string,
  reduceMotion: boolean,
  durationMs = 520
): number {
  const [display, setDisplay] = useState<number>(reduceMotion ? target : 0);

  useEffect(() => {
    if (reduceMotion || target <= 0) {
      setDisplay(target);
      return;
    }

    let frameId = 0;
    const startTime = Date.now();
    setDisplay(0);

    const step = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(target * eased);
      setDisplay(nextVal);
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplay(target);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [durationMs, reduceMotion, replayKey, target]);

  return display;
}

function formatShortDateWib(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) {
    return dateStr;
  }
  return `${parts[2]}/${parts[1]}`;
}

export default function RingkasanPemilikScreen() {
  const isFocused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const todayWib = getTodayWibDateString();
  const yesterdayWib = shiftWibDateString(todayWib, -1);

  const [selectedDate, setSelectedDate] = useState<string>(todayWib);
  const [trendMode, setTrendMode] = useState<TrendViewMode>('detail');
  const [focusCycle, setFocusCycle] = useState<number>(0);
  const [trendScrollTick, setTrendScrollTick] = useState<number>(0);
  const prevFocusedRef = useRef<boolean>(isFocused);
  const scrollViewHeightRef = useRef<number>(0);
  const contentStackYRef = useRef<number>(0);
  const trendCardRelYRef = useRef<number>(0);
  const trendRevealedCycleRef = useRef<number>(-1);
  const [segmentInnerWidth, setSegmentInnerWidth] = useState<number>(0);
  const segmentSlideX = useRef(new Animated.Value(0)).current;
  const hasMeasuredSegmentRef = useRef(false);
  const [progressTrackWidth, setProgressTrackWidth] = useState<number>(0);
  const progressReveal = useRef(
    new Animated.Value(reduceMotion ? 1 : 0)
  ).current;

  useEffect(() => {
    if (isFocused && !prevFocusedRef.current) {
      trendRevealedCycleRef.current = -1;
      setFocusCycle((c) => c + 1);
    }
    prevFocusedRef.current = isFocused;
  }, [isFocused]);

  const checkTrendVisibleOnScroll = (scrollY: number) => {
    if (reduceMotion || trendRevealedCycleRef.current === focusCycle) {
      return;
    }
    const viewportH = scrollViewHeightRef.current;
    const trendAbsY = contentStackYRef.current + trendCardRelYRef.current;
    if (viewportH <= 0 || trendAbsY <= 0) {
      return;
    }
    if (scrollY + viewportH >= trendAbsY + 80) {
      trendRevealedCycleRef.current = focusCycle;
      if (scrollY > 24) {
        setTrendScrollTick((t) => t + 1);
      }
    }
  };

  const handleScrollViewLayout = (e: LayoutChangeEvent) => {
    scrollViewHeightRef.current = e.nativeEvent.layout.height;
    checkTrendVisibleOnScroll(0);
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    checkTrendVisibleOnScroll(e.nativeEvent.contentOffset.y);
  };

  useEffect(() => {
    if (segmentInnerWidth <= 0) {
      return;
    }
    const targetX = trendMode === 'detail' ? 0 : segmentInnerWidth / 2;
    if (!hasMeasuredSegmentRef.current || reduceMotion) {
      hasMeasuredSegmentRef.current = true;
      segmentSlideX.setValue(targetX);
      return;
    }
    segmentSlideX.stopAnimation();
    Animated.timing(segmentSlideX, {
      toValue: targetX,
      duration: 220,
      easing: EXP_OUT,
      useNativeDriver: true,
    }).start();
  }, [reduceMotion, segmentInnerWidth, segmentSlideX, trendMode]);

  const handleSegmentedLayout = (e: LayoutChangeEvent) => {
    const inner = Math.max(0, e.nativeEvent.layout.width - 8);
    if (inner > 0 && Math.abs(inner - segmentInnerWidth) > 0.5) {
      setSegmentInnerWidth(inner);
    }
  };

  const handleProgressTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - progressTrackWidth) > 0.5) {
      setProgressTrackWidth(w);
    }
  };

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

  const totalCount = summary?.total ?? 0;
  const doneCount = summary?.done ?? 0;
  const doneRate =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const heroReplayKey = `${focusCycle}_${selectedDate}_${totalCount}_${doneRate}`;
  const displayTotalCount = useCountUp(
    totalCount,
    heroReplayKey,
    reduceMotion,
    520
  );
  const displayDoneRate = useCountUp(
    doneRate,
    heroReplayKey,
    reduceMotion,
    540
  );

  useEffect(() => {
    if (summaryLoading || businessLoading || totalCount <= 0) {
      return;
    }
    if (reduceMotion) {
      progressReveal.setValue(1);
      return;
    }
    progressReveal.setValue(0);
    const anim = Animated.timing(progressReveal, {
      toValue: 1,
      duration: 580,
      easing: EXP_OUT,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [
    businessLoading,
    heroReplayKey,
    progressReveal,
    reduceMotion,
    summaryLoading,
    totalCount,
  ]);

  const isToday = selectedDate === todayWib;
  const isYesterday = selectedDate === yesterdayWib;
  const isRefetching =
    summaryRefetching || hourlyRefetching || weeklyRefetching;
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
    if (isBusy || isToday) {
      return;
    }
    setSelectedDate((prev) => shiftWibDateString(prev, 1));
  }

  if (businessLoading) {
    return (
      <View style={styles.root} accessibilityLabel="Memuat ringkasan laporan">
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Ringkasan"
          titleAccent="Harian"
          subtitle="Memuat statistik operasional..."
          rightSlot={
            <View style={styles.tzBadge}>
              <Text style={styles.tzBadgeText}>WIB</Text>
            </View>
          }
        />
        <View style={styles.bodyContent}>
          <Skeleton width="100%" height={130} radius={24} />
          <View style={styles.threeColRow}>
            <Skeleton width="31%" height={78} radius={18} />
            <Skeleton width="31%" height={78} radius={18} />
            <Skeleton width="31%" height={78} radius={18} />
          </View>
          <Skeleton width="100%" height={200} radius={22} />
        </View>
      </View>
    );
  }

  if (businessError || !business) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Ringkasan"
          titleAccent="Harian"
          subtitle="Statistik operasional usaha"
        />
        <View style={styles.bodyContent}>
          <OfflineBanner />
          <View style={styles.errorCard}>
            <View style={styles.errorIconCircle}>
              <Icon
                name="alert-circle-outline"
                size={28}
                color={theme.colors.danger}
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
            <CobaltGradientButton
              label="Coba Lagi"
              iconLeft="refresh-outline"
              onPress={() => {
                void refetchBusiness();
              }}
              accessibilityLabel="Muat ulang data usaha"
              style={styles.fullWidth}
            />
          </View>
        </View>
      </View>
    );
  }

  const noShowCount = summary?.no_show ?? 0;
  const cancelledCount = summary?.cancelled ?? 0;
  const expiredCount = summary?.expired ?? 0;
  const isEmptyDay = totalCount === 0;
  const clampedDonePct = Math.max(0, Math.min(100, doneRate));
  const targetProgressWidth = (progressTrackWidth * clampedDonePct) / 100;
  const progressTranslateX = progressReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [-targetProgressWidth, 0],
  });
  const hourlyAnimationKey = `${focusCycle}_${selectedDate}`;
  const trendAnimationKey = `${focusCycle}_${trendScrollTick}_${selectedDate}_${trendMode}`;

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
          color: isPeak ? theme.colors.primary : theme.colors.accent,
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
          color: theme.colors.status.called.text,
        },
        {
          key: 'noshow',
          label: 'Tidak Hadir',
          value: item.no_show,
          color: theme.colors.status.approaching.text,
        },
        {
          key: 'other',
          label: 'Batal/Lain',
          value: otherCount,
          color: theme.colors.status.cancelled.text,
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
      color: theme.colors.status.called.text,
    },
    {
      key: 'noshow',
      label: 'Tidak Hadir',
      color: theme.colors.status.approaching.text,
    },
    {
      key: 'other',
      label: 'Batal / Lainnya',
      color: theme.colors.status.cancelled.text,
    },
  ];

  const showAnalyticsMigrationBanner = Boolean(
    hourlyStats?.isMigrationMissing || weeklyTrend?.isMigrationMissing
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <ScrollView
        style={styles.flex}
        onLayout={handleScrollViewLayout}
        onScroll={handleScroll}
        scrollEventThrottle={32}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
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
        {/* 1. CURVED COBALT HERO HEADER + NAVIGATOR TANGGAL */}
        <CurvedCobaltHeader
          eyebrow="Ringkasan Laporan Harian"
          title={business.name}
          rightSlot={
            <View style={styles.tzBadge}>
              <Text style={styles.tzBadgeText}>WIB</Text>
            </View>
          }
        >
          <View style={styles.dateNavWrap}>
            <View style={styles.datePillShell}>
              <PressableScale
                onPress={handlePrevDay}
                disabled={isBusy}
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="Tanggal sebelumnya"
                accessibilityState={{ disabled: isBusy }}
                style={[
                  styles.arrowCircle,
                  isBusy ? styles.disabledOpacity : null,
                ]}
              >
                <Icon
                  name="chevron-back"
                  size={20}
                  color={theme.colors.primary}
                />
              </PressableScale>

              <AnimatedPopIn
                triggerKey={selectedDate}
                offsetY={4}
                fromScale={0.97}
                duration={170}
                style={styles.dateCenter}
              >
                <Text style={styles.dateLabelText} numberOfLines={1}>
                  {formatWibDateLabel(selectedDate)}
                </Text>
                <Text style={styles.dateSubText}>{dateSubTag}</Text>
              </AnimatedPopIn>

              <PressableScale
                onPress={handleNextDay}
                disabled={isBusy || isToday}
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="Tanggal berikutnya"
                accessibilityState={{ disabled: isBusy || isToday }}
                style={[
                  styles.arrowCircle,
                  isBusy || isToday ? styles.disabledOpacity : null,
                ]}
              >
                <Icon
                  name="chevron-forward"
                  size={20}
                  color={theme.colors.primary}
                />
              </PressableScale>
            </View>

            {!isToday ? (
              <View style={styles.resetRow}>
                <PressableScale
                  onPress={() => {
                    if (!isBusy) {
                      setSelectedDate(todayWib);
                    }
                  }}
                  disabled={isBusy}
                  hitSlop={6}
                  scaleTo={0.95}
                  accessibilityRole="button"
                  accessibilityLabel="Kembali ke Hari Ini"
                  style={[
                    styles.resetTodayPill,
                    isBusy ? styles.disabledOpacity : null,
                  ]}
                >
                  <Icon
                    name="today-outline"
                    size={14}
                    color={theme.colors.white}
                  />
                  <Text style={styles.resetTodayText}>Kembali ke Hari Ini</Text>
                </PressableScale>
              </View>
            ) : null}
          </View>
        </CurvedCobaltHeader>

        <View
          style={styles.bodyContent}
          onLayout={(e) => {
            contentStackYRef.current = e.nativeEvent.layout.y;
            checkTrendVisibleOnScroll(0);
          }}
        >
          <OfflineBanner />

          {/* 2. ZONA KONTEN UTAMA (LOADING / ERROR / EMPTY / DATA) */}
          {summaryLoading ? (
            <View
              style={styles.dailyStack}
              accessibilityLabel="Memuat data laporan harian"
            >
              <Skeleton width="100%" height={134} radius={24} />
              <View style={styles.threeColRow}>
                <Skeleton width="31%" height={78} radius={18} />
                <Skeleton width="31%" height={78} radius={18} />
                <Skeleton width="31%" height={78} radius={18} />
              </View>
              <Skeleton width="100%" height={56} radius={18} />
              <Skeleton width="100%" height={200} radius={22} />
            </View>
          ) : summaryError ? (
            <View style={styles.errorCard}>
              <View style={styles.errorIconCircle}>
                <Icon
                  name="alert-circle-outline"
                  size={26}
                  color={theme.colors.danger}
                />
              </View>
              <Text style={styles.errorTitle} accessibilityRole="header">
                Gagal Memuat Ringkasan
              </Text>
              <Text style={styles.errorDesc}>
                {getFriendlyErrorMessage(summaryError)}
              </Text>
              <CobaltGradientButton
                label="Coba Lagi"
                iconLeft="refresh-outline"
                onPress={() => {
                  void handleRefreshAll();
                }}
                accessibilityLabel="Coba lagi memuat ringkasan"
                style={styles.fullWidth}
              />
            </View>
          ) : (
            <View style={styles.contentStack}>
              {isEmptyDay ? (
                /* STATE KOSONG HARIAN (TREN 7 HARI TETAP TAMPIL DI BAWAH) */
                <View style={styles.whiteCard}>
                  <View style={styles.emptyBlock}>
                    <View style={styles.emptyIconCircle}>
                      <Icon
                        name="calendar-outline"
                        size={22}
                        color={theme.colors.primary}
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
                </View>
              ) : (
                /* ZONA METRIK HARIAN + GRAFIK PER JAM */
                <View style={styles.dailyStack}>
                  {/* 2A. HERO KPI CARD + PROGRESS PENYELESAIAN */}
                  <View
                    style={styles.heroKpiCard}
                    accessible
                    accessibilityLabel={`Total ${totalCount} tiket, ${doneCount} selesai atau ${doneRate} persen`}
                  >
                    <View style={styles.heroTopRow}>
                      <View style={styles.heroLeftGroup}>
                        <Text style={styles.heroLabel}>Total Tiket</Text>
                        <Text
                          style={styles.heroValue}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          {displayTotalCount}
                        </Text>
                      </View>

                      <View style={styles.heroRightGroup}>
                        <Text style={styles.heroPctValue}>
                          {displayDoneRate}%
                        </Text>
                        <Text style={styles.heroDoneSub}>
                          {doneCount} selesai
                        </Text>
                      </View>
                    </View>

                    <View
                      style={styles.progressTrack}
                      onLayout={handleProgressTrackLayout}
                      accessible
                      accessibilityRole="progressbar"
                      accessibilityValue={{
                        min: 0,
                        max: 100,
                        now: doneRate,
                      }}
                    >
                      {progressTrackWidth > 0 ? (
                        <Animated.View
                          style={[
                            styles.progressFill,
                            {
                              width: targetProgressWidth,
                              transform: [{ translateX: progressTranslateX }],
                            },
                          ]}
                        />
                      ) : (
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${clampedDonePct}%` },
                          ]}
                        />
                      )}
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

                  {/* 2B. GRID 3-KOLOM METRIK SEKUNDER */}
                  <View style={styles.threeColRow}>
                    <View
                      style={styles.miniTileCard}
                      accessible
                      accessibilityLabel={`Tidak Hadir: ${noShowCount}`}
                    >
                      <Text style={styles.miniTileVal}>{noShowCount}</Text>
                      <View style={styles.miniTileLabelRow}>
                        <View
                          style={[
                            styles.miniDot,
                            {
                              backgroundColor:
                                theme.colors.status.approaching.text,
                            },
                          ]}
                        />
                        <Text style={styles.miniTileLabel} numberOfLines={1}>
                          Tidak Hadir
                        </Text>
                      </View>
                    </View>

                    <View
                      style={styles.miniTileCard}
                      accessible
                      accessibilityLabel={`Dibatalkan: ${cancelledCount}`}
                    >
                      <Text style={styles.miniTileVal}>{cancelledCount}</Text>
                      <View style={styles.miniTileLabelRow}>
                        <View
                          style={[
                            styles.miniDot,
                            {
                              backgroundColor:
                                theme.colors.status.cancelled.text,
                            },
                          ]}
                        />
                        <Text style={styles.miniTileLabel} numberOfLines={1}>
                          Dibatalkan
                        </Text>
                      </View>
                    </View>

                    <View
                      style={styles.miniTileCard}
                      accessible
                      accessibilityLabel={`Kedaluwarsa: ${expiredCount}`}
                    >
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
                  </View>

                  {/* 2C. STRIP RATA-RATA DURASI LAYANAN */}
                  <View
                    style={styles.durationStripCard}
                    accessible
                    accessibilityLabel={`Rata-rata durasi layanan ${avgServiceText}`}
                  >
                    <View style={styles.durationLeft}>
                      <View style={styles.durationIconBubble}>
                        <Icon
                          name="time-outline"
                          size={18}
                          color={theme.colors.primary}
                        />
                      </View>
                      <Text style={styles.durationLabel}>
                        Rata-rata Durasi Layanan
                      </Text>
                    </View>
                    <Text style={styles.durationVal}>{avgServiceText}</Text>
                  </View>

                  {/* 2D. GRAFIK 1: AKTIVITAS PER JAM (GROUPED: MASUK vs SELESAI) */}
                  <View style={styles.chartCard}>
                    <View style={styles.chartHeaderRow}>
                      <View style={styles.mixedHeadingRow}>
                        <Text
                          style={styles.chartTitleSans}
                          accessibilityRole="header"
                        >
                          Aktivitas
                        </Text>
                        <Text style={styles.chartTitleAccent}>Per Jam</Text>
                      </View>

                      {peakHour && peakHour.ticket_count > 0 ? (
                        <View style={styles.peakBadge}>
                          <Icon
                            name="flame-outline"
                            size={12}
                            color={theme.colors.primary}
                          />
                          <Text style={styles.peakBadgeText}>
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
                      animationKey={hourlyAnimationKey}
                      emptyLabel="Belum ada aktivitas antrean per jam pada tanggal ini."
                    />
                  </View>
                </View>
              )}

              {showAnalyticsMigrationBanner ? (
                <View style={styles.migrationCard}>
                  <Icon
                    name="bar-chart-outline"
                    size={18}
                    color={theme.colors.primary}
                  />
                  <Text style={styles.migrationText}>
                    Grafik analitik jam ramai dan tren 7 hari akan aktif setelah
                    migrasi 0005_walkin_recall_and_analytics.sql dijalankan di
                    Supabase.
                  </Text>
                </View>
              ) : null}

              {/* 3. GRAFIK 2: TREN 7 HARI (SELALU TAMPIL + PENGALIH DETAIL / RINGKAS) */}
              <View
                onLayout={(e) => {
                  trendCardRelYRef.current = e.nativeEvent.layout.y;
                  checkTrendVisibleOnScroll(0);
                }}
              >
                <View style={styles.chartCard}>
                  <View style={styles.chartHeaderRow}>
                    <View style={styles.mixedHeadingRow}>
                      <Text
                        style={styles.chartTitleSans}
                        accessibilityRole="header"
                      >
                        Tren
                      </Text>
                      <Text style={styles.chartTitleAccent}>7 Hari</Text>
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

                  {/* Segmented Control Terang dengan kapsul Deep Cobalt meluncur */}
                  <View
                    style={styles.segmentedTrack}
                    onLayout={handleSegmentedLayout}
                    accessibilityRole="tablist"
                    accessibilityLabel="Mode tampilan tren 7 hari"
                  >
                    {segmentInnerWidth > 0 ? (
                      <Animated.View
                        pointerEvents="none"
                        style={[
                          styles.segmentedSliderPill,
                          {
                            width: segmentInnerWidth / 2,
                            transform: [{ translateX: segmentSlideX }],
                          },
                        ]}
                      />
                    ) : null}

                    <PressableScale
                      onPress={() => setTrendMode('detail')}
                      scaleTo={0.97}
                      containerStyle={styles.flex}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: trendMode === 'detail' }}
                      style={[
                        styles.segmentedBtn,
                        trendMode === 'detail' && segmentInnerWidth <= 0
                          ? styles.segmentedBtnActive
                          : null,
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
                    </PressableScale>

                    <PressableScale
                      onPress={() => setTrendMode('compact')}
                      scaleTo={0.97}
                      containerStyle={styles.flex}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: trendMode === 'compact' }}
                      style={[
                        styles.segmentedBtn,
                        trendMode === 'compact' && segmentInnerWidth <= 0
                          ? styles.segmentedBtnActive
                          : null,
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
                    </PressableScale>
                  </View>

                  <AnimatedPopIn
                    triggerKey={trendMode}
                    offsetY={6}
                    fromScale={0.985}
                    duration={190}
                  >
                    {trendMode === 'detail' ? (
                      <MultiSeriesBarChart
                        mode="stacked"
                        items={trendDetailData}
                        legend={trendDetailLegend}
                        height={166}
                        animationKey={trendAnimationKey}
                        emptyLabel="Belum ada riwayat tren 7 hari."
                      />
                    ) : (
                      <TrendLineChart
                        points={trendLinePoints}
                        primaryLabel="Total"
                        secondaryLabel="Selesai"
                        height={186}
                        animationKey={trendAnimationKey}
                        emptyLabel="Belum ada riwayat tren 7 hari."
                      />
                    )}
                  </AnimatedPopIn>
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  flex: {
    flex: 1,
  },
  fullWidth: {
    width: '100%',
  },
  disabledOpacity: {
    opacity: 0.4,
  },
  scrollContent: {
    paddingBottom: theme.spacing.xxl,
  },

  /* ---- HEADER WIB & DATE NAVIGATOR ---- */
  tzBadge: {
    backgroundColor: theme.colors.onPrimaryTranslucent,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  tzBadgeText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11.5,
    color: theme.colors.white,
    letterSpacing: 0.5,
  },
  dateNavWrap: {
    gap: theme.spacing.sm,
  },
  datePillShell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.white,
    borderRadius: theme.radii.pill,
    padding: 5,
    ...theme.shadows.soft,
  },
  arrowCircle: {
    width: 42,
    height: 42,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
  },
  dateLabelText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.ink,
    fontVariant: ['tabular-nums'],
  },
  dateSubText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 11.5,
    lineHeight: 15,
    color: theme.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  resetRow: {
    alignItems: 'center',
  },
  resetTodayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  resetTodayText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.white,
  },

  /* ---- BODY ---- */
  bodyContent: {
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
  contentStack: {
    gap: theme.spacing.lg,
  },
  dailyStack: {
    gap: theme.spacing.md,
  },

  /* ---- ERROR & EMPTY ---- */
  errorCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  errorIconCircle: {
    width: 56,
    height: 56,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.status.cancelled.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 18,
    color: theme.colors.ink,
    textAlign: 'center',
  },
  errorDesc: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.slateText,
    textAlign: 'center',
  },
  whiteCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  emptyBlock: {
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 16,
    color: theme.colors.ink,
    textAlign: 'center',
  },
  emptyDesc: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.slateText,
    textAlign: 'center',
  },

  /* ---- HERO KPI CARD ---- */
  heroKpiCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: 18,
    gap: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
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
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12.5,
    color: theme.colors.slateText,
  },
  heroValue: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 48,
    lineHeight: 50,
    color: theme.colors.primary,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  heroRightGroup: {
    alignItems: 'flex-end',
    gap: 2,
  },
  heroPctValue: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 24,
    lineHeight: 28,
    color: theme.colors.statusInk.called,
    fontVariant: ['tabular-nums'],
  },
  heroDoneSub: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    width: '100%',
    height: 10,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.canvas,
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
    color: theme.colors.slateText,
  },
  heroFootnoteRatio: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.ink,
    fontVariant: ['tabular-nums'],
  },

  /* ---- 3-COL MINI TILES ---- */
  threeColRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm + 2,
  },
  miniTileCard: {
    flex: 1,
    backgroundColor: theme.colors.white,
    borderRadius: 18,
    padding: 12,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  miniTileVal: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 22,
    lineHeight: 28,
    color: theme.colors.ink,
    fontVariant: ['tabular-nums'],
  },
  miniTileLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  miniDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  miniTileLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11,
    color: theme.colors.slateText,
  },

  /* ---- DURATION STRIP ---- */
  durationStripCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  durationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
    flex: 1,
  },
  durationIconBubble: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13.5,
    color: theme.colors.ink,
    flex: 1,
  },
  durationVal: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 16,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },

  /* ---- CHART CARDS ---- */
  chartCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 22,
    padding: 16,
    gap: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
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
    gap: 5,
  },
  chartTitleSans: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  chartTitleAccent: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.primary,
  },
  peakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  peakBadgeText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11.5,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },
  trendChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trendMetaChip: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  trendMetaText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11.5,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },

  /* ---- SEGMENTED CONTROL ---- */
  segmentedTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.canvas,
    borderRadius: theme.radii.pill,
    padding: 4,
    position: 'relative',
  },
  segmentedSliderPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primary,
    ...theme.shadows.soft,
  },
  segmentedBtn: {
    minHeight: 38,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
  },
  segmentedBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  segmentedText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    color: theme.colors.slateText,
  },
  segmentedTextActive: {
    fontFamily: theme.fonts.sansBold,
    color: theme.colors.white,
  },

  /* ---- MIGRATION BANNER ---- */
  migrationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 18,
    padding: 14,
  },
  migrationText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12.5,
    lineHeight: 18,
    color: theme.colors.primary,
  },
});
