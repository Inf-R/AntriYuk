import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useBusinessDetail, useTakeTicket } from '@/hooks/useCustomerQueue';
import { useOnline } from '@/hooks/useOnline';
import { OfflineBanner } from '@/components/OfflineBanner';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { BUSINESS_CATEGORIES } from '@/lib/validation';
import { theme } from '@/lib/theme';
import {
  Banner,
  CategoryIcon,
  CobaltGradientButton,
  CurvedCobaltHeader,
  EmptyState,
  FadeInView,
  Icon,
  ListRow,
  PressableScale,
  Skeleton,
  StatusPill,
} from '@/components/ui';

const HERO_OVERLAP = 28;

export default function DetailUsahaScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isOnline } = useOnline();

  const { data, isLoading, isRefetching, error, refetch } =
    useBusinessDetail(id);
  const takeTicketMutation = useTakeTicket();
  const [actionError, setActionError] = useState<string | null>(null);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.navigate('/(pelanggan)');
    }
  };

  if (isLoading) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Detail"
          titleAccent="Usaha"
          onBack={handleBack}
          backAccessibilityLabel="Kembali ke daftar usaha"
        />
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.loadingWrap}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.whiteCard}>
            <Skeleton width={64} height={64} radius={20} />
            <Skeleton width="70%" height={24} />
            <Skeleton width="50%" height={16} />
            <Skeleton width="100%" height={76} radius={16} />
          </View>
        </ScrollView>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Detail"
          titleAccent="Usaha"
          onBack={handleBack}
          backAccessibilityLabel="Kembali ke daftar usaha"
        />
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.loadingWrap}
          showsVerticalScrollIndicator={false}
        >
          <OfflineBanner />
          <View style={styles.whiteCard}>
            <EmptyState
              illustration="empty"
              title="Gagal Memuat Detail Usaha"
              description={
                error
                  ? getFriendlyErrorMessage(error)
                  : 'Data usaha tidak ditemukan.'
              }
              actionLabel="Coba Lagi"
              onAction={() => {
                void refetch();
              }}
            />
          </View>
        </ScrollView>
      </View>
    );
  }

  const {
    business,
    waitingCount,
    currentNumber,
    sessionStatus,
    hasActiveTicketHere,
  } = data;
  const isQueueOpen = sessionStatus === 'open' && business.is_queue_open;
  const isSubmitting = takeTicketMutation.isPending;
  const canTakeTicket =
    isOnline && isQueueOpen && !hasActiveTicketHere && !isSubmitting;

  const categoryLabel =
    BUSINESS_CATEGORIES.find((c) => c.value === business.category)?.label ??
    business.category;
  const addressText =
    business.address && business.address.trim().length > 0
      ? business.address
      : 'Alamat belum dicantumkan';

  async function handleTakeTicket(): Promise<void> {
    if (!canTakeTicket) {
      return;
    }
    setActionError(null);
    try {
      await takeTicketMutation.mutateAsync(business.id);
      router.navigate('/(pelanggan)/tiket');
    } catch (err: unknown) {
      setActionError(getFriendlyErrorMessage(err));
      void refetch();
    }
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* CURVED COBALT HERO BANNER */}
        <CurvedCobaltHeader
          onBack={handleBack}
          backAccessibilityLabel="Kembali ke daftar usaha"
          rightSlot={<StatusPill status={isQueueOpen ? 'open' : 'closed'} />}
          overlapBottom={HERO_OVERLAP}
        >
          <View style={styles.heroBody}>
            <View style={styles.heroCategoryBubble}>
              <CategoryIcon
                category={business.category}
                size={30}
                color={theme.colors.primary}
              />
            </View>
            <View style={styles.heroTexts}>
              <Text style={styles.heroCategory}>{categoryLabel}</Text>
              <Text style={styles.heroTitle} accessibilityRole="header">
                {business.name}
              </Text>
              <View style={styles.heroAddressRow}>
                <Icon
                  name="location-outline"
                  size={15}
                  color={theme.colors.onInkSecondary}
                />
                <Text style={styles.heroAddress}>{addressText}</Text>
              </View>
            </View>
          </View>
        </CurvedCobaltHeader>

        <FadeInView style={styles.bodyContent}>
          <OfflineBanner />

          {/* Kartu 4 Metrik Sejajar (Overlap ke lengkungan Cobalt Hero) */}
          <View style={styles.metricsCard}>
            <View style={styles.metricsRow}>
              <View
                style={styles.metricCol}
                accessible
                accessibilityLabel={`Menunggu: ${waitingCount} orang`}
              >
                <Text style={styles.metricValue}>{waitingCount}</Text>
                <Text style={styles.metricLabel} numberOfLines={2}>
                  Menunggu
                </Text>
              </View>

              <View style={styles.metricDivider} />

              <View
                style={styles.metricCol}
                accessible
                accessibilityLabel={`Sedang dilayani: nomor ${currentNumber}`}
              >
                <Text style={[styles.metricValue, styles.metricValuePrimary]}>
                  {currentNumber}
                </Text>
                <Text style={styles.metricLabel} numberOfLines={2}>
                  Sedang dilayani
                </Text>
              </View>

              <View style={styles.metricDivider} />

              <View
                style={styles.metricCol}
                accessible
                accessibilityLabel={`Rata-rata layanan: ${business.avg_service_minutes} menit`}
              >
                <Text style={styles.metricValue}>
                  {business.avg_service_minutes}
                  <Text style={styles.metricUnit}> mnt</Text>
                </Text>
                <Text style={styles.metricLabel} numberOfLines={2}>
                  Rata-rata layanan
                </Text>
              </View>

              <View style={styles.metricDivider} />

              <View
                style={styles.metricCol}
                accessible
                accessibilityLabel={`Masa tunggu: ${business.grace_minutes} menit`}
              >
                <Text style={styles.metricValue}>
                  {business.grace_minutes}
                  <Text style={styles.metricUnit}> mnt</Text>
                </Text>
                <Text style={styles.metricLabel} numberOfLines={2}>
                  Masa tunggu
                </Text>
              </View>
            </View>
          </View>

          {/* Informasi Usaha & Ketentuan Antrean */}
          <View style={styles.whiteCard}>
            <Text style={styles.infoHeading} accessibilityRole="header">
              Informasi Antrean
            </Text>
            <ListRow
              icon="hourglass-outline"
              title={`Datang dalam ${business.grace_minutes} menit setelah dipanggil`}
              subtitle="Pastikan Anda berada di sekitar lokasi saat giliran hampir tiba agar tiket tidak hangus."
              divider
            />
            <ListRow
              icon="timer-outline"
              title={`Rata-rata layanan ± ${business.avg_service_minutes} menit`}
              subtitle="Waktu tunggu dihitung otomatis berdasarkan jumlah antrean di depan Anda."
              divider
            />
            <ListRow
              icon="location-outline"
              title="Lokasi Usaha"
              subtitle={addressText}
            />
          </View>

          {actionError ? <Banner tone="danger" message={actionError} /> : null}
        </FadeInView>
      </ScrollView>

      {/* Bar Tombol Tetap di Bawah */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
        ]}
      >
        {!isQueueOpen ? (
          <View style={styles.disabledHintRow}>
            <Icon
              name="moon-outline"
              size={16}
              color={theme.colors.slateText}
            />
            <Text style={styles.disabledHintText}>
              Antrean saat ini sedang tutup. Anda belum dapat mengambil nomor.
            </Text>
          </View>
        ) : hasActiveTicketHere ? (
          <View style={styles.disabledHintRow}>
            <Icon
              name="information-circle-outline"
              size={16}
              color={theme.colors.accent}
            />
            <Text style={styles.disabledHintText}>
              Anda masih memiliki tiket antrean aktif di usaha ini.
            </Text>
          </View>
        ) : null}

        <CobaltGradientButton
          label="Ambil Nomor Antrean"
          iconLeft="ticket-outline"
          onPress={() => {
            void handleTakeTicket();
          }}
          loading={isSubmitting}
          disabled={!canTakeTicket}
          accessibilityLabel="Ambil nomor antrean"
        />

        {hasActiveTicketHere ? (
          <PressableScale
            onPress={() => router.navigate('/(pelanggan)/tiket')}
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel="Lihat tiket saya"
            style={styles.secondaryBarBtn}
          >
            <Text style={styles.secondaryBarBtnText}>Lihat Tiket Saya</Text>
            <Icon
              name="arrow-forward"
              size={17}
              color={theme.colors.primary}
            />
          </PressableScale>
        ) : null}
      </View>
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
  loadingWrap: {
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
  scrollContent: {
    paddingBottom: theme.spacing.xxl,
  },
  heroBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.lg,
    marginTop: theme.spacing.xs,
  },
  heroCategoryBubble: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.soft,
  },
  heroTexts: {
    flex: 1,
    gap: 3,
  },
  heroCategory: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11.5,
    color: theme.colors.primarySoft,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.45,
    color: theme.colors.white,
  },
  heroAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  heroAddress: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.onInkSecondary,
    flex: 1,
  },
  bodyContent: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },
  metricsCard: {
    marginTop: -HERO_OVERLAP,
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: theme.spacing.md + 2,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.raised,
  },
  whiteCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    gap: theme.spacing.xs,
    ...theme.shadows.soft,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: 2,
    gap: 4,
  },
  metricValue: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 22,
    lineHeight: 28,
    color: theme.colors.ink,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  metricValuePrimary: {
    color: theme.colors.primary,
  },
  metricUnit: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.slateText,
  },
  metricLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 11.5,
    lineHeight: 15,
    color: theme.colors.slateText,
    textAlign: 'center',
  },
  metricDivider: {
    width: 1,
    backgroundColor: theme.colors.borderSoft,
    marginVertical: theme.spacing.xs,
  },
  infoHeading: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
    marginBottom: theme.spacing.xs,
  },
  bottomBar: {
    backgroundColor: theme.colors.white,
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.md,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSoft,
    gap: theme.spacing.sm,
    ...theme.shadows.raised,
  },
  disabledHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs + 2,
    paddingVertical: 2,
  },
  disabledHintText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    color: theme.colors.slateText,
    textAlign: 'center',
    flex: 1,
  },
  secondaryBarBtn: {
    minHeight: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  secondaryBarBtnText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14.5,
    color: theme.colors.primary,
  },
});
