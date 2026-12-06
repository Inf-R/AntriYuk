import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useCancelTicket,
  useDeferTicket,
} from '@/hooks/useCustomerQueue';
import { formatWibHourMinute, useMyTicket } from '@/hooks/useMyTicket';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { theme } from '@/lib/theme';
import {
  AnimatedSheetContent,
  Banner,
  CobaltGradientButton,
  CurvedCobaltHeader,
  EmptyState,
  Icon,
  PillStatus,
  PressableScale,
  Skeleton,
  TicketCard,
  Timeline,
  useReducedMotion,
} from '@/components/ui';

export default function TiketPelangganScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  const {
    data: ticket,
    isLoading,
    isRefetching,
    error,
    refetch,
    isOnline,
    isOfflineMode,
    offlineBannerText,
  } = useMyTicket();

  const cancelMutation = useCancelTicket();
  const deferMutation = useDeferTicket();
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  const isMutating =
    cancelMutation.isPending ||
    deferMutation.isPending ||
    !isOnline ||
    isOfflineMode;

  function handleOpenCancelSheet(ticketId: string): void {
    if (isMutating) {
      return;
    }
    setActionError(null);
    setCancelTargetId(ticketId);
  }

  async function handleExecuteCancel(): Promise<void> {
    if (!cancelTargetId || isMutating) {
      return;
    }
    setActionError(null);
    try {
      await cancelMutation.mutateAsync(cancelTargetId);
      setCancelTargetId(null);
    } catch (err: unknown) {
      setCancelTargetId(null);
      setActionError(getFriendlyErrorMessage(err));
    }
  }

  async function handleDefer(ticketId: string): Promise<void> {
    if (isMutating) {
      return;
    }
    setActionError(null);
    try {
      await deferMutation.mutateAsync(ticketId);
    } catch (err: unknown) {
      setActionError(getFriendlyErrorMessage(err));
    }
  }

  if (isLoading) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Antrean"
          titleAccent="Saya"
          subtitle="Pantau posisi tiket secara langsung"
        />
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={styles.skeletonStack}
            accessibilityLabel="Memuat posisi antrean"
          >
            <View style={styles.whiteCard}>
              <Skeleton width="60%" height={20} />
              <Skeleton width="100%" height={124} radius={20} />
              <Skeleton width="100%" height={52} radius={theme.radii.pill} />
            </View>
            <View style={styles.whiteCard}>
              <Skeleton width="45%" height={18} />
              <Skeleton width="90%" height={16} />
              <Skeleton width="85%" height={16} />
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Antrean"
          titleAccent="Saya"
          subtitle="Pantau posisi tiket secara langsung"
        />
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {offlineBannerText ? (
            <Banner
              tone="warning"
              icon="cloud-offline-outline"
              message={offlineBannerText}
            />
          ) : null}
          <View style={styles.whiteCard}>
            <EmptyState
              illustration="empty"
              title="Gagal Memuat Tiket"
              description={getFriendlyErrorMessage(error)}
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

  // 1. KONDISI TIDAK PUNYA TIKET
  if (!ticket) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Antrean"
          titleAccent="Saya"
          subtitle="Pantau posisi tiket secara langsung"
        />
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
          {offlineBannerText ? (
            <Banner
              tone="warning"
              icon="cloud-offline-outline"
              message={offlineBannerText}
            />
          ) : null}

          <View style={styles.emptyCard}>
            <EmptyState
              illustration="empty"
              illustrationSize={148}
              title="Belum ada antrean aktif"
              description="Cari usaha dan ambil nomor antrean sekarang dari rumah tanpa perlu menunggu di lokasi."
            />
            <CobaltGradientButton
              label="Cari Usaha Sekarang"
              iconLeft="search-outline"
              onPress={() => router.navigate('/(pelanggan)')}
              accessibilityLabel="Cari usaha untuk mengambil antrean"
              style={styles.emptyCta}
            />
          </View>
        </ScrollView>
      </View>
    );
  }

  const isWaiting = ticket.ticketStatus === 'waiting';
  const isApproaching = isWaiting && ticket.ahead <= 2;
  const isCalled = ticket.ticketStatus === 'called';
  const isNoShow = ticket.ticketStatus === 'no_show';
  const isExpired = ticket.ticketStatus === 'expired';
  const isDeferLimitReached = ticket.deferCount >= 2;

  const pillStatus: PillStatus = isCalled
    ? 'called'
    : isApproaching
      ? 'almost'
      : isNoShow
        ? 'no_show'
        : isExpired
          ? 'expired'
          : 'waiting';

  const activeTimelineStep = isCalled
    ? 3
    : isApproaching
      ? 2
      : isWaiting
        ? 1
        : 0;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <CurvedCobaltHeader
        title="Antrean"
        titleAccent="Saya"
        subtitle={`Diperbarui pukul ${formatWibHourMinute(ticket.updatedAt)} WIB`}
        rightSlot={
          <View style={styles.wibHeaderBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.wibHeaderText}>Live</Text>
          </View>
        }
      />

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
        <View style={styles.contentStack}>
          {/* Banner Offline Tipis */}
          {offlineBannerText ? (
            <Banner
              tone="warning"
              icon="cloud-offline-outline"
              message={offlineBannerText}
            />
          ) : null}

          {/* Banner Peringatan Hampir Giliran */}
          {isApproaching ? (
            <Banner
              tone="warning"
              icon="hourglass-outline"
              title="Giliran hampir tiba, bersiaplah"
              message={`Tersisa ${ticket.ahead} orang di depan Anda. Pastikan Anda sudah berada di sekitar lokasi usaha.`}
            />
          ) : null}

          {/* Kartu Penekanan Sukses Saat Dipanggil */}
          {isCalled ? (
            <View
              style={styles.calledHeroCard}
              accessible
              accessibilityRole="alert"
              accessibilityLabel={`Giliran Anda! Datang dalam ${ticket.graceMinutes} menit`}
            >
              <View style={styles.calledIconBadge}>
                <Icon
                  name="megaphone"
                  size={24}
                  color={theme.colors.status.called.text}
                />
              </View>
              <View style={styles.calledTexts}>
                <Text style={styles.calledHeroTitle}>Giliran Anda!</Text>
                <Text style={styles.calledHeroSub}>
                  Datang dalam {ticket.graceMinutes} menit ke loket layanan{' '}
                  {ticket.businessName} sebelum masa tunggu berakhir.
                </Text>
              </View>
            </View>
          ) : null}

          {actionError ? <Banner tone="danger" message={actionError} /> : null}

          {/* Kartu Tiket Utama */}
          <TicketCard
            businessName={ticket.businessName}
            ticketNumber={ticket.ticketNumber}
            status={pillStatus}
            ahead={ticket.ahead}
            estMinutes={ticket.estMinutes}
            currentNumber={ticket.currentNumber}
            timeLabel={`${formatWibHourMinute(ticket.updatedAt)} WIB`}
            deferQuotaLabel={
              isWaiting
                ? `Sisa tunda ${Math.max(0, 2 - ticket.deferCount)}x`
                : undefined
            }
          >
            {/* 2 & 3. KONDISI MENUNGGU / HAMPIR GILIRAN */}
            {isWaiting ? (
              <View style={styles.actionsBox}>
                {isDeferLimitReached ? (
                  <View style={styles.deferLimitRow}>
                    <Icon
                      name="information-circle-outline"
                      size={16}
                      color={theme.colors.statusInk.approaching}
                    />
                    <Text style={styles.deferLimitNote}>
                      Batas undur giliran (maksimal 2 kali) sudah tercapai untuk
                      tiket ini.
                    </Text>
                  </View>
                ) : null}

                <PressableScale
                  onPress={() => {
                    void handleDefer(ticket.ticketId);
                  }}
                  disabled={isDeferLimitReached || isMutating}
                  scaleTo={0.97}
                  accessibilityRole="button"
                  accessibilityLabel="Saya butuh waktu untuk mengundur giliran"
                  accessibilityState={{
                    disabled: isDeferLimitReached || isMutating,
                    busy: deferMutation.isPending,
                  }}
                  style={[
                    styles.secondaryPillBtn,
                    isDeferLimitReached || isMutating
                      ? styles.disabledOpacity
                      : null,
                  ]}
                >
                  {deferMutation.isPending ? (
                    <ActivityIndicator color={theme.colors.primary} />
                  ) : (
                    <>
                      <Icon
                        name="time-outline"
                        size={18}
                        color={theme.colors.primary}
                      />
                      <Text style={styles.secondaryPillText}>
                        Saya butuh waktu
                      </Text>
                    </>
                  )}
                </PressableScale>

                <PressableScale
                  onPress={() => handleOpenCancelSheet(ticket.ticketId)}
                  disabled={isMutating}
                  scaleTo={0.97}
                  accessibilityRole="button"
                  accessibilityLabel="Batalkan tiket antrean"
                  accessibilityState={{
                    disabled: isMutating,
                    busy: cancelMutation.isPending,
                  }}
                  style={[
                    styles.dangerGhostPillBtn,
                    isMutating ? styles.disabledOpacity : null,
                  ]}
                >
                  {cancelMutation.isPending ? (
                    <ActivityIndicator color={theme.colors.danger} />
                  ) : (
                    <>
                      <Icon
                        name="close-circle-outline"
                        size={18}
                        color={theme.colors.danger}
                      />
                      <Text style={styles.dangerGhostPillText}>
                        Batalkan tiket
                      </Text>
                    </>
                  )}
                </PressableScale>
              </View>
            ) : null}

            {/* 5. KONDISI TIDAK HADIR (NO_SHOW) */}
            {isNoShow ? (
              <View style={styles.terminalBox}>
                <Banner
                  tone="danger"
                  title="Tiket Hangus (Tidak Hadir)"
                  message="Tiket Anda telah hangus karena masa tunggu panggilan telah lewat."
                />
                <CobaltGradientButton
                  label="Ambil Nomor Lagi"
                  iconLeft="refresh"
                  disabled={!isOnline || isOfflineMode}
                  onPress={() =>
                    router.push({
                      pathname: '/(pelanggan)/usaha/[id]',
                      params: { id: ticket.businessId },
                    })
                  }
                  accessibilityLabel="Ambil nomor antrean lagi"
                />
              </View>
            ) : null}

            {/* 6. KONDISI ANTREAN DITUTUP (EXPIRED) */}
            {isExpired ? (
              <View style={styles.terminalBox}>
                <Banner
                  tone="warning"
                  title="Antrean Ditutup"
                  message="Sesi antrean usaha ini telah ditutup oleh pemilik usaha sehingga tiket yang tersisa berakhir secara otomatis."
                />
                <CobaltGradientButton
                  label="Kembali ke Beranda"
                  iconLeft="home-outline"
                  onPress={() => router.navigate('/(pelanggan)')}
                  accessibilityLabel="Kembali ke Beranda"
                />
              </View>
            ) : null}
          </TicketCard>

          {/* Timeline Posisi Antrean */}
          <Timeline
            activeStep={activeTimelineStep}
            activeSubtext={
              isCalled
                ? `Segera menuju loket dalam ${ticket.graceMinutes} menit.`
                : isApproaching
                  ? `Tersisa ${ticket.ahead} orang di depan Anda.`
                  : isWaiting
                    ? `${ticket.ahead} orang di depan Anda · estimasi ${
                        ticket.estMinutes <= 0
                          ? 'sebentar lagi'
                          : `± ${ticket.estMinutes} menit`
                      }.`
                    : undefined
            }
          />

          <Text style={styles.pullHint}>
            Tarik layar ke bawah untuk memuat ulang posisi
          </Text>
        </View>
      </ScrollView>

      {/* BOTTOM SHEET KONFIRMASI BATALKAN TIKET (BEKERJA DI ANDROID, IOS & WEB) */}
      <Modal
        visible={cancelTargetId !== null}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => {
          if (!cancelMutation.isPending) {
            setCancelTargetId(null);
          }
        }}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            style={styles.sheetDismissArea}
            onPress={() => {
              if (!cancelMutation.isPending) {
                setCancelTargetId(null);
              }
            }}
            accessibilityLabel="Tutup konfirmasi pembatalan"
          />
          <AnimatedSheetContent
            visible={cancelTargetId !== null}
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetWarnRow}>
              <View style={styles.sheetWarnIcon}>
                <Icon
                  name="warning-outline"
                  size={22}
                  color={theme.colors.danger}
                />
              </View>
              <View style={styles.sheetTitleWrap}>
                <Text style={styles.sheetTitle} accessibilityRole="header">
                  Batalkan Nomor Antrean?
                </Text>
                <Text style={styles.sheetDesc}>
                  Jika dibatalkan, Anda harus mengambil nomor antrean baru dari
                  urutan paling belakang.
                </Text>
              </View>
            </View>

            <View style={styles.sheetActions}>
              <PressableScale
                onPress={() => {
                  void handleExecuteCancel();
                }}
                disabled={isMutating}
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel="Ya, batalkan nomor antrean"
                accessibilityState={{
                  disabled: isMutating,
                  busy: cancelMutation.isPending,
                }}
                style={[
                  styles.sheetDangerBtn,
                  isMutating && !cancelMutation.isPending
                    ? styles.disabledOpacity
                    : null,
                ]}
              >
                {cancelMutation.isPending ? (
                  <ActivityIndicator color={theme.colors.white} />
                ) : (
                  <Text style={styles.sheetDangerBtnText}>Ya, Batalkan</Text>
                )}
              </PressableScale>

              <PressableScale
                onPress={() => setCancelTargetId(null)}
                disabled={cancelMutation.isPending}
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel="Kembali dan pertahankan antrean"
                style={styles.sheetCancelBtn}
              >
                <Text style={styles.sheetCancelText}>Kembali</Text>
              </PressableScale>
            </View>
          </AnimatedSheetContent>
        </View>
      </Modal>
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
  scrollContent: {
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.lg,
  },
  wibHeaderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.glass.statusOpenDot,
  },
  wibHeaderText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.white,
  },
  whiteCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    gap: theme.spacing.md,
    ...theme.shadows.soft,
  },
  emptyCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: theme.spacing.xl,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    gap: theme.spacing.lg,
    ...theme.shadows.soft,
  },
  emptyCta: {
    width: '100%',
  },
  skeletonStack: {
    gap: theme.spacing.lg,
  },
  contentStack: {
    gap: theme.spacing.lg,
  },
  calledHeroCard: {
    backgroundColor: theme.colors.status.called.background,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: theme.colors.status.called.text,
    padding: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  calledIconBadge: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calledTexts: {
    flex: 1,
    gap: 2,
  },
  calledHeroTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.statusInk.called,
  },
  calledHeroSub: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.ink,
    fontVariant: ['tabular-nums'],
  },
  actionsBox: {
    gap: theme.spacing.sm,
  },
  deferLimitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs + 2,
    backgroundColor: theme.colors.status.approaching.background,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: 12,
  },
  deferLimitNote: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.statusInk.approaching,
    flex: 1,
  },
  secondaryPillBtn: {
    minHeight: 50,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  secondaryPillText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14.5,
    color: theme.colors.primary,
  },
  dangerGhostPillBtn: {
    minHeight: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.status.cancelled.background,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorderSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  dangerGhostPillText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14,
    color: theme.colors.danger,
  },
  disabledOpacity: {
    opacity: 0.45,
  },
  terminalBox: {
    gap: theme.spacing.md,
  },
  pullHint: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    color: theme.colors.slateText,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
  },

  /* ---- BOTTOM SHEET KONFIRMASI ---- */
  sheetBackdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-end',
  },
  sheetDismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: theme.radii.sheet,
    borderTopRightRadius: theme.radii.sheet,
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.md,
    gap: theme.spacing.lg,
    ...theme.shadows.raised,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.border,
  },
  sheetWarnRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
  },
  sheetWarnIcon: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.status.cancelled.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitleWrap: {
    flex: 1,
    gap: 4,
  },
  sheetTitle: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  sheetDesc: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.slateText,
  },
  sheetActions: {
    gap: theme.spacing.xs,
  },
  sheetDangerBtn: {
    minHeight: 52,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xl,
  },
  sheetDangerBtnText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.white,
  },
  sheetCancelBtn: {
    minHeight: theme.sizes.touchMin,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCancelText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 14,
    color: theme.colors.slateText,
  },
});
