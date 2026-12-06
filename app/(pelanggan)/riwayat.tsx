import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  formatWibDateTime,
  useTicketHistory,
  type TicketHistoryItem,
} from '@/hooks/useCustomerQueue';
import {
  formatWibDateLabel,
  formatWibTimeOnly,
  getTodayWibDateString,
  shiftWibDateString,
} from '@/hooks/useOwnerSession';
import { useOnline } from '@/hooks/useOnline';
import { OfflineBanner } from '@/components/OfflineBanner';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { theme } from '@/lib/theme';
import type { TicketStatus } from '@/types/database';
import {
  Banner,
  CurvedCobaltHeader,
  EmptyState,
  Icon,
  IconName,
  PillStatus,
  PressableScale,
  Skeleton,
  StatusPill,
} from '@/components/ui';

function getHistoryStatusVisual(status: TicketStatus): {
  pillStatus: PillStatus;
  icon: IconName;
  iconColor: string;
  iconBg: string;
} {
  switch (status) {
    case 'waiting':
      return {
        pillStatus: 'waiting',
        icon: 'time-outline',
        iconColor: theme.colors.slateText,
        iconBg: theme.colors.status.waiting.background,
      };
    case 'called':
      return {
        pillStatus: 'called',
        icon: 'megaphone-outline',
        iconColor: theme.colors.status.called.text,
        iconBg: theme.colors.status.called.background,
      };
    case 'done':
      return {
        pillStatus: 'done',
        icon: 'checkmark-circle',
        iconColor: theme.colors.status.called.text,
        iconBg: theme.colors.status.called.background,
      };
    case 'cancelled':
      return {
        pillStatus: 'cancelled',
        icon: 'close-circle-outline',
        iconColor: theme.colors.status.cancelled.text,
        iconBg: theme.colors.status.cancelled.background,
      };
    case 'no_show':
      return {
        pillStatus: 'no_show',
        icon: 'person-remove-outline',
        iconColor: theme.colors.status.cancelled.text,
        iconBg: theme.colors.status.cancelled.background,
      };
    case 'expired':
      return {
        pillStatus: 'expired',
        icon: 'alert-circle-outline',
        iconColor: theme.colors.slateText,
        iconBg: theme.colors.canvas,
      };
  }
}

function getWibDateGroupLabel(
  isoString: string,
  todayWib: string,
  yesterdayWib: string
): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return 'Riwayat';
  }
  const dateKey = getTodayWibDateString(parsed);
  if (dateKey === todayWib) {
    return 'Hari Ini';
  }
  if (dateKey === yesterdayWib) {
    return 'Kemarin';
  }
  return formatWibDateLabel(dateKey);
}

export default function RiwayatPelangganScreen() {
  const { isOnline } = useOnline();
  const {
    data,
    isLoading,
    isRefetching,
    isFetchingNextPage,
    hasNextPage,
    error,
    refetch,
    fetchNextPage,
  } = useTicketHistory();

  const items = data?.pages.flat() ?? [];
  const todayWib = getTodayWibDateString();
  const yesterdayWib = shiftWibDateString(todayWib, -1);

  function renderHistoryItem({
    item,
    index,
  }: {
    item: TicketHistoryItem;
    index: number;
  }) {
    const visual = getHistoryStatusVisual(item.status);
    const currentGroup = getWibDateGroupLabel(
      item.createdAt,
      todayWib,
      yesterdayWib
    );
    const prevItem = index > 0 ? items[index - 1] : undefined;
    const prevGroup = prevItem
      ? getWibDateGroupLabel(prevItem.createdAt, todayWib, yesterdayWib)
      : null;
    const showGroupHeader = currentGroup !== prevGroup;

    return (
      <View style={styles.itemWrapper}>
        {showGroupHeader ? (
          <Text style={styles.groupHeader} accessibilityRole="header">
            {currentGroup}
          </Text>
        ) : null}

        <View style={styles.historyCard}>
          <View style={styles.rowBetween}>
            <View
              style={[styles.statusCircle, { backgroundColor: visual.iconBg }]}
            >
              <Icon name={visual.icon} size={22} color={visual.iconColor} />
            </View>

            <View style={styles.businessInfo}>
              <Text style={styles.businessName} numberOfLines={1}>
                {item.businessName}
              </Text>
              <Text style={styles.dateText}>
                Pukul {formatWibTimeOnly(item.createdAt)} ·{' '}
                {formatWibDateTime(item.createdAt)}
              </Text>
              <View style={styles.pillRow}>
                <StatusPill status={visual.pillStatus} size="sm" />
              </View>
            </View>

            <View style={styles.numberChip}>
              <Text style={styles.numberChipLabel}>Nomor</Text>
              <Text style={styles.numberChipValue}>{item.number}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Riwayat"
          titleAccent="Antrean"
          subtitle="Catatan tiket antrean Anda sebelumnya"
        />
        <View
          style={styles.skeletonList}
          accessibilityLabel="Memuat riwayat antrean"
        >
          {[0, 1, 2, 3].map((key) => (
            <View key={key} style={styles.historyCard}>
              <View style={styles.rowBetween}>
                <Skeleton width={44} height={44} radius={theme.radii.pill} />
                <View style={styles.skeletonTexts}>
                  <Skeleton width="60%" height={18} />
                  <Skeleton width="45%" height={14} />
                </View>
                <Skeleton width={56} height={48} radius={14} />
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Riwayat"
          titleAccent="Antrean"
          subtitle="Catatan tiket antrean Anda sebelumnya"
        />
        <View style={styles.errorWrap}>
          <OfflineBanner />
          <Banner
            tone="danger"
            title="Gagal Memuat Riwayat"
            message={getFriendlyErrorMessage(error)}
            actionLabel="Coba Lagi"
            onAction={() => {
              void refetch();
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <CurvedCobaltHeader
        title="Riwayat"
        titleAccent="Antrean"
        subtitle="Catatan tiket antrean Anda sebelumnya"
        rightSlot={
          items.length > 0 ? (
            <View style={styles.headerCountBadge}>
              <Text style={styles.headerCountText}>{items.length} tiket</Text>
            </View>
          ) : null
        }
      />

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderHistoryItem}
        ListHeaderComponent={<OfflineBanner />}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isFetchingNextPage}
            onRefresh={() => {
              void refetch();
            }}
            colors={[theme.colors.primary]}
          />
        }
        onEndReachedThreshold={0.3}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            void fetchNextPage();
          }
        }}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <EmptyState
              illustration="empty"
              title="Belum Ada Riwayat Antrean"
              description="Semua nomor antrean yang pernah Anda ambil akan tercatat di sini."
            />
          </View>
        }
        ListFooterComponent={
          hasNextPage ? (
            <PressableScale
              onPress={() => {
                void fetchNextPage();
              }}
              disabled={isFetchingNextPage || !isOnline}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel="Muat lebih banyak riwayat antrean"
              accessibilityState={{
                disabled: isFetchingNextPage || !isOnline,
                busy: isFetchingNextPage,
              }}
              style={[
                styles.loadMorePill,
                isFetchingNextPage || !isOnline ? styles.disabledOpacity : null,
              ]}
            >
              {isFetchingNextPage ? (
                <ActivityIndicator color={theme.colors.primary} />
              ) : (
                <>
                  <Icon
                    name="refresh"
                    size={17}
                    color={theme.colors.primary}
                  />
                  <Text style={styles.loadMoreText}>Muat Lebih Banyak</Text>
                </>
              )}
            </PressableScale>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  headerCountBadge: {
    backgroundColor: theme.colors.onPrimaryTranslucent,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  headerCountText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.white,
    fontVariant: ['tabular-nums'],
  },
  listContent: {
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  errorWrap: {
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  skeletonList: {
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  skeletonTexts: {
    flex: 1,
    gap: theme.spacing.sm,
  },
  itemWrapper: {
    gap: theme.spacing.xs + 2,
  },
  groupHeader: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12.5,
    letterSpacing: 0.3,
    color: theme.colors.slateText,
    marginTop: theme.spacing.xs,
    paddingHorizontal: 4,
  },
  historyCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 22,
    padding: theme.spacing.md + 2,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  emptyCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: theme.spacing.xl,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  statusCircle: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  businessInfo: {
    flex: 1,
    gap: 3,
  },
  businessName: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 15.5,
    lineHeight: 21,
    color: theme.colors.ink,
  },
  dateText: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19.5,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  pillRow: {
    marginTop: 2,
    flexDirection: 'row',
  },
  numberChip: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 16,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs + 3,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 62,
  },
  numberChipLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 11,
    lineHeight: 14,
    color: theme.colors.accent,
  },
  numberChipValue: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 20,
    lineHeight: 24,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },
  loadMorePill: {
    marginTop: theme.spacing.sm,
    minHeight: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    ...theme.shadows.soft,
  },
  loadMoreText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14,
    color: theme.colors.primary,
  },
  disabledOpacity: {
    opacity: 0.45,
  },
});
