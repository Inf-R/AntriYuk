import React, { ComponentRef, useEffect, useRef, useState } from 'react';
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
  TextInput,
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
  GLASS_TAB_BAR_HEIGHT,
  GlassAmbientBackdrop,
  GlassPanel,
  Icon,
  PressableScale,
  useReducedMotion,
  useReduceTransparency,
} from '@/components/ui';

const EXP_OUT = Easing.bezier(0.16, 1, 0.3, 1);

const OWNER_TTS_STORAGE_KEY = 'antriyuk_owner_tts_enabled';
const SNACKBAR_AUTO_HIDE_MS = 4500;
const QUEUE_PREVIEW_LIMIT = 4;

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
  const reduceTransparency = useReduceTransparency();

  const backdropRef = useRef<ComponentRef<typeof View> | null>(null);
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
  const [walkinInputFocused, setWalkinInputFocused] = useState<boolean>(false);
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

  const floatingBottomClearance =
    Math.max(insets.bottom, theme.spacing.md) +
    GLASS_TAB_BAR_HEIGHT +
    theme.spacing.xl;

  if (businessLoading || sessionLoading || queueLoading) {
    return (
      <View
        style={styles.root}
        accessibilityLabel="Memuat konsol antrean pemilik"
      >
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
          <View style={styles.skeletonHeader}>
            <View style={styles.skeletonCircle} />
            <View style={styles.skeletonHeaderTexts}>
              <View style={[styles.skeletonBar, styles.skeletonBarSm]} />
              <View style={[styles.skeletonBar, styles.skeletonBarLg]} />
            </View>
            <View style={styles.skeletonCircle} />
          </View>

          <GlassPanel
            blurTarget={backdropRef}
            variant="elevated"
            radius={26}
            padding={20}
          >
            <View style={styles.skeletonHero}>
              <View style={[styles.skeletonBar, styles.skeletonBarMd]} />
              <View style={styles.skeletonHeroNum} />
              <View style={styles.skeletonHeroBtn} />
            </View>
          </GlassPanel>

          <View style={styles.bentoRow}>
            <GlassPanel
              blurTarget={backdropRef}
              radius={22}
              padding={14}
              style={styles.bentoLeft}
            >
              <View style={styles.skeletonQueueList}>
                <View style={[styles.skeletonBar, styles.skeletonBarMd]} />
                <View style={styles.skeletonRow} />
                <View style={styles.skeletonRow} />
                <View style={styles.skeletonRow} />
              </View>
            </GlassPanel>

            <View style={styles.bentoRight}>
              <View style={styles.bentoGridRow}>
                <View style={styles.skeletonTile} />
                <View style={styles.skeletonTile} />
              </View>
              <View style={styles.bentoGridRow}>
                <View style={styles.skeletonTile} />
                <View style={styles.skeletonTile} />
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
                Gagal Memuat Dasbor
              </Text>
              <Text style={styles.errorDesc}>
                {businessError
                  ? getFriendlyErrorMessage(businessError)
                  : 'Data usaha belum tersedia.'}
              </Text>
              <Pressable
                onPress={() => {
                  void refetchBusiness();
                }}
                accessibilityRole="button"
                accessibilityLabel="Muat ulang data usaha"
                style={({ pressed }) => [
                  styles.heroCtaPill,
                  pressed ? styles.pressedOpacity : null,
                ]}
              >
                <Icon
                  name="refresh-outline"
                  size={18}
                  color={theme.colors.glass.ctaText}
                />
                <Text style={styles.heroCtaText}>Coba Lagi</Text>
              </Pressable>
            </View>
          </GlassPanel>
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

  // Konfigurasi CTA pil putih di dalam kartu hero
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
            refreshing={isRefreshing}
            onRefresh={() => {
              void handleRefreshAll();
            }}
            tintColor={theme.colors.glass.textPrimary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* 1. HEADER EDITORIAL (AVATAR KACA + SALAM + NAMA TOKO SERIF MIRING + SUARA TTS) */}
        <View style={styles.headerRow}>
          <GlassPanel
            blurTarget={backdropRef}
            variant="elevated"
            radius={theme.radii.pill}
            style={styles.avatarGlass}
            contentStyle={styles.avatarContent}
          >
            <CategoryIcon
              category={business.category}
              size={22}
              color={theme.colors.glass.textPrimary}
            />
          </GlassPanel>

          <View style={styles.headerCenter}>
            <Text style={styles.greetingLabel}>Selamat datang kembali</Text>
            <Text
              style={styles.businessNameSerif}
              numberOfLines={1}
              accessibilityRole="header"
            >
              {business.name}
            </Text>
            <View style={styles.statusSubRow}>
              <View
                style={[
                  styles.statusDot,
                  isQueueOpen ? styles.statusDotOpen : styles.statusDotClosed,
                ]}
              />
              <Text style={styles.statusSubText} numberOfLines={1}>
                {isQueueOpen ? 'Buka' : 'Tutup'} · {categoryLabel}
                {business.address ? ` · ${business.address}` : ''}
              </Text>
            </View>
          </View>

          <GlassPanel
            blurTarget={backdropRef}
            variant={ttsEnabled ? 'cobalt' : 'default'}
            radius={theme.radii.pill}
            onPress={handleToggleTts}
            accessibilityRole="switch"
            accessibilityState={{ checked: ttsEnabled }}
            accessibilityLabel={`Suara panggilan otomatis ${ttsEnabled ? 'aktif' : 'mati'}`}
            style={styles.ttsButtonGlass}
            contentStyle={styles.ttsButtonContent}
          >
            <Icon
              name={ttsEnabled ? 'volume-high' : 'volume-mute-outline'}
              size={20}
              color={theme.colors.glass.textPrimary}
            />
          </GlassPanel>
        </View>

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

        {/* 2. KARTU HERO KACA (SATU KARTU, EMPAT KONDISI) */}
        <GlassPanel
          blurTarget={backdropRef}
          variant={
            isQueueOpen && calledTicket && isGraceExpired
              ? 'danger'
              : 'elevated'
          }
          intensity={44}
          radius={26}
          padding={20}
        >
          <View style={styles.heroCardInner}>
            {/* Baris judul hero (campuran Sans + Serif miring) & badge timer/meta */}
            <View style={styles.heroTopRow}>
              <Text style={styles.heroTitleMix} numberOfLines={2}>
                {!isQueueOpen ? (
                  <>
                    Antrean sedang{' '}
                    <Text style={styles.heroTitleSerifItalic}>tutup</Text>
                  </>
                ) : calledTicket ? (
                  <>
                    Nomor antrean{' '}
                    <Text style={styles.heroTitleSerifItalic}>saat ini</Text>
                  </>
                ) : nextWaitingTicket ? (
                  <>
                    Antrean siap{' '}
                    <Text style={styles.heroTitleSerifItalic}>dipanggil</Text>
                  </>
                ) : (
                  <>
                    Loket siap{' '}
                    <Text style={styles.heroTitleSerifItalic}>melayani</Text>
                  </>
                )}
              </Text>

              {isQueueOpen && calledTicket ? (
                <View
                  style={[
                    styles.timerGlassPill,
                    isGraceExpired
                      ? styles.timerGlassPillExpired
                      : styles.timerGlassPillActive,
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
                        ? theme.colors.glass.statusDangerAccent
                        : theme.colors.glass.statusOpenDot
                    }
                  />
                  <Text
                    style={[
                      styles.timerGlassText,
                      isGraceExpired ? styles.timerGlassTextExpired : null,
                    ]}
                  >
                    {isGraceExpired
                      ? '00:00 · Habis'
                      : formatCountdown(remainingSeconds)}
                  </Text>
                </View>
              ) : lastNumber > 0 ? (
                <View style={styles.metaGlassPill}>
                  <Text style={styles.metaGlassText}>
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
                      <View style={styles.walkinGlassPill}>
                        <Text style={styles.walkinGlassText}>Walk-In</Text>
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
                      <View style={styles.walkinGlassPill}>
                        <Text style={styles.walkinGlassText}>Walk-In</Text>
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

            {/* Tombol pil putih kontras tinggi (Pure White + Deep Cobalt) */}
            <PressableScale
              onPress={handlePrimaryHeroPress}
              scaleTo={0.965}
              pressedOpacity={0.92}
              disabled={isMutating}
              accessibilityRole="button"
              accessibilityLabel={primaryHeroLabel}
              accessibilityState={{
                disabled: isMutating,
                busy: primaryHeroLoading,
              }}
              style={[
                styles.heroCtaPill,
                isMutating && !primaryHeroLoading
                  ? styles.disabledOpacity
                  : null,
              ]}
            >
              {primaryHeroLoading ? (
                <ActivityIndicator
                  color={theme.colors.glass.ctaText}
                  accessibilityLabel="Memproses"
                />
              ) : (
                <>
                  {!isQueueOpen ? (
                    <Icon
                      name="play"
                      size={18}
                      color={theme.colors.glass.ctaText}
                    />
                  ) : hasCalled ? (
                    <Icon
                      name={
                        hasWaiting
                          ? 'checkmark-done'
                          : 'checkmark-circle-outline'
                      }
                      size={20}
                      color={theme.colors.glass.ctaText}
                    />
                  ) : null}

                  <Text style={styles.heroCtaText} numberOfLines={1}>
                    {primaryHeroLabel}
                  </Text>

                  {isQueueOpen && !hasCalled ? (
                    <Icon
                      name="arrow-forward"
                      size={18}
                      color={theme.colors.glass.ctaText}
                    />
                  ) : null}
                </>
              )}
            </PressableScale>

            {/* Aksi sekunder saat ada tiket sedang dipanggil */}
            {isQueueOpen && calledTicket ? (
              <View style={styles.heroSecondaryWrap}>
                <View style={styles.glassDividerLine} />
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
                      styles.secondaryGlassBtn,
                      styles.recallGlassBtn,
                      recallDisabled ? styles.disabledOpacity : null,
                    ]}
                  >
                    {recallTicketMutation.isPending ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.glass.textPrimary}
                      />
                    ) : (
                      <Icon
                        name="volume-high-outline"
                        size={16}
                        color={theme.colors.glass.textPrimary}
                      />
                    )}
                    <Text style={styles.secondaryGlassBtnText} numberOfLines={1}>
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
                      styles.secondaryGlassBtn,
                      styles.noShowGlassBtn,
                      isMutating ? styles.disabledOpacity : null,
                    ]}
                  >
                    {markNoShowMutation.isPending ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.glass.statusDangerText}
                      />
                    ) : (
                      <Icon
                        name="person-remove-outline"
                        size={16}
                        color={theme.colors.glass.statusDangerAccent}
                      />
                    )}
                    <Text
                      style={styles.noShowGlassBtnText}
                      numberOfLines={1}
                    >
                      Tidak hadir
                    </Text>
                  </PressableScale>
                </View>
              </View>
            ) : null}
          </View>
        </GlassPanel>

        {/* 3. BENTO SPLIT ROW (KIRI: ANTREAN MENUNGGU · KANAN: GRID AKSI KACA 2x2) */}
        <View style={styles.bentoRow}>
          {/* KIRI: KARTU ANTREAN MENUNGGU */}
          <GlassPanel
            blurTarget={backdropRef}
            variant="default"
            intensity={36}
            radius={22}
            padding={14}
            style={styles.bentoLeft}
            contentStyle={styles.queueCardContent}
          >
            <View style={styles.queueCardHeader}>
              <Text style={styles.queueCardTitle} accessibilityRole="header">
                Antrean
              </Text>
              <View style={styles.queueCountGlassPill}>
                <Text style={styles.queueCountGlassText}>
                  {waitingTickets.length}
                </Text>
              </View>
            </View>

            {previewWaitingTickets.length === 0 ? (
              <View style={styles.queueEmptyCompact}>
                <Icon
                  name="people-outline"
                  size={20}
                  color={theme.colors.glass.textMuted}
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
                        <Text style={styles.queueCompactMeta} numberOfLines={1}>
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
                  color={theme.colors.glass.textSecondary}
                />
              </PressableScale>
            ) : null}
          </GlassPanel>

          {/* KANAN: GRID KACA 2x2 (WALK-IN, QR LOKET, SELESAI HARI INI, TUTUP/BUKA SESI) */}
          <View style={styles.bentoRight}>
            <View style={styles.bentoGridRow}>
              <GlassPanel
                blurTarget={backdropRef}
                variant="cobalt"
                intensity={36}
                radius={20}
                padding={12}
                onPress={handleOpenWalkinModal}
                disabled={!isQueueOpen || isMutating}
                accessibilityLabel="Tambah pelanggan walk-in tanpa aplikasi"
                style={styles.bentoTileWrap}
                contentStyle={styles.bentoTileContent}
              >
                <View style={styles.tileIconBubbleCobalt}>
                  <Icon
                    name="person-add-outline"
                    size={20}
                    color={theme.colors.glass.textPrimary}
                  />
                </View>
                <Text style={styles.bentoTileLabel} numberOfLines={1}>
                  Walk-In
                </Text>
              </GlassPanel>

              <GlassPanel
                blurTarget={backdropRef}
                variant="default"
                intensity={36}
                radius={20}
                padding={12}
                onPress={() => setShowQrModal(true)}
                accessibilityLabel="Tampilkan QR Code loket antrean"
                style={styles.bentoTileWrap}
                contentStyle={styles.bentoTileContent}
              >
                <View style={styles.tileIconBubble}>
                  <Icon
                    name="qr-code-outline"
                    size={20}
                    color={theme.colors.glass.textPrimary}
                  />
                </View>
                <Text style={styles.bentoTileLabel} numberOfLines={1}>
                  QR Loket
                </Text>
              </GlassPanel>
            </View>

            <View style={styles.bentoGridRow}>
              <GlassPanel
                blurTarget={backdropRef}
                variant="default"
                intensity={36}
                radius={20}
                padding={12}
                onPress={() => router.push('/(pemilik)/ringkasan')}
                accessibilityLabel={`${doneTodayCount} layanan selesai hari ini. Buka Ringkasan Harian`}
                style={styles.bentoTileWrap}
                contentStyle={styles.bentoTileContent}
              >
                <Text
                  style={styles.bentoStatValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {doneTodayCount}
                </Text>
                <Text style={styles.bentoStatLabel} numberOfLines={1}>
                  Selesai
                </Text>
              </GlassPanel>

              {isQueueOpen ? (
                <GlassPanel
                  blurTarget={backdropRef}
                  variant="danger"
                  intensity={36}
                  radius={20}
                  padding={12}
                  onPress={handleConfirmCloseQueue}
                  disabled={isMutating}
                  accessibilityLabel="Tutup antrean usaha hari ini"
                  style={styles.bentoTileWrap}
                  contentStyle={styles.bentoTileContent}
                >
                  <View style={styles.tileIconBubbleDanger}>
                    {closeQueueMutation.isPending ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.glass.statusDangerAccent}
                      />
                    ) : (
                      <Icon
                        name="stop-circle-outline"
                        size={20}
                        color={theme.colors.glass.statusDangerAccent}
                      />
                    )}
                  </View>
                  <Text style={styles.bentoTileDangerLabel} numberOfLines={1}>
                    Tutup Sesi
                  </Text>
                </GlassPanel>
              ) : (
                <GlassPanel
                  blurTarget={backdropRef}
                  variant="cobalt"
                  intensity={36}
                  radius={20}
                  padding={12}
                  onPress={() => {
                    void handleOpenQueue();
                  }}
                  disabled={isMutating}
                  accessibilityLabel="Buka sesi antrean hari ini"
                  style={styles.bentoTileWrap}
                  contentStyle={styles.bentoTileContent}
                >
                  <View style={styles.tileIconBubbleCobalt}>
                    {openQueueMutation.isPending ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.glass.textPrimary}
                      />
                    ) : (
                      <Icon
                        name="play-circle-outline"
                        size={20}
                        color={theme.colors.glass.textPrimary}
                      />
                    )}
                  </View>
                  <Text style={styles.bentoTileLabel} numberOfLines={1}>
                    Buka Sesi
                  </Text>
                </GlassPanel>
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* SNACKBAR MENGAMBANG DI ATAS NAVIGASI KACA */}
      {snackbarMessage ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.snackbarFloating,
            {
              bottom:
                Math.max(insets.bottom, theme.spacing.md) +
                GLASS_TAB_BAR_HEIGHT +
                theme.spacing.md,
            },
          ]}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <AnimatedSnackbar
            style={[
              styles.snackbarPill,
              reduceTransparency ? styles.snackbarPillSolid : null,
            ]}
          >
            <Icon
              name="information-circle-outline"
              size={18}
              color={theme.colors.glass.textPrimary}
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
              <Icon
                name="close"
                size={18}
                color={theme.colors.glass.textPrimary}
              />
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

      {/* LEMBAR KACA GELAP: TAMBAH PELANGGAN WALK-IN */}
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
              styles.glassSheet,
              reduceTransparency ? styles.glassSheetSolid : null,
              {
                paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
              },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
              <View style={styles.sheetTitleWrap}>
                <Text style={styles.sheetTitleMix} accessibilityRole="header">
                  Tambah tamu{' '}
                  <Text style={styles.sheetTitleSerif}>Walk-In</Text>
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
                <Icon
                  name="close"
                  size={20}
                  color={theme.colors.glass.textPrimary}
                />
              </PressableScale>
            </View>

            {walkinError ? (
              <View style={styles.sheetErrorBox} accessibilityLiveRegion="polite">
                <Icon
                  name="alert-circle"
                  size={16}
                  color={theme.colors.glass.statusDangerAccent}
                />
                <Text style={styles.sheetErrorText}>{walkinError}</Text>
              </View>
            ) : null}

            <View style={styles.darkFieldGroup}>
              <Text style={styles.darkFieldLabel}>Nama Tamu</Text>
              <View
                style={[
                  styles.darkFieldShell,
                  walkinInputFocused ? styles.darkFieldShellFocused : null,
                  walkinError ? styles.darkFieldShellError : null,
                ]}
              >
                <Icon
                  name="person-outline"
                  size={18}
                  color={
                    walkinInputFocused
                      ? theme.colors.glass.textPrimary
                      : theme.colors.glass.textMuted
                  }
                />
                <TextInput
                  value={guestNameInput}
                  onChangeText={setGuestNameInput}
                  onFocus={() => setWalkinInputFocused(true)}
                  onBlur={() => setWalkinInputFocused(false)}
                  placeholder="Contoh: Ibu Sari"
                  placeholderTextColor={theme.colors.glass.textMuted}
                  selectionColor={theme.colors.accent}
                  cursorColor={theme.colors.glass.textPrimary}
                  maxLength={50}
                  autoCapitalize="words"
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    void handleSubmitWalkin();
                  }}
                  editable={!takeWalkinMutation.isPending}
                  accessibilityLabel="Nama tamu walk-in"
                  style={styles.darkTextInput}
                />
              </View>
            </View>

            <View style={styles.sheetActions}>
              <PressableScale
                onPress={() => {
                  void handleSubmitWalkin();
                }}
                scaleTo={0.965}
                pressedOpacity={0.92}
                disabled={takeWalkinMutation.isPending || !isOnline}
                accessibilityRole="button"
                accessibilityLabel="Simpan dan buat nomor antrean walk-in"
                accessibilityState={{
                  disabled: takeWalkinMutation.isPending || !isOnline,
                  busy: takeWalkinMutation.isPending,
                }}
                style={[
                  styles.heroCtaPill,
                  takeWalkinMutation.isPending || !isOnline
                    ? styles.disabledOpacity
                    : null,
                ]}
              >
                {takeWalkinMutation.isPending ? (
                  <ActivityIndicator color={theme.colors.glass.ctaText} />
                ) : (
                  <>
                    <Icon
                      name="ticket-outline"
                      size={18}
                      color={theme.colors.glass.ctaText}
                    />
                    <Text style={styles.heroCtaText}>Ambil Nomor Walk-In</Text>
                  </>
                )}
              </PressableScale>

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

      {/* LEMBAR KACA GELAP: SEMUA ANTREAN MENUNGGU */}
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
              styles.glassSheet,
              styles.fullQueueSheet,
              reduceTransparency ? styles.glassSheetSolid : null,
              {
                paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
              },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
              <View style={styles.sheetTitleWrap}>
                <Text style={styles.sheetTitleMix} accessibilityRole="header">
                  Antrean{' '}
                  <Text style={styles.sheetTitleSerif}>Menunggu</Text>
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
                <Icon
                  name="close"
                  size={20}
                  color={theme.colors.glass.textPrimary}
                />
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
                          <View style={styles.nextGlassTag}>
                            <Text style={styles.nextGlassTagText}>
                              Berikutnya
                            </Text>
                          </View>
                        ) : null}
                        {item.source === 'walk_in' ? (
                          <View style={styles.walkinGlassPill}>
                            <Text style={styles.walkinGlassText}>Walk-In</Text>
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

      {/* LEMBAR KACA GELAP: KONFIRMASI TUTUP SESI / TIDAK HADIR */}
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
              styles.glassSheet,
              styles.glassSheetDanger,
              reduceTransparency ? styles.glassSheetSolid : null,
              {
                paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
              },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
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
                <Icon
                  name="close"
                  size={20}
                  color={theme.colors.glass.textPrimary}
                />
              </PressableScale>
            </View>

            {confirmAction?.kind === 'close_queue' ? (
              <View style={styles.confirmDangerCallout}>
                <Icon
                  name="warning-outline"
                  size={17}
                  color={theme.colors.glass.statusDangerAccent}
                />
                <Text style={styles.confirmDangerCalloutText}>
                  {waitingTickets.length + (calledTicket ? 1 : 0) > 0
                    ? `Saat ini masih ada ${waitingTickets.length + (calledTicket ? 1 : 0)} tiket aktif. Seluruh tiket yang masih menunggu atau sedang dipanggil akan otomatis hangus (kedaluwarsa).`
                    : 'Menutup antrean akan menghentikan pengambilan nomor baru dan seluruh tiket yang masih menunggu atau sedang dipanggil akan otomatis hangus (kedaluwarsa).'}
                </Text>
              </View>
            ) : null}

            {confirmSheetError ? (
              <View
                style={styles.sheetErrorBox}
                accessibilityLiveRegion="polite"
              >
                <Icon
                  name="alert-circle"
                  size={16}
                  color={theme.colors.glass.statusDangerAccent}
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
                  <ActivityIndicator
                    color={theme.colors.glass.statusDangerText}
                  />
                ) : (
                  <>
                    <Icon
                      name={
                        confirmAction?.kind === 'close_queue'
                          ? 'stop-circle-outline'
                          : 'person-remove-outline'
                      }
                      size={18}
                      color={theme.colors.glass.statusDangerText}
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
    backgroundColor: theme.colors.glass.backdropDeep,
  },
  flex: {
    flex: 1,
  },
  pressedOpacity: {
    opacity: 0.8,
  },
  disabledOpacity: {
    opacity: 0.45,
  },

  /* ---- SKELETON GELAP SELARAS ---- */
  skeletonWrap: {
    flex: 1,
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  skeletonCircle: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surface,
  },
  skeletonHeaderTexts: {
    flex: 1,
    gap: 8,
  },
  skeletonBar: {
    height: 14,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.glass.surfaceElevated,
  },
  skeletonBarSm: {
    width: '45%',
    height: 11,
  },
  skeletonBarMd: {
    width: '55%',
    height: 16,
  },
  skeletonBarLg: {
    width: '72%',
    height: 22,
  },
  skeletonHero: {
    alignItems: 'center',
    gap: theme.spacing.lg,
  },
  skeletonHeroNum: {
    width: 110,
    height: 70,
    borderRadius: theme.radii.tile,
    backgroundColor: theme.colors.glass.surfaceElevated,
  },
  skeletonHeroBtn: {
    width: '100%',
    height: 52,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
  },
  skeletonQueueList: {
    gap: theme.spacing.md,
  },
  skeletonRow: {
    width: '100%',
    height: 36,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.glass.surface,
  },
  skeletonTile: {
    flex: 1,
    minHeight: 88,
    borderRadius: 20,
    backgroundColor: theme.colors.glass.surface,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },

  /* ---- ERROR SCREEN ---- */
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
    width: 56,
    height: 56,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 19,
    lineHeight: 26,
    color: theme.colors.glass.textPrimary,
    textAlign: 'center',
  },
  errorDesc: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
  },

  /* ---- SCROLL CONTAINER ---- */
  scrollContent: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },

  /* ---- 1. HEADER EDITORIAL ---- */
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  avatarGlass: {
    width: 48,
    height: 48,
  },
  avatarContent: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    gap: 1,
  },
  greetingLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textSecondary,
  },
  businessNameSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 28,
    lineHeight: 33,
    color: theme.colors.glass.textPrimary,
  },
  statusSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: theme.radii.pill,
  },
  statusDotOpen: {
    backgroundColor: theme.colors.glass.statusOpenDot,
  },
  statusDotClosed: {
    backgroundColor: theme.colors.muted,
  },
  statusSubText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textSecondary,
    flex: 1,
  },
  ttsButtonGlass: {
    width: 48,
    height: 48,
  },
  ttsButtonContent: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ---- 2. KARTU HERO KACA ---- */
  heroCardInner: {
    gap: theme.spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  heroTitleMix: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 15,
    lineHeight: 22,
    color: theme.colors.glass.textSecondary,
    flex: 1,
  },
  heroTitleSerifItalic: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 21,
    color: theme.colors.glass.textPrimary,
  },
  timerGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 5,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
  },
  timerGlassPillActive: {
    backgroundColor: theme.colors.glass.statusOpenBg,
    borderColor: theme.colors.glass.statusOpenBorder,
  },
  timerGlassPillExpired: {
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderColor: theme.colors.glass.statusDangerBorder,
  },
  timerGlassText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  timerGlassTextExpired: {
    color: theme.colors.glass.statusDangerText,
  },
  metaGlassPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 5,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusNeutralBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusNeutralBorder,
  },
  metaGlassText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  heroCenterBlock: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.xs,
  },
  heroNumberActive: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 74,
    lineHeight: 82,
    letterSpacing: -2,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  heroNumberExpired: {
    color: theme.colors.glass.statusDangerText,
  },
  heroNumberMuted: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 58,
    lineHeight: 66,
    color: theme.colors.glass.textMuted,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  heroCustomerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  heroCustomerName: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 17,
    lineHeight: 22,
    color: theme.colors.glass.textPrimary,
    textAlign: 'center',
  },
  heroSubMeta: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  heroSubMetaExpired: {
    fontFamily: theme.fonts.sansSemiBold,
    color: theme.colors.glass.statusDangerText,
  },
  heroSubtitleCentered: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
    maxWidth: 270,
  },
  walkinGlassPill: {
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusCobaltBorder,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radii.pill,
  },
  walkinGlassText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11,
    lineHeight: 15,
    color: theme.colors.glass.textPrimary,
  },

  /* ---- CTA PIL PUTIH UTAMA ---- */
  heroCtaPill: {
    minHeight: 54,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.ctaSurface,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    ...theme.shadows.soft,
  },
  heroCtaPressed: {
    opacity: 0.9,
  },
  heroCtaText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    lineHeight: 20,
    color: theme.colors.glass.ctaText,
  },

  /* ---- AKSI SEKUNDER DI HERO ---- */
  heroSecondaryWrap: {
    gap: theme.spacing.md,
  },
  glassDividerLine: {
    height: 1,
    backgroundColor: theme.colors.glass.divider,
  },
  heroSecondaryRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.spacing.sm + 2,
  },
  secondaryGlassBtn: {
    flex: 1,
    minHeight: theme.sizes.touchMin,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  recallGlassBtn: {
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderColor: theme.colors.glass.statusCobaltBorder,
  },
  secondaryGlassBtnText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textPrimary,
    flexShrink: 1,
  },
  noShowGlassBtn: {
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderColor: theme.colors.glass.statusDangerBorder,
  },
  noShowGlassBtnText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.statusDangerText,
    flexShrink: 1,
  },

  /* ---- 3. BENTO SPLIT ROW ---- */
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.spacing.md,
  },
  bentoLeft: {
    flex: 1.15,
  },
  queueCardContent: {
    flex: 1,
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  queueCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  queueCardTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14,
    lineHeight: 19,
    color: theme.colors.glass.textPrimary,
  },
  queueCountGlassPill: {
    minWidth: 24,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusCobaltBorder,
    alignItems: 'center',
  },
  queueCountGlassText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11,
    lineHeight: 15,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  queueEmptyCompact: {
    flex: 1,
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: theme.spacing.md,
  },
  queueEmptyTitle: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textPrimary,
    textAlign: 'center',
  },
  queueEmptyHint: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 11,
    lineHeight: 16,
    color: theme.colors.glass.textMuted,
    textAlign: 'center',
  },
  queuePreviewList: {
    flex: 1,
  },
  queueCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: 7,
  },
  queueCompactDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.glass.divider,
  },
  queueMiniNumBadge: {
    minWidth: 30,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.glass.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueMiniNumBadgeNext: {
    backgroundColor: theme.colors.glass.ctaSurface,
    borderColor: theme.colors.glass.ctaSurface,
  },
  queueMiniNumText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  queueMiniNumTextNext: {
    color: theme.colors.glass.ctaText,
  },
  queueCompactTexts: {
    flex: 1,
    gap: 1,
  },
  queueCompactName: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 17,
    color: theme.colors.glass.textPrimary,
  },
  queueCompactMeta: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 11,
    lineHeight: 14,
    color: theme.colors.glass.textMuted,
    fontVariant: ['tabular-nums'],
  },
  seeAllBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: theme.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: theme.colors.glass.divider,
  },
  seeAllText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textSecondary,
  },

  /* ---- GRID AKSI KACA 2x2 ---- */
  bentoRight: {
    flex: 0.95,
    gap: 10,
    justifyContent: 'space-between',
  },
  bentoGridRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  bentoTileWrap: {
    flex: 1,
    minHeight: 88,
  },
  bentoTileContent: {
    flex: 1,
    minHeight: 88,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  tileIconBubble: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileIconBubbleCobalt: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusCobaltBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileIconBubbleDanger: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoTileLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textPrimary,
    textAlign: 'center',
  },
  bentoTileDangerLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.statusDangerText,
    textAlign: 'center',
  },
  bentoStatValue: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 28,
    lineHeight: 32,
    color: theme.colors.glass.textPrimary,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  bentoStatLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
  },

  /* ---- SNACKBAR MENGAMBANG ---- */
  snackbarFloating: {
    position: 'absolute',
    left: theme.spacing.screen,
    right: theme.spacing.screen,
  },
  snackbarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
    backgroundColor: theme.colors.glass.tabBarSurface,
    borderWidth: 1,
    borderColor: theme.colors.glass.borderHighlight,
    borderRadius: theme.radii.button,
    paddingLeft: theme.spacing.lg,
    paddingRight: theme.spacing.sm,
    paddingVertical: theme.spacing.sm + 2,
    ...theme.shadows.raised,
  },
  snackbarPillSolid: {
    backgroundColor: theme.colors.glass.surfaceSolid,
  },
  snackbarText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textPrimary,
    flex: 1,
  },
  snackbarClose: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ---- LEMBAR BAWAH KACA GELAP (WALK-IN & DAFTAR LENGKAP) ---- */
  sheetBackdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-end',
  },
  sheetDismissArea: {
    flex: 1,
  },
  glassSheet: {
    backgroundColor: theme.colors.glass.tabBarSurface,
    borderTopLeftRadius: theme.radii.sheet,
    borderTopRightRadius: theme.radii.sheet,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: theme.colors.glass.borderHighlight,
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.md,
    ...theme.shadows.raised,
  },
  glassSheetSolid: {
    backgroundColor: theme.colors.glass.surfaceSolid,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.borderHighlight,
    marginBottom: theme.spacing.lg,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  sheetTitleWrap: {
    flex: 1,
    gap: 3,
  },
  sheetTitleMix: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 20,
    lineHeight: 26,
    color: theme.colors.glass.textPrimary,
  },
  sheetTitleSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 25,
    color: theme.colors.glass.textPrimary,
  },
  sheetDescription: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.glass.textSecondary,
  },
  sheetCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    borderRadius: theme.radii.input,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
    marginBottom: theme.spacing.md,
  },
  sheetErrorText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.statusDangerText,
    flex: 1,
  },
  darkFieldGroup: {
    gap: 6,
    marginBottom: theme.spacing.lg,
  },
  darkFieldLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textPrimary,
  },
  darkFieldShell: {
    minHeight: theme.sizes.inputHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
    backgroundColor: theme.colors.glass.surfaceMuted,
    borderRadius: theme.radii.input,
    borderWidth: 1.5,
    borderColor: theme.colors.glass.border,
    paddingHorizontal: theme.spacing.md + 2,
  },
  darkFieldShellFocused: {
    borderColor: theme.colors.glass.borderHighlight,
    backgroundColor: theme.colors.glass.surfaceElevated,
  },
  darkFieldShellError: {
    borderColor: theme.colors.glass.statusDangerAccent,
  },
  darkTextInput: {
    flex: 1,
    minHeight: theme.sizes.inputHeight - 4,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 15,
    lineHeight: 20,
    color: theme.colors.glass.textPrimary,
    paddingVertical: 0,
  },
  sheetActions: {
    gap: theme.spacing.sm,
  },
  sheetCancelBtn: {
    minHeight: theme.sizes.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.pill,
  },
  sheetCancelText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.glass.textSecondary,
  },
  glassSheetDanger: {
    borderColor: theme.colors.glass.statusDangerBorder,
  },
  confirmDangerTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 19,
    lineHeight: 25,
    color: theme.colors.glass.statusDangerText,
  },
  confirmDangerCallout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm + 2,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    borderRadius: theme.radii.tile,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  confirmDangerCalloutText: {
    flex: 1,
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.glass.textSecondary,
  },
  confirmDangerBtn: {
    minHeight: 54,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
  },
  confirmDangerBtnText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.glass.statusDangerText,
  },

  /* ---- LEMBAR DAFTAR LENGKAP ---- */
  fullQueueSheet: {
    maxHeight: '76%',
  },
  fullQueueScroll: {
    flexGrow: 0,
  },
  fullQueueList: {
    paddingBottom: theme.spacing.md,
  },
  fullQueueRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  fullQueueNumBadge: {
    minWidth: 42,
    height: 36,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.sm + 4,
    backgroundColor: theme.colors.glass.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullQueueNumText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    lineHeight: 20,
    color: theme.colors.glass.textPrimary,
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
    gap: theme.spacing.xs + 2,
  },
  fullQueueName: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 15,
    lineHeight: 20,
    color: theme.colors.glass.textPrimary,
    flexShrink: 1,
  },
  nextGlassTag: {
    backgroundColor: theme.colors.glass.ctaSurface,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radii.pill,
  },
  nextGlassTagText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11,
    lineHeight: 15,
    color: theme.colors.glass.ctaText,
  },
  fullQueueTime: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
