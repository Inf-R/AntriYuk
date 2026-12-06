import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useMyBusiness } from '@/hooks/useMyBusiness';
import { useOnline } from '@/hooks/useOnline';
import {
  formatWibTimeOnly,
  type OwnerQueueItem,
  useCallNext,
  useCloseQueue,
  useFinishTicket,
  useMarkNoShow,
  useOpenQueue,
  useOwnerQueue,
  useOwnerSession,
  useOwnerSummary,
  useRecallTicket,
  useTakeWalkinTicket,
} from '@/hooks/useOwnerSession';
import { BusinessQrModal } from '@/components/BusinessQrModal';
import { OfflineBanner } from '@/components/OfflineBanner';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { getTodayWibDateString } from '@/lib/queueUtils';
import { speakQueueCall } from '@/lib/speech';
import { BUSINESS_CATEGORIES, walkinGuestSchema } from '@/lib/validation';
import { theme } from '@/lib/theme';
import {
  AnimatedSheetContent,
  AnimatedSnackbar,
  Banner,
  CategoryIcon,
  CobaltGradientButton,
  CobaltPillInput,
  CurvedCobaltHeader,
  Icon,
  PressableScale,
  Skeleton,
  useReducedMotion,
} from '@/components/ui';

const EXP_OUT = Easing.bezier(0.16, 1, 0.3, 1);

const OWNER_TTS_STORAGE_KEY = 'antriyuk_owner_tts_enabled';
const SNACKBAR_AUTO_HIDE_MS = 4500;
const QUEUE_PREVIEW_LIMIT = 4;
const HERO_OVERLAP = 32;

function isMissingMigrationRpc(err: unknown, rpcName: string): boolean {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const code = 'code' in err && typeof err.code === 'string' ? err.code : '';
  const msg =
    'message' in err && typeof err.message === 'string' ? err.message : '';
  return code === 'PGRST202' || msg.includes(rpcName);
}

function formatCountdown(remainingSeconds: number): string {
  const safeSeconds = Math.max(0, remainingSeconds);
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function KelolaAntreanDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isOnline } = useOnline();
  const reduceMotion = useReducedMotion();

  const todayWib = getTodayWibDateString();

  const {
    data: business,
    isLoading: businessLoading,
    error: businessError,
    refetch: refetchBusiness,
  } = useMyBusiness();

  const {
    data: todaySession,
    isLoading: sessionLoading,
    isRefetching: sessionRefetching,
    error: sessionError,
    refetch: refetchSession,
  } = useOwnerSession(business?.id);

  const {
    data: queueItems = [],
    isLoading: queueLoading,
    isRefetching: queueRefetching,
    error: queueError,
    refetch: refetchQueue,
  } = useOwnerQueue(business?.id);

  const {
    data: todaySummary,
    isRefetching: summaryRefetching,
    refetch: refetchSummary,
  } = useOwnerSummary(business?.id, todayWib);

  const openQueueMutation = useOpenQueue();
  const closeQueueMutation = useCloseQueue();
  const callNextMutation = useCallNext();
  const finishTicketMutation = useFinishTicket();
  const markNoShowMutation = useMarkNoShow();
  const takeWalkinMutation = useTakeWalkinTicket();
  const recallTicketMutation = useRecallTicket();

  const [actionError, setActionError] = useState<string | null>(null);
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(true);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const [showWalkinModal, setShowWalkinModal] = useState<boolean>(false);
  const [showAllQueueModal, setShowAllQueueModal] = useState<boolean>(false);
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'close_queue' }
    | { kind: 'no_show'; ticket: OwnerQueueItem }
    | null
  >(null);
  const [confirmSheetError, setConfirmSheetError] = useState<string | null>(
    null
  );
  const [guestNameInput, setGuestNameInput] = useState<string>('');
  const [walkinError, setWalkinError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    void AsyncStorage.getItem(OWNER_TTS_STORAGE_KEY)
      .then((val) => {
        if (isMounted && val !== null) {
          setTtsEnabled(val !== 'false');
        }
      })
      .catch(() => {
        // Pertahankan default true
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const calledTicket =
    queueItems.find((item) => item.status === 'called') ?? null;
  const waitingTickets = queueItems.filter((item) => item.status === 'waiting');
  const nextWaitingTicket = waitingTickets[0] ?? null;
  const previewWaitingTickets = waitingTickets.slice(0, QUEUE_PREVIEW_LIMIT);
  const hasCalled = calledTicket !== null;
  const hasWaiting = waitingTickets.length > 0;

  const currentNumber = todaySession?.current_number ?? 0;
  const activeHeroNumber =
    calledTicket?.number ?? nextWaitingTicket?.number ?? currentNumber;
  const heroTriggerKey = `${activeHeroNumber}_${calledTicket?.recall_count ?? 0}`;
  const numberScale = useRef(new Animated.Value(1)).current;
  const numberTranslateY = useRef(new Animated.Value(0)).current;
  const prevHeroKeyRef = useRef<string>(heroTriggerKey);

  // Momen fokus: transisi halus saat nomor antrean dipanggil / dipanggil ulang
  useEffect(() => {
    if (prevHeroKeyRef.current !== heroTriggerKey) {
      prevHeroKeyRef.current = heroTriggerKey;
      if (reduceMotion) {
        numberScale.setValue(1);
        numberTranslateY.setValue(0);
        return;
      }
      numberScale.setValue(0.9);
      numberTranslateY.setValue(12);
      Animated.parallel([
        Animated.timing(numberScale, {
          toValue: 1,
          duration: 240,
          easing: EXP_OUT,
          useNativeDriver: true,
        }),
        Animated.timing(numberTranslateY, {
          toValue: 0,
          duration: 240,
          easing: EXP_OUT,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [heroTriggerKey, numberScale, numberTranslateY, reduceMotion]);

  // Penghitung mundur dari called_at + grace_minutes (hanya tampilan)
  useEffect(() => {
    if (!calledTicket?.called_at) {
      return;
    }
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, [calledTicket?.ticket_id, calledTicket?.called_at]);

  // Tutup snackbar otomatis
  useEffect(() => {
    if (!snackbarMessage) {
      return;
    }
    const timer = setTimeout(() => {
      setSnackbarMessage(null);
    }, SNACKBAR_AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [snackbarMessage]);

  if (businessLoading || sessionLoading || queueLoading) {
    return (
      <View
        style={styles.root}
        accessibilityLabel="Memuat konsol antrean pemilik"
      >
        <StatusBar style="light" />
        <CurvedCobaltHeader
          eyebrow="Selamat datang kembali"
          title="Kelola"
          titleAccent="Antrean"
          overlapBottom={HERO_OVERLAP}
        />
        <View style={styles.bodyContent}>
          <View style={styles.heroCard}>
            <Skeleton width="45%" height={18} />
            <Skeleton width={96} height={64} radius={16} />
            <Skeleton width="100%" height={54} radius={theme.radii.pill} />
          </View>

          <View style={styles.bentoRow}>
            <View style={[styles.bentoCard, styles.bentoLeft]}>
              <Skeleton width="55%" height={18} />
              <Skeleton width="100%" height={34} radius={12} />
              <Skeleton width="100%" height={34} radius={12} />
              <Skeleton width="100%" height={34} radius={12} />
            </View>

            <View style={styles.bentoRight}>
              <View style={styles.bentoGridRow}>
                <Skeleton width="47%" height={98} radius={20} />
                <Skeleton width="47%" height={98} radius={20} />
              </View>
              <View style={styles.bentoGridRow}>
                <Skeleton width="47%" height={98} radius={20} />
                <Skeleton width="47%" height={98} radius={20} />
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  }

  if (businessError || !business) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Kelola"
          titleAccent="Antrean"
          subtitle="Dasbor operasional loket usaha"
        />
        <View style={styles.errorScreenWrap}>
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
              Gagal Memuat Dasbor
            </Text>
            <Text style={styles.errorDesc}>
              {businessError
                ? getFriendlyErrorMessage(businessError)
                : 'Data usaha belum tersedia.'}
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

  const isQueueOpen =
    todaySession?.status === 'open' && business.is_queue_open;
  const lastNumber = todaySession?.last_number ?? 0;
  const doneTodayCount = todaySummary?.done ?? 0;

  const categoryLabel =
    BUSINESS_CATEGORIES.find((c) => c.value === business.category)?.label ??
    business.category;

  const isMutating =
    !isOnline ||
    openQueueMutation.isPending ||
    closeQueueMutation.isPending ||
    callNextMutation.isPending ||
    finishTicketMutation.isPending ||
    markNoShowMutation.isPending ||
    takeWalkinMutation.isPending ||
    recallTicketMutation.isPending;

  const isRefreshing =
    sessionRefetching || queueRefetching || summaryRefetching;

  // Hitung sisa waktu untuk tiket "Sedang dipanggil"
  let remainingSeconds = 0;
  let isGraceExpired = false;
  if (calledTicket?.called_at) {
    const calledAtMs = new Date(calledTicket.called_at).getTime();
    const deadlineMs = calledAtMs + business.grace_minutes * 60 * 1000;
    remainingSeconds = Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
    isGraceExpired = remainingSeconds <= 0;
  }

  async function handleRefreshAll(): Promise<void> {
    setActionError(null);
    await Promise.all([
      refetchBusiness(),
      refetchSession(),
      refetchQueue(),
      refetchSummary(),
    ]);
  }

  async function handleOpenQueue(): Promise<void> {
    if (!business || isMutating) {
      return;
    }
    setActionError(null);
    setSnackbarMessage(null);
    try {
      await openQueueMutation.mutateAsync(business.id);
      setSnackbarMessage('Sesi antrean hari ini dibuka.');
    } catch (err: unknown) {
      setActionError(getFriendlyErrorMessage(err));
    }
  }

  function handleConfirmCloseQueue(): void {
    if (!business || isMutating) {
      return;
    }
    setConfirmSheetError(null);
    setConfirmAction({ kind: 'close_queue' });
  }

  async function handleExecuteConfirmAction(): Promise<void> {
    if (!confirmAction || !business || isMutating) {
      return;
    }
    setConfirmSheetError(null);
    setActionError(null);
    setSnackbarMessage(null);

    if (confirmAction.kind === 'close_queue') {
      try {
        await closeQueueMutation.mutateAsync(business.id);
        setConfirmAction(null);
        setSnackbarMessage('Sesi antrean hari ini ditutup.');
      } catch (err: unknown) {
        setConfirmSheetError(getFriendlyErrorMessage(err));
      }
      return;
    }

    try {
      if (hasWaiting) {
        await handleCallNext('no_show');
      } else {
        await markNoShowMutation.mutateAsync(confirmAction.ticket.ticket_id);
        setSnackbarMessage('Pelanggan ditandai tidak hadir.');
      }
      setConfirmAction(null);
    } catch (err: unknown) {
      setConfirmSheetError(getFriendlyErrorMessage(err));
    }
  }

  async function handleCallNext(previous: 'done' | 'no_show'): Promise<void> {
    if (!business || isMutating) {
      return;
    }
    setActionError(null);
    setSnackbarMessage(null);
    try {
      const nextTicket = await callNextMutation.mutateAsync({
        businessId: business.id,
        previous,
      });
      if (nextTicket === null) {
        setSnackbarMessage('Tidak ada antrean menunggu.');
      } else if (ttsEnabled) {
        const customerName =
          queueItems.find((item) => item.ticket_id === nextTicket.id)
            ?.display_name ??
          nextTicket.guest_name ??
          'Pelanggan';
        speakQueueCall(nextTicket.number, customerName);
      }
    } catch (err: unknown) {
      setActionError(getFriendlyErrorMessage(err));
    }
  }

  function handleToggleTts(): void {
    const nextValue = !ttsEnabled;
    setTtsEnabled(nextValue);
    setSnackbarMessage(
      nextValue
        ? 'Suara panggilan otomatis aktif.'
        : 'Suara panggilan otomatis dimatikan.'
    );
    void AsyncStorage.setItem(
      OWNER_TTS_STORAGE_KEY,
      nextValue ? 'true' : 'false'
    ).catch(() => {
      // Abaikan error penyimpanan lokal
    });
  }

  async function handleRecallTicket(ticket: OwnerQueueItem): Promise<void> {
    if (isMutating || ticket.recall_count >= 3) {
      return;
    }
    setActionError(null);
    setSnackbarMessage(null);

    if (ttsEnabled) {
      speakQueueCall(ticket.number, ticket.display_name);
    }

    try {
      await recallTicketMutation.mutateAsync(ticket.ticket_id);
      setSnackbarMessage(`Panggilan ulang #${ticket.number} dikirim.`);
    } catch (err: unknown) {
      if (isMissingMigrationRpc(err, 'recall_ticket')) {
        setSnackbarMessage(
          'Suara diputar. Jalankan migrasi 0005 di Supabase untuk mencatat riwayat recall.'
        );
      } else {
        setActionError(getFriendlyErrorMessage(err));
      }
    }
  }

  function handleOpenWalkinModal(): void {
    if (!isQueueOpen || isMutating) {
      return;
    }
    setGuestNameInput('');
    setWalkinError(null);
    setShowWalkinModal(true);
  }

  async function handleSubmitWalkin(): Promise<void> {
    if (!business || isMutating) {
      return;
    }
    const parsed = walkinGuestSchema.safeParse({ guestName: guestNameInput });
    if (!parsed.success) {
      setWalkinError(
        parsed.error.issues[0]?.message ?? 'Nama tamu walk-in wajib diisi.'
      );
      return;
    }

    setWalkinError(null);
    setActionError(null);
    setSnackbarMessage(null);
    try {
      const created = await takeWalkinMutation.mutateAsync({
        businessId: business.id,
        guestName: parsed.data.guestName,
      });
      setShowWalkinModal(false);
      setGuestNameInput('');
      setSnackbarMessage(
        `Walk-In #${created.number} (${parsed.data.guestName}) ditambahkan.`
      );
    } catch (err: unknown) {
      if (isMissingMigrationRpc(err, 'take_walkin_ticket')) {
        setWalkinError(
          'Fitur Walk-In memerlukan migrasi 0005_walkin_recall_and_analytics.sql di Supabase.'
        );
      } else {
        setWalkinError(getFriendlyErrorMessage(err));
      }
    }
  }

  async function handleFinishTicket(ticketId: string): Promise<void> {
    if (isMutating) {
      return;
    }
    setActionError(null);
    setSnackbarMessage(null);
    try {
      await finishTicketMutation.mutateAsync(ticketId);
      setSnackbarMessage('Layanan selesai ditandai.');
    } catch (err: unknown) {
      setActionError(getFriendlyErrorMessage(err));
    }
  }

  function handleConfirmNoShow(ticket: OwnerQueueItem): void {
    if (isMutating) {
      return;
    }
    setConfirmSheetError(null);
    setConfirmAction({ kind: 'no_show', ticket });
  }

  // Konfigurasi CTA gradasi Cobalt di dalam kartu hero putih
  const primaryHeroLabel = !isQueueOpen
    ? 'Buka Antrean Hari Ini'
    : !hasCalled
      ? nextWaitingTicket
        ? `Panggil #${nextWaitingTicket.number}`
        : 'Panggil Berikutnya'
      : hasWaiting
        ? nextWaitingTicket
          ? `Selesai & Panggil #${nextWaitingTicket.number}`
          : 'Selesai & Panggil'
        : 'Tandai Selesai';

  const primaryHeroIconLeft = !isQueueOpen
    ? ('play' as const)
    : hasCalled
      ? hasWaiting
        ? ('checkmark-done' as const)
        : ('checkmark-circle-outline' as const)
      : undefined;

  const primaryHeroIconRight =
    isQueueOpen && !hasCalled ? ('arrow-forward' as const) : undefined;

  const primaryHeroLoading = !isQueueOpen
    ? openQueueMutation.isPending
    : !hasCalled || hasWaiting
      ? callNextMutation.isPending
      : finishTicketMutation.isPending;

  function handlePrimaryHeroPress(): void {
    if (!isQueueOpen) {
      void handleOpenQueue();
      return;
    }
    if (!hasCalled || hasWaiting) {
      void handleCallNext('done');
      return;
    }
    if (calledTicket) {
      void handleFinishTicket(calledTicket.ticket_id);
    }
  }

  const recallDisabled =
    isMutating || !calledTicket || calledTicket.recall_count >= 3;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void handleRefreshAll();
            }}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* 1. CURVED COBALT HERO HEADER */}
        <CurvedCobaltHeader
          eyebrow="Selamat datang kembali"
          title={business.name}
          overlapBottom={HERO_OVERLAP}
          leftSlot={
            <View style={styles.headerCategoryBubble}>
              <CategoryIcon
                category={business.category}
                size={23}
                color={theme.colors.primary}
              />
            </View>
          }
          rightSlot={
            <PressableScale
              onPress={handleToggleTts}
              scaleTo={0.9}
              accessibilityRole="switch"
              accessibilityState={{ checked: ttsEnabled }}
              accessibilityLabel={`Suara panggilan otomatis ${ttsEnabled ? 'aktif' : 'mati'}`}
              style={[
                styles.ttsHeaderBtn,
                ttsEnabled ? styles.ttsHeaderBtnActive : null,
              ]}
            >
              <Icon
                name={ttsEnabled ? 'volume-high' : 'volume-mute-outline'}
                size={20}
                color={ttsEnabled ? theme.colors.primary : theme.colors.white}
              />
            </PressableScale>
          }
        >
          <View style={styles.statusHeaderStrip}>
            <View
              style={[
                styles.statusDot,
                isQueueOpen ? styles.statusDotOpen : styles.statusDotClosed,
              ]}
            />
            <Text style={styles.statusHeaderText} numberOfLines={1}>
              {isQueueOpen ? 'Sesi Buka' : 'Sesi Tutup'} · {categoryLabel}
              {business.address ? ` · ${business.address}` : ''}
            </Text>
          </View>
        </CurvedCobaltHeader>

        <View style={styles.bodyContent}>
          <OfflineBanner />

          {sessionError || queueError ? (
            <Banner
              tone="danger"
              title="Gagal memuat data antrean"
              message={getFriendlyErrorMessage(sessionError ?? queueError)}
              actionLabel="Coba Lagi"
              onAction={() => {
                void handleRefreshAll();
              }}
            />
          ) : null}

          {actionError ? (
            <Banner
              tone="danger"
              message={actionError}
              actionLabel="Tutup"
              onAction={() => setActionError(null)}
            />
          ) : null}

          {/* 2. KARTU HERO PUTIH BERSIH (OVERLAP KE BAWAH BANNER COBALT) */}
          <View
            style={[
              styles.heroCard,
              isQueueOpen && calledTicket && isGraceExpired
                ? styles.heroCardExpired
                : null,
            ]}
          >
            {/* Baris judul hero & badge timer/meta */}
            <View style={styles.heroTopRow}>
              <Text style={styles.heroTitleMix} numberOfLines={2}>
                {!isQueueOpen ? (
                  <>
                    Antrean sedang{' '}
                    <Text style={styles.heroTitleAccent}>tutup</Text>
                  </>
                ) : calledTicket ? (
                  <>
                    Nomor antrean{' '}
                    <Text style={styles.heroTitleAccent}>saat ini</Text>
                  </>
                ) : nextWaitingTicket ? (
                  <>
                    Antrean siap{' '}
                    <Text style={styles.heroTitleAccent}>dipanggil</Text>
                  </>
                ) : (
                  <>
                    Loket siap{' '}
                    <Text style={styles.heroTitleAccent}>melayani</Text>
                  </>
                )}
              </Text>

              {isQueueOpen && calledTicket ? (
                <View
                  style={[
                    styles.timerPill,
                    isGraceExpired
                      ? styles.timerPillExpired
                      : styles.timerPillActive,
                  ]}
                  accessible
                  accessibilityLabel={
                    isGraceExpired
                      ? 'Waktu tunggu habis'
                      : `Sisa waktu ${formatCountdown(remainingSeconds)}`
                  }
                >
                  <Icon
                    name={
                      isGraceExpired ? 'alert-circle-outline' : 'timer-outline'
                    }
                    size={13}
                    color={
                      isGraceExpired
                        ? theme.colors.danger
                        : theme.colors.statusInk.called
                    }
                  />
                  <Text
                    style={[
                      styles.timerPillText,
                      isGraceExpired ? styles.timerPillTextExpired : null,
                    ]}
                  >
                    {isGraceExpired
                      ? '00:00 · Habis'
                      : formatCountdown(remainingSeconds)}
                  </Text>
                </View>
              ) : lastNumber > 0 ? (
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillText}>
                    Terakhir #{lastNumber}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Area angka hero & identitas tamu */}
            <View style={styles.heroCenterBlock}>
              {!isQueueOpen ? (
                <>
                  <Text
                    style={styles.heroNumberMuted}
                    accessibilityRole="header"
                    accessibilityLabel="Antrean belum dibuka"
                  >
                    —
                  </Text>
                  <Text style={styles.heroSubtitleCentered}>
                    Buka sesi untuk mulai menerima nomor antrean hari ini (WIB).
                  </Text>
                </>
              ) : calledTicket ? (
                <>
                  <Animated.View
                    style={{
                      transform: [
                        { translateY: numberTranslateY },
                        { scale: numberScale },
                      ],
                    }}
                  >
                    <Text
                      style={[
                        styles.heroNumberActive,
                        isGraceExpired ? styles.heroNumberExpired : null,
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      accessibilityRole="header"
                      accessibilityLabel={`Nomor antrean saat ini ${calledTicket.number}`}
                    >
                      {calledTicket.number}
                    </Text>
                  </Animated.View>

                  <View style={styles.heroCustomerRow}>
                    <Text style={styles.heroCustomerName} numberOfLines={1}>
                      {calledTicket.display_name}
                    </Text>
                    {calledTicket.source === 'walk_in' ? (
                      <View style={styles.walkinPill}>
                        <Text style={styles.walkinPillText}>Walk-In</Text>
                      </View>
                    ) : null}
                  </View>

                  <Text
                    style={[
                      styles.heroSubMeta,
                      isGraceExpired ? styles.heroSubMetaExpired : null,
                    ]}
                  >
                    {isGraceExpired
                      ? `Melebihi batas tunggu ${business.grace_minutes} menit`
                      : calledTicket.called_at
                        ? `Dipanggil ${formatWibTimeOnly(calledTicket.called_at)} WIB · batas ${business.grace_minutes} mnt`
                        : `Batas kedatangan ${business.grace_minutes} menit`}
                  </Text>
                </>
              ) : nextWaitingTicket ? (
                <>
                  <Animated.View
                    style={{
                      transform: [
                        { translateY: numberTranslateY },
                        { scale: numberScale },
                      ],
                    }}
                  >
                    <Text
                      style={styles.heroNumberActive}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      accessibilityRole="header"
                      accessibilityLabel={`Antrean berikutnya nomor ${nextWaitingTicket.number}`}
                    >
                      {nextWaitingTicket.number}
                    </Text>
                  </Animated.View>

                  <View style={styles.heroCustomerRow}>
                    <Text style={styles.heroCustomerName} numberOfLines={1}>
                      {nextWaitingTicket.display_name}
                    </Text>
                    {nextWaitingTicket.source === 'walk_in' ? (
                      <View style={styles.walkinPill}>
                        <Text style={styles.walkinPillText}>Walk-In</Text>
                      </View>
                    ) : null}
                  </View>

                  <Text style={styles.heroSubMeta}>
                    Menunggu sejak{' '}
                    {formatWibTimeOnly(nextWaitingTicket.created_at)} WIB
                  </Text>
                </>
              ) : (
                <>
                  <Text
                    style={styles.heroNumberMuted}
                    accessibilityRole="header"
                    accessibilityLabel="Belum ada antrean aktif"
                  >
                    0
                  </Text>
                  <Text style={styles.heroSubtitleCentered}>
                    Belum ada antrean. Bagikan QR Loket atau tambah tamu
                    Walk-In.
                  </Text>
                </>
              )}
            </View>

            {/* Tombol CTA utama pil gradasi Cobalt */}
            <CobaltGradientButton
              label={primaryHeroLabel}
              iconLeft={primaryHeroIconLeft}
              iconRight={primaryHeroIconRight}
              onPress={handlePrimaryHeroPress}
              loading={primaryHeroLoading}
              disabled={isMutating}
              accessibilityLabel={primaryHeroLabel}
            />

            {/* Aksi sekunder saat ada tiket sedang dipanggil */}
            {isQueueOpen && calledTicket ? (
              <View style={styles.heroSecondaryWrap}>
                <View style={styles.softDivider} />
                <View style={styles.heroSecondaryRow}>
                  <PressableScale
                    onPress={() => {
                      void handleRecallTicket(calledTicket);
                    }}
                    disabled={recallDisabled}
                    scaleTo={0.955}
                    containerStyle={styles.flex}
                    accessibilityRole="button"
                    accessibilityLabel="Panggil ulang nomor yang sedang dilayani"
                    accessibilityState={{
                      disabled: recallDisabled,
                      busy: recallTicketMutation.isPending,
                    }}
                    style={[
                      styles.secondaryBtn,
                      styles.recallBtn,
                      recallDisabled ? styles.disabledOpacity : null,
                    ]}
                  >
                    {recallTicketMutation.isPending ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.primary}
                      />
                    ) : (
                      <Icon
                        name="volume-high-outline"
                        size={16}
                        color={theme.colors.primary}
                      />
                    )}
                    <Text style={styles.recallBtnText} numberOfLines={1}>
                      {calledTicket.recall_count > 0
                        ? `Panggil ulang ${calledTicket.recall_count}/3`
                        : 'Panggil ulang'}
                    </Text>
                  </PressableScale>

                  <PressableScale
                    onPress={() => handleConfirmNoShow(calledTicket)}
                    disabled={isMutating}
                    scaleTo={0.955}
                    containerStyle={styles.flex}
                    accessibilityRole="button"
                    accessibilityLabel={`Tandai nomor ${calledTicket.number} tidak hadir`}
                    accessibilityState={{
                      disabled: isMutating,
                      busy: markNoShowMutation.isPending,
                    }}
                    style={[
                      styles.secondaryBtn,
                      styles.noShowBtn,
                      isMutating ? styles.disabledOpacity : null,
                    ]}
                  >
                    {markNoShowMutation.isPending ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.danger}
                      />
                    ) : (
                      <Icon
                        name="person-remove-outline"
                        size={16}
                        color={theme.colors.danger}
                      />
                    )}
                    <Text style={styles.noShowBtnText} numberOfLines={1}>
                      Tidak hadir
                    </Text>
                  </PressableScale>
                </View>
              </View>
            ) : null}
          </View>

          {/* 3. BENTO SPLIT ROW (KIRI: ANTREAN MENUNGGU · KANAN: GRID AKSI 2x2) */}
          <View style={styles.bentoRow}>
            {/* KIRI: KARTU ANTREAN MENUNGGU */}
            <View style={[styles.bentoCard, styles.bentoLeft]}>
              <View style={styles.queueCardHeader}>
                <Text style={styles.queueCardTitle} accessibilityRole="header">
                  Antrean
                </Text>
                <View style={styles.queueCountPill}>
                  <Text style={styles.queueCountText}>
                    {waitingTickets.length}
                  </Text>
                </View>
              </View>

              {previewWaitingTickets.length === 0 ? (
                <View style={styles.queueEmptyCompact}>
                  <Icon
                    name="people-outline"
                    size={22}
                    color={theme.colors.muted}
                  />
                  <Text style={styles.queueEmptyTitle}>
                    {isQueueOpen ? 'Belum ada antrean' : 'Sesi tutup'}
                  </Text>
                  <Text style={styles.queueEmptyHint}>
                    {isQueueOpen
                      ? 'Nomor baru otomatis muncul di sini.'
                      : 'Buka sesi untuk mulai menerima tiket.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.queuePreviewList}>
                  {previewWaitingTickets.map((item, idx) => {
                    const isFirst = idx === 0;
                    const isLastPreview =
                      idx === previewWaitingTickets.length - 1;
                    return (
                      <View
                        key={item.ticket_id}
                        style={[
                          styles.queueCompactRow,
                          !isLastPreview ? styles.queueCompactDivider : null,
                        ]}
                      >
                        <View
                          style={[
                            styles.queueMiniNumBadge,
                            isFirst ? styles.queueMiniNumBadgeNext : null,
                          ]}
                        >
                          <Text
                            style={[
                              styles.queueMiniNumText,
                              isFirst ? styles.queueMiniNumTextNext : null,
                            ]}
                          >
                            {item.number}
                          </Text>
                        </View>

                        <View style={styles.queueCompactTexts}>
                          <Text
                            style={styles.queueCompactName}
                            numberOfLines={1}
                          >
                            {item.display_name}
                          </Text>
                          <Text
                            style={styles.queueCompactMeta}
                            numberOfLines={1}
                          >
                            {formatWibTimeOnly(item.created_at)}
                            {item.source === 'walk_in' ? ' · Walk-In' : ''}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              {waitingTickets.length > 0 ? (
                <PressableScale
                  onPress={() => setShowAllQueueModal(true)}
                  hitSlop={6}
                  scaleTo={0.96}
                  accessibilityRole="button"
                  accessibilityLabel={`Lihat semua ${waitingTickets.length} antrean menunggu`}
                  style={styles.seeAllBtn}
                >
                  <Text style={styles.seeAllText}>
                    Lihat semua ({waitingTickets.length})
                  </Text>
                  <Icon
                    name="chevron-forward"
                    size={14}
                    color={theme.colors.primary}
                  />
                </PressableScale>
              ) : null}
            </View>

            {/* KANAN: GRID AKSI PUTIH 2x2 */}
            <View style={styles.bentoRight}>
              <View style={styles.bentoGridRow}>
                <PressableScale
                  onPress={handleOpenWalkinModal}
                  disabled={!isQueueOpen || isMutating}
                  scaleTo={0.95}
                  containerStyle={styles.bentoTileWrap}
                  accessibilityRole="button"
                  accessibilityLabel="Tambah pelanggan walk-in tanpa aplikasi"
                  accessibilityState={{ disabled: !isQueueOpen || isMutating }}
                  style={[
                    styles.bentoTile,
                    !isQueueOpen || isMutating ? styles.disabledOpacity : null,
                  ]}
                >
                  <View style={styles.tileIconBubbleCobalt}>
                    <Icon
                      name="person-add-outline"
                      size={20}
                      color={theme.colors.primary}
                    />
                  </View>
                  <Text
                    style={styles.bentoTileLabel}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    Walk-In
                  </Text>
                </PressableScale>

                <PressableScale
                  onPress={() => setShowQrModal(true)}
                  scaleTo={0.95}
                  containerStyle={styles.bentoTileWrap}
                  accessibilityRole="button"
                  accessibilityLabel="Tampilkan QR Code loket antrean"
                  style={styles.bentoTile}
                >
                  <View style={styles.tileIconBubbleCanvas}>
                    <Icon
                      name="qr-code-outline"
                      size={20}
                      color={theme.colors.ink}
                    />
                  </View>
                  <Text
                    style={styles.bentoTileLabel}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    QR Loket
                  </Text>
                </PressableScale>
              </View>

              <View style={styles.bentoGridRow}>
                <PressableScale
                  onPress={() => router.push('/(pemilik)/ringkasan')}
                  scaleTo={0.95}
                  containerStyle={styles.bentoTileWrap}
                  accessibilityRole="button"
                  accessibilityLabel={`${doneTodayCount} layanan selesai hari ini. Buka Ringkasan Harian`}
                  style={styles.bentoTile}
                >
                  <Text
                    style={styles.bentoStatValue}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {doneTodayCount}
                  </Text>
                  <Text
                    style={styles.bentoStatLabel}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    Selesai
                  </Text>
                </PressableScale>

                {isQueueOpen ? (
                  <PressableScale
                    onPress={handleConfirmCloseQueue}
                    disabled={isMutating}
                    scaleTo={0.95}
                    containerStyle={styles.bentoTileWrap}
                    accessibilityRole="button"
                    accessibilityLabel="Tutup antrean usaha hari ini"
                    accessibilityState={{ disabled: isMutating }}
                    style={[
                      styles.bentoTile,
                      styles.bentoTileDanger,
                      isMutating ? styles.disabledOpacity : null,
                    ]}
                  >
                    <View style={styles.tileIconBubbleDanger}>
                      {closeQueueMutation.isPending ? (
                        <ActivityIndicator
                          size="small"
                          color={theme.colors.danger}
                        />
                      ) : (
                        <Icon
                          name="stop-circle-outline"
                          size={20}
                          color={theme.colors.danger}
                        />
                      )}
                    </View>
                    <Text
                      style={styles.bentoTileDangerLabel}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      Tutup
                    </Text>
                  </PressableScale>
                ) : (
                  <PressableScale
                    onPress={() => {
                      void handleOpenQueue();
                    }}
                    disabled={isMutating}
                    scaleTo={0.95}
                    containerStyle={styles.bentoTileWrap}
                    accessibilityRole="button"
                    accessibilityLabel="Buka sesi antrean hari ini"
                    accessibilityState={{ disabled: isMutating }}
                    style={[
                      styles.bentoTile,
                      styles.bentoTileCobalt,
                      isMutating ? styles.disabledOpacity : null,
                    ]}
                  >
                    <View style={styles.tileIconBubbleCobalt}>
                      {openQueueMutation.isPending ? (
                        <ActivityIndicator
                          size="small"
                          color={theme.colors.primary}
                        />
                      ) : (
                        <Icon
                          name="play-circle-outline"
                          size={20}
                          color={theme.colors.primary}
                        />
                      )}
                    </View>
                    <Text
                      style={styles.bentoTilePrimaryLabel}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      Buka
                    </Text>
                  </PressableScale>
                )}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* SNACKBAR MENGAMBANG */}
      {snackbarMessage ? (
        <View
          pointerEvents="box-none"
          style={styles.snackbarFloating}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <AnimatedSnackbar style={styles.snackbarPill}>
            <Icon
              name="information-circle-outline"
              size={18}
              color={theme.colors.white}
            />
            <Text style={styles.snackbarText} numberOfLines={2}>
              {snackbarMessage}
            </Text>
            <PressableScale
              onPress={() => setSnackbarMessage(null)}
              hitSlop={10}
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel="Tutup pesan"
              style={styles.snackbarClose}
            >
              <Icon name="close" size={18} color={theme.colors.white} />
            </PressableScale>
          </AnimatedSnackbar>
        </View>
      ) : null}

      <BusinessQrModal
        visible={showQrModal}
        onClose={() => setShowQrModal(false)}
        businessId={business.id}
        businessName={business.name}
        category={business.category}
        address={business.address}
      />

      {/* BOTTOM SHEET PUTIH: TAMBAH PELANGGAN WALK-IN */}
      <Modal
        visible={showWalkinModal}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => {
          if (!takeWalkinMutation.isPending) {
            setShowWalkinModal(false);
          }
        }}
      >
        <KeyboardAvoidingView
          style={styles.sheetBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={styles.sheetDismissArea}
            onPress={() => {
              if (!takeWalkinMutation.isPending) {
                setShowWalkinModal(false);
              }
            }}
            accessibilityLabel="Tutup lembar walk-in"
          />
          <AnimatedSheetContent
            visible={showWalkinModal}
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
              <View style={styles.sheetTitleWrap}>
                <Text style={styles.sheetTitleMix} accessibilityRole="header">
                  Tambah tamu{' '}
                  <Text style={styles.sheetTitleAccent}>Walk-In</Text>
                </Text>
                <Text style={styles.sheetDescription}>
                  Catat tamu tanpa aplikasi ke urutan resmi antrean hari ini.
                </Text>
              </View>
              <PressableScale
                onPress={() => {
                  if (!takeWalkinMutation.isPending) {
                    setShowWalkinModal(false);
                  }
                }}
                hitSlop={8}
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                style={styles.sheetCloseBtn}
              >
                <Icon name="close" size={20} color={theme.colors.ink} />
              </PressableScale>
            </View>

            {walkinError ? (
              <View style={styles.sheetErrorBox} accessibilityLiveRegion="polite">
                <Icon
                  name="alert-circle"
                  size={16}
                  color={theme.colors.danger}
                />
                <Text style={styles.sheetErrorText}>{walkinError}</Text>
              </View>
            ) : null}

            <CobaltPillInput
              label="Nama Tamu"
              iconLeft="person-outline"
              value={guestNameInput}
              onChangeText={setGuestNameInput}
              placeholder="Contoh: Ibu Sari"
              maxLength={50}
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={() => {
                void handleSubmitWalkin();
              }}
              editable={!takeWalkinMutation.isPending}
              error={Boolean(walkinError)}
              accessibilityLabel="Nama tamu walk-in"
            />

            <View style={styles.sheetActions}>
              <CobaltGradientButton
                label="Ambil Nomor Walk-In"
                iconLeft="ticket-outline"
                onPress={() => {
                  void handleSubmitWalkin();
                }}
                loading={takeWalkinMutation.isPending}
                disabled={takeWalkinMutation.isPending || !isOnline}
                accessibilityLabel="Simpan dan buat nomor antrean walk-in"
              />

              <PressableScale
                onPress={() => setShowWalkinModal(false)}
                disabled={takeWalkinMutation.isPending}
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel="Batal tambah pelanggan walk-in"
                style={styles.sheetCancelBtn}
              >
                <Text style={styles.sheetCancelText}>Batal</Text>
              </PressableScale>
            </View>
          </AnimatedSheetContent>
        </KeyboardAvoidingView>
      </Modal>

      {/* BOTTOM SHEET PUTIH: SEMUA ANTREAN MENUNGGU */}
      <Modal
        visible={showAllQueueModal}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setShowAllQueueModal(false)}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            style={styles.sheetDismissArea}
            onPress={() => setShowAllQueueModal(false)}
            accessibilityLabel="Tutup daftar lengkap antrean"
          />
          <AnimatedSheetContent
            visible={showAllQueueModal}
            style={[
              styles.sheet,
              styles.fullQueueSheet,
              { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
              <View style={styles.sheetTitleWrap}>
                <Text style={styles.sheetTitleMix} accessibilityRole="header">
                  Antrean{' '}
                  <Text style={styles.sheetTitleAccent}>Menunggu</Text>
                </Text>
                <Text style={styles.sheetDescription}>
                  {waitingTickets.length} pelanggan dalam urutan tunggu hari
                  ini.
                </Text>
              </View>
              <PressableScale
                onPress={() => setShowAllQueueModal(false)}
                hitSlop={8}
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="Tutup daftar antrean"
                style={styles.sheetCloseBtn}
              >
                <Icon name="close" size={20} color={theme.colors.ink} />
              </PressableScale>
            </View>

            <ScrollView
              style={styles.fullQueueScroll}
              contentContainerStyle={styles.fullQueueList}
              showsVerticalScrollIndicator={false}
            >
              {waitingTickets.map((item, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === waitingTickets.length - 1;
                return (
                  <View
                    key={item.ticket_id}
                    style={[
                      styles.fullQueueRow,
                      !isLast ? styles.queueCompactDivider : null,
                    ]}
                  >
                    <View
                      style={[
                        styles.fullQueueNumBadge,
                        isFirst ? styles.queueMiniNumBadgeNext : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.fullQueueNumText,
                          isFirst ? styles.queueMiniNumTextNext : null,
                        ]}
                      >
                        {item.number}
                      </Text>
                    </View>

                    <View style={styles.fullQueueInfo}>
                      <View style={styles.fullQueueNameRow}>
                        <Text
                          style={styles.fullQueueName}
                          numberOfLines={1}
                        >
                          {item.display_name}
                        </Text>
                        {isFirst ? (
                          <View style={styles.nextTag}>
                            <Text style={styles.nextTagText}>Berikutnya</Text>
                          </View>
                        ) : null}
                        {item.source === 'walk_in' ? (
                          <View style={styles.walkinPill}>
                            <Text style={styles.walkinPillText}>Walk-In</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.fullQueueTime}>
                        Diambil pukul {formatWibTimeOnly(item.created_at)} WIB
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </AnimatedSheetContent>
        </View>
      </Modal>

      {/* BOTTOM SHEET PUTIH: KONFIRMASI TUTUP SESI / TIDAK HADIR */}
      <Modal
        visible={confirmAction !== null}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => {
          if (!isMutating) {
            setConfirmAction(null);
          }
        }}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            style={styles.sheetDismissArea}
            onPress={() => {
              if (!isMutating) {
                setConfirmAction(null);
              }
            }}
            accessibilityLabel="Tutup lembar konfirmasi"
          />
          <AnimatedSheetContent
            visible={confirmAction !== null}
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
              <View style={styles.confirmWarnBadge}>
                <Icon
                  name="warning-outline"
                  size={20}
                  color={theme.colors.danger}
                />
              </View>
              <View style={styles.sheetTitleWrap}>
                <Text
                  style={styles.confirmDangerTitle}
                  accessibilityRole="header"
                >
                  {confirmAction?.kind === 'close_queue'
                    ? 'Tutup Antrean Hari Ini?'
                    : confirmAction?.kind === 'no_show'
                      ? `Tandai #${confirmAction.ticket.number} Tidak Hadir?`
                      : ''}
                </Text>
                <Text style={styles.sheetDescription}>
                  {confirmAction?.kind === 'close_queue'
                    ? 'Pengambilan nomor baru akan dihentikan untuk hari ini.'
                    : confirmAction?.kind === 'no_show'
                      ? hasWaiting
                        ? `Nomor #${confirmAction.ticket.number} (${confirmAction.ticket.display_name}) akan ditandai tidak hadir dan sistem langsung memanggil nomor berikutnya.`
                        : `Nomor #${confirmAction.ticket.number} (${confirmAction.ticket.display_name}) akan ditandai tidak hadir dan loket kembali siap.`
                      : ''}
                </Text>
              </View>
              <PressableScale
                onPress={() => {
                  if (!isMutating) {
                    setConfirmAction(null);
                  }
                }}
                hitSlop={8}
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                style={styles.sheetCloseBtn}
              >
                <Icon name="close" size={20} color={theme.colors.ink} />
              </PressableScale>
            </View>

            {confirmAction?.kind === 'close_queue' ? (
              <View style={styles.confirmDangerCallout}>
                <Icon
                  name="alert-circle-outline"
                  size={17}
                  color={theme.colors.danger}
                />
                <Text style={styles.confirmDangerCalloutText}>
                  {waitingTickets.length + (calledTicket ? 1 : 0) > 0
                    ? `Saat ini masih ada ${waitingTickets.length + (calledTicket ? 1 : 0)} tiket aktif. Seluruh tiket yang masih menunggu atau sedang dipanggil akan otomatis hangus (kedaluwarsa).`
                    : 'Menutup antrean akan menghentikan pengambilan nomor baru dan seluruh tiket yang masih menunggu atau sedang dipanggil akan otomatis hangus (kedaluwarsa).'}
                </Text>
              </View>
            ) : null}

            {confirmSheetError ? (
              <View style={styles.sheetErrorBox} accessibilityLiveRegion="polite">
                <Icon
                  name="alert-circle"
                  size={16}
                  color={theme.colors.danger}
                />
                <Text style={styles.sheetErrorText}>{confirmSheetError}</Text>
              </View>
            ) : null}

            <View style={styles.sheetActions}>
              <PressableScale
                onPress={() => {
                  void handleExecuteConfirmAction();
                }}
                disabled={isMutating || !isOnline}
                scaleTo={0.965}
                accessibilityRole="button"
                accessibilityLabel={
                  confirmAction?.kind === 'close_queue'
                    ? 'Ya, tutup antrean hari ini'
                    : 'Konfirmasi pelanggan tidak hadir'
                }
                accessibilityState={{
                  disabled: isMutating || !isOnline,
                  busy: isMutating,
                }}
                style={[
                  styles.confirmDangerBtn,
                  isMutating || !isOnline ? styles.disabledOpacity : null,
                ]}
              >
                {isMutating ? (
                  <ActivityIndicator color={theme.colors.white} />
                ) : (
                  <>
                    <Icon
                      name={
                        confirmAction?.kind === 'close_queue'
                          ? 'stop-circle-outline'
                          : 'person-remove-outline'
                      }
                      size={18}
                      color={theme.colors.white}
                    />
                    <Text style={styles.confirmDangerBtnText}>
                      {confirmAction?.kind === 'close_queue'
                        ? 'Ya, Tutup Antrean'
                        : hasWaiting
                          ? 'Ya, Lanjut Berikutnya'
                          : 'Ya, Tidak Hadir'}
                    </Text>
                  </>
                )}
              </PressableScale>

              <PressableScale
                onPress={() => setConfirmAction(null)}
                disabled={isMutating}
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel="Batalkan tindakan"
                style={styles.sheetCancelBtn}
              >
                <Text style={styles.sheetCancelText}>Batal</Text>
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
  fullWidth: {
    width: '100%',
  },
  disabledOpacity: {
    opacity: 0.45,
  },
  scrollContent: {
    paddingBottom: theme.spacing.xxl,
  },

  /* ---- HEADER ELEMENTS ---- */
  headerCategoryBubble: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.soft,
  },
  ttsHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ttsHeaderBtnActive: {
    backgroundColor: theme.colors.white,
    ...theme.shadows.soft,
  },
  statusHeaderStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    alignSelf: 'flex-start',
    borderRadius: theme.radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusDotOpen: {
    backgroundColor: theme.colors.glass.statusOpenDot,
  },
  statusDotClosed: {
    backgroundColor: theme.colors.muted,
  },
  statusHeaderText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    color: theme.colors.white,
    flexShrink: 1,
  },

  /* ---- BODY & ERROR ---- */
  bodyContent: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },
  errorScreenWrap: {
    flex: 1,
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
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
    fontSize: 19,
    lineHeight: 26,
    color: theme.colors.ink,
    textAlign: 'center',
  },
  errorDesc: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.slateText,
    textAlign: 'center',
  },

  /* ---- KARTU HERO PUTIH ---- */
  heroCard: {
    marginTop: -HERO_OVERLAP,
    backgroundColor: theme.colors.white,
    borderRadius: 26,
    padding: 20,
    gap: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.raised,
  },
  heroCardExpired: {
    borderColor: theme.colors.dangerBorderSoft,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  heroTitleMix: {
    flex: 1,
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  heroTitleAccent: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.primary,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radii.pill,
  },
  timerPillActive: {
    backgroundColor: theme.colors.status.called.background,
  },
  timerPillExpired: {
    backgroundColor: theme.colors.status.cancelled.background,
  },
  timerPillText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.statusInk.called,
    fontVariant: ['tabular-nums'],
  },
  timerPillTextExpired: {
    color: theme.colors.danger,
  },
  metaPill: {
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radii.pill,
  },
  metaPillText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },
  heroCenterBlock: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    gap: 6,
  },
  heroNumberActive: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 54,
    lineHeight: 56,
    color: theme.colors.primary,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  heroNumberExpired: {
    color: theme.colors.danger,
  },
  heroNumberMuted: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 52,
    lineHeight: 54,
    color: theme.colors.muted,
    fontVariant: ['tabular-nums'],
  },
  heroCustomerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    maxWidth: '100%',
  },
  heroCustomerName: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
    color: theme.colors.ink,
    flexShrink: 1,
  },
  walkinPill: {
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radii.pill,
  },
  walkinPillText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11.5,
    color: theme.colors.primary,
  },
  heroSubMeta: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19.5,
    color: theme.colors.slateText,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  heroSubMetaExpired: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.sansSemiBold,
  },
  heroSubtitleCentered: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.slateText,
    textAlign: 'center',
    paddingHorizontal: theme.spacing.sm,
  },
  heroSecondaryWrap: {
    gap: theme.spacing.md,
  },
  softDivider: {
    height: 1,
    backgroundColor: theme.colors.borderSoft,
  },
  heroSecondaryRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  secondaryBtn: {
    minHeight: 46,
    borderRadius: theme.radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.md,
  },
  recallBtn: {
    backgroundColor: theme.colors.primarySoft,
  },
  recallBtnText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 13,
    color: theme.colors.primary,
  },
  noShowBtn: {
    backgroundColor: theme.colors.status.cancelled.background,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorderSoft,
  },
  noShowBtnText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 13,
    color: theme.colors.danger,
  },

  /* ---- BENTO SPLIT ROW ---- */
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  bentoCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  bentoLeft: {
    flex: 0.96,
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  bentoRight: {
    flex: 1.14,
    gap: 8,
  },
  bentoGridRow: {
    flexDirection: 'row',
    gap: 8,
    flex: 1,
  },
  bentoTileWrap: {
    flex: 1,
  },
  bentoTile: {
    flex: 1,
    minHeight: 96,
    backgroundColor: theme.colors.white,
    borderRadius: 20,
    paddingHorizontal: 6,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  bentoTileCobalt: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.statusBorder.info,
  },
  bentoTileDanger: {
    backgroundColor: theme.colors.status.cancelled.background,
    borderColor: theme.colors.dangerBorderSoft,
  },
  tileIconBubbleCobalt: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileIconBubbleCanvas: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileIconBubbleDanger: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoTileLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.ink,
    textAlign: 'center',
  },
  bentoTilePrimaryLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.primary,
    textAlign: 'center',
  },
  bentoTileDangerLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.danger,
    textAlign: 'center',
  },
  bentoStatValue: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 28,
    lineHeight: 32,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },
  bentoStatLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.slateText,
    textAlign: 'center',
  },

  /* ---- QUEUE PREVIEW CARD ---- */
  queueCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  queueCardTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.ink,
  },
  queueCountPill: {
    minWidth: 26,
    height: 24,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueCountText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },
  queueEmptyCompact: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.lg,
    gap: 4,
  },
  queueEmptyTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 13,
    color: theme.colors.ink,
    textAlign: 'center',
  },
  queueEmptyHint: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 11.5,
    lineHeight: 16,
    color: theme.colors.slateText,
    textAlign: 'center',
  },
  queuePreviewList: {
    flex: 1,
  },
  queueCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 7,
  },
  queueCompactDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSoft,
  },
  queueMiniNumBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: theme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueMiniNumBadgeNext: {
    backgroundColor: theme.colors.primary,
  },
  queueMiniNumText: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 13,
    color: theme.colors.ink,
    fontVariant: ['tabular-nums'],
  },
  queueMiniNumTextNext: {
    color: theme.colors.white,
  },
  queueCompactTexts: {
    flex: 1,
    minWidth: 0,
  },
  queueCompactName: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 17,
    color: theme.colors.ink,
  },
  queueCompactMeta: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 11,
    lineHeight: 14,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radii.pill,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  seeAllText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },

  /* ---- SNACKBAR ---- */
  snackbarFloating: {
    position: 'absolute',
    left: theme.spacing.screen,
    right: theme.spacing.screen,
    bottom: theme.spacing.md,
  },
  snackbarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.ink,
    borderRadius: theme.radii.pill,
    paddingLeft: theme.spacing.md + 2,
    paddingRight: theme.spacing.sm,
    paddingVertical: theme.spacing.sm + 4,
    ...theme.shadows.raised,
  },
  snackbarText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.white,
  },
  snackbarClose: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ---- BOTTOM SHEETS PUTIH ---- */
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
  fullQueueSheet: {
    maxHeight: '78%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.border,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
  },
  sheetTitleWrap: {
    flex: 1,
    gap: 3,
  },
  sheetTitleMix: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  sheetTitleAccent: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.primary,
  },
  sheetDescription: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  sheetCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.status.cancelled.background,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorderSoft,
    borderRadius: 14,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
  },
  sheetErrorText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    color: theme.colors.statusInk.cancelled,
  },
  sheetActions: {
    gap: theme.spacing.xs,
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

  /* ---- FULL QUEUE MODAL LIST ---- */
  fullQueueScroll: {
    maxHeight: 380,
  },
  fullQueueList: {
    paddingBottom: theme.spacing.sm,
  },
  fullQueueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 4,
  },
  fullQueueNumBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullQueueNumText: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 15,
    color: theme.colors.ink,
    fontVariant: ['tabular-nums'],
  },
  fullQueueInfo: {
    flex: 1,
    gap: 2,
  },
  fullQueueNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  fullQueueName: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14.5,
    color: theme.colors.ink,
    flexShrink: 1,
  },
  nextTag: {
    backgroundColor: theme.colors.status.called.background,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radii.pill,
  },
  nextTagText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11,
    color: theme.colors.statusInk.called,
  },
  fullQueueTime: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },

  /* ---- CONFIRM DANGER SHEET ---- */
  confirmWarnBadge: {
    width: 42,
    height: 42,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.status.cancelled.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDangerTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 18,
    lineHeight: 24,
    color: theme.colors.ink,
  },
  confirmDangerCallout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.status.cancelled.background,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorderSoft,
    borderRadius: 16,
    padding: theme.spacing.md,
  },
  confirmDangerCalloutText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12.5,
    lineHeight: 18,
    color: theme.colors.statusInk.cancelled,
  },
  confirmDangerBtn: {
    minHeight: 52,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
  },
  confirmDangerBtnText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.white,
  },
});
