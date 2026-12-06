import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  useBusinessesList,
  type BusinessListItem,
} from '@/hooks/useCustomerQueue';
import { useSession } from '@/hooks/useSession';
import { OfflineBanner } from '@/components/OfflineBanner';
import { getFriendlyErrorMessage } from '@/lib/errors';
import {
  BUSINESS_CATEGORIES,
  businessSearchFilterSchema,
} from '@/lib/validation';
import { theme } from '@/lib/theme';
import type { BusinessCategory } from '@/types/database';
import {
  Banner,
  CategoryTile,
  Chip,
  CurvedCobaltHeader,
  EmptyState,
  Icon,
  PressableScale,
  Skeleton,
  StatusPill,
} from '@/components/ui';

type FilterCategory = 'semua' | BusinessCategory;

const FILTER_OPTIONS: readonly { value: FilterCategory; label: string }[] = [
  { value: 'semua', label: 'Semua' },
  ...BUSINESS_CATEGORIES,
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'PL';
  }
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + second).toUpperCase();
}

export default function PelangganBerandaScreen() {
  const router = useRouter();
  const { profile } = useSession();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<FilterCategory>('semua');
  const [searchFocused, setSearchFocused] = useState(false);

  // Debounce pencarian nama 300 ms dengan validasi Zod
  useEffect(() => {
    const timer = setTimeout(() => {
      const parsed = businessSearchFilterSchema.safeParse({
        search: searchInput,
        category: selectedCategory,
      });
      setDebouncedSearch(
        parsed.success ? parsed.data.search : searchInput.trim().slice(0, 80)
      );
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, selectedCategory]);

  const {
    data: businesses,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useBusinessesList({
    search: debouncedSearch,
    category: selectedCategory,
  });

  const displayName = profile?.display_name?.trim() || 'Pelanggan';
  const initials = getInitials(displayName);
  const businessCount = businesses?.length ?? 0;

  function renderBusinessCard({ item }: { item: BusinessListItem }) {
    const categoryLabel =
      BUSINESS_CATEGORIES.find((c) => c.value === item.category)?.label ??
      item.category;
    const addressText =
      item.address && item.address.trim().length > 0
        ? item.address
        : 'Alamat belum dicantumkan';
    const estLabel =
      item.est_minutes <= 0 ? 'Sebentar lagi' : `± ${item.est_minutes} mnt`;
    const queueA11y = item.is_queue_open
      ? item.waiting_count > 0
        ? `, ${item.waiting_count} menunggu, estimasi ${estLabel}`
        : ', belum ada antrean'
      : '';

    return (
      <View style={styles.cardOuter}>
        <PressableScale
          onPress={() =>
            router.push({
              pathname: '/(pelanggan)/usaha/[id]',
              params: { id: item.id },
            })
          }
          scaleTo={0.98}
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, kategori ${categoryLabel}, status ${
            item.is_queue_open ? 'Buka' : 'Tutup'
          }${queueA11y}`}
          style={[
            styles.businessCard,
            !item.is_queue_open ? styles.cardClosed : null,
          ]}
        >
          <View style={styles.cardRow}>
            <CategoryTile category={item.category} />

            <View style={styles.cardCenter}>
              <View style={styles.titlePillRow}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.name}
                </Text>
                <StatusPill
                  status={item.is_queue_open ? 'open' : 'closed'}
                  size="sm"
                />
              </View>

              <Text style={styles.cardCategory} numberOfLines={1}>
                {categoryLabel}
              </Text>

              <View style={styles.addressRow}>
                <Icon
                  name="location-outline"
                  size={13}
                  color={theme.colors.slateText}
                />
                <Text style={styles.cardAddress} numberOfLines={1}>
                  {addressText}
                </Text>
              </View>

              {item.is_queue_open ? (
                <View style={styles.queueMetaRow}>
                  {item.waiting_count > 0 ? (
                    <>
                      <View style={styles.queueMetaChip}>
                        <Icon
                          name="people-outline"
                          size={13}
                          color={theme.colors.primary}
                        />
                        <Text style={styles.queueMetaText}>
                          {item.waiting_count} menunggu
                        </Text>
                      </View>
                      <View style={styles.queueMetaChip}>
                        <Icon
                          name="time-outline"
                          size={13}
                          color={theme.colors.accent}
                        />
                        <Text style={styles.queueMetaText}>{estLabel}</Text>
                      </View>
                    </>
                  ) : (
                    <View style={styles.queueMetaChipReady}>
                      <Icon
                        name="checkmark-circle-outline"
                        size={13}
                        color={theme.colors.statusInk.called}
                      />
                      <Text style={styles.queueMetaReadyText}>
                        Belum ada antrean
                        {item.est_minutes > 0
                          ? ` · ± ${item.est_minutes} mnt`
                          : ''}
                      </Text>
                    </View>
                  )}
                </View>
              ) : null}
            </View>

            <View style={styles.arrowBadge}>
              <Icon
                name="chevron-forward"
                size={16}
                color={theme.colors.primary}
              />
            </View>
          </View>
        </PressableScale>
      </View>
    );
  }

  const listHeader = (
    <View style={styles.headerWrapper}>
      <CurvedCobaltHeader
        eyebrow="Mau antre di mana hari ini?"
        title="Halo,"
        titleAccent={displayName}
        leftSlot={
          <PressableScale
            onPress={() => router.navigate('/(pelanggan)/profil')}
            scaleTo={0.92}
            accessibilityRole="button"
            accessibilityLabel="Buka profil pelanggan"
            style={styles.headerAvatarCircle}
          >
            <Text style={styles.headerAvatarText}>{initials}</Text>
          </PressableScale>
        }
        rightSlot={
          <PressableScale
            onPress={() => router.navigate('/(pelanggan)/tiket')}
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel="Lihat tiket antrean saya"
            style={styles.headerActionCircle}
          >
            <Icon
              name="ticket-outline"
              size={20}
              color={theme.colors.white}
            />
          </PressableScale>
        }
      >
        {/* Kolom Pencarian Pil Putih Bersih di dalam Curved Cobalt Header */}
        <View
          style={[
            styles.searchPill,
            searchFocused ? styles.searchPillFocused : null,
          ]}
        >
          <Icon
            name="search"
            size={19}
            color={searchFocused ? theme.colors.accent : theme.colors.muted}
          />
          <TextInput
            style={styles.searchInput}
            value={searchInput}
            onChangeText={setSearchInput}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Cari nama usaha atau layanan..."
            placeholderTextColor={theme.colors.muted}
            selectionColor={theme.colors.accent}
            cursorColor={theme.colors.accent}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Cari nama usaha"
          />
          {searchInput.length > 0 ? (
            <Pressable
              onPress={() => setSearchInput('')}
              accessibilityRole="button"
              accessibilityLabel="Bersihkan kata kunci pencarian"
              hitSlop={8}
              style={styles.clearBtn}
            >
              <Icon name="close-circle" size={18} color={theme.colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </CurvedCobaltHeader>

      <View style={styles.belowHeader}>
        <OfflineBanner />

        {/* Chips Kategori Berikon */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {FILTER_OPTIONS.map((item) => {
            const active = selectedCategory === item.value;
            return (
              <Chip
                key={item.value}
                label={item.label}
                category={item.value}
                active={active}
                onPress={() => setSelectedCategory(item.value)}
                accessibilityLabel={`Filter kategori ${item.label}`}
              />
            );
          })}
        </ScrollView>

        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleGroup}>
            <View style={styles.sectionMixRow}>
              <Text style={styles.sectionTitleSans} accessibilityRole="header">
                Daftar
              </Text>
              <Text style={styles.sectionTitleAccent}>Usaha</Text>
            </View>
            <Text style={styles.sectionCaption}>
              Pilih tempat usaha untuk melihat antrean langsung
            </Text>
          </View>
          {!isLoading && !error ? (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{businessCount}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {isLoading ? (
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {listHeader}
          <View
            style={styles.skeletonList}
            accessibilityLabel="Memuat daftar usaha"
          >
            {[0, 1, 2].map((key) => (
              <View key={key} style={styles.businessCard}>
                <View style={styles.cardRow}>
                  <Skeleton width={56} height={56} radius={theme.radii.tile} />
                  <View style={styles.skeletonCol}>
                    <Skeleton width="65%" height={18} />
                    <Skeleton width="40%" height={14} />
                    <Skeleton width="85%" height={14} />
                  </View>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      ) : error ? (
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {listHeader}
          <View style={styles.paddedBlock}>
            <Banner
              tone="danger"
              title="Gagal memuat daftar usaha"
              message={getFriendlyErrorMessage(error)}
              actionLabel="Coba lagi"
              onAction={() => {
                void refetch();
              }}
            />
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={businesses ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderBusinessCard}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              colors={[theme.colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.paddedBlock}>
              <View style={styles.emptyCard}>
                <EmptyState
                  illustration="empty"
                  title="Usaha tidak ditemukan"
                  description="Coba ubah kata kunci pencarian atau pilih kategori lainnya."
                />
              </View>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  listContent: {
    paddingBottom: theme.spacing.xxl,
  },
  headerWrapper: {
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  headerAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.soft,
  },
  headerAvatarText: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 15,
    color: theme.colors.primary,
  },
  headerActionCircle: {
    width: 42,
    height: 42,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchPill: {
    minHeight: 50,
    backgroundColor: theme.colors.white,
    borderRadius: theme.radii.pill,
    borderWidth: 1.5,
    borderColor: theme.colors.white,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
    ...theme.shadows.soft,
  },
  searchPillFocused: {
    borderColor: theme.colors.primarySoft,
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 14,
    lineHeight: 21,
    color: theme.colors.ink,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  belowHeader: {
    gap: theme.spacing.md,
  },
  chipsScroll: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.sm,
    paddingVertical: 2,
  },
  sectionHeaderRow: {
    paddingHorizontal: theme.spacing.screen,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  sectionTitleGroup: {
    flex: 1,
    gap: 1,
  },
  sectionMixRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  sectionTitleSans: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  sectionTitleAccent: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.primary,
  },
  sectionCaption: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19.5,
    color: theme.colors.slateText,
  },
  countBadge: {
    minWidth: 32,
    height: 28,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: theme.spacing.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12.5,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },
  cardOuter: {
    paddingHorizontal: theme.spacing.screen,
    marginBottom: theme.spacing.md,
  },
  paddedBlock: {
    paddingHorizontal: theme.spacing.screen,
  },
  businessCard: {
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
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  cardClosed: {
    opacity: 0.72,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  cardCenter: {
    flex: 1,
    gap: 3,
  },
  titlePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  cardTitle: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 15.5,
    lineHeight: 21,
    color: theme.colors.ink,
    flex: 1,
  },
  cardCategory: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.accent,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardAddress: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19.5,
    color: theme.colors.slateText,
    flex: 1,
  },
  queueMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing.xs + 2,
    marginTop: 4,
  },
  queueMetaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.sm + 2,
    paddingVertical: 3,
  },
  queueMetaText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11.5,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },
  queueMetaChipReady: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.status.called.background,
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.sm + 2,
    paddingVertical: 3,
  },
  queueMetaReadyText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11.5,
    color: theme.colors.statusInk.called,
    fontVariant: ['tabular-nums'],
  },
  arrowBadge: {
    width: 30,
    height: 30,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonList: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.md,
  },
  skeletonCol: {
    flex: 1,
    gap: theme.spacing.sm,
  },
});
