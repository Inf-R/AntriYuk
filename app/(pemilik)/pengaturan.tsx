import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useMyBusiness, useUpdateBusiness } from '@/hooks/useMyBusiness';
import { useOnline } from '@/hooks/useOnline';
import { OfflineBanner } from '@/components/OfflineBanner';
import { BusinessQrModal } from '@/components/BusinessQrModal';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { BUSINESS_CATEGORIES, businessFormSchema } from '@/lib/validation';
import { theme } from '@/lib/theme';
import type { BusinessCategory } from '@/types/database';
import {
  AnimatedSnackbar,
  CategoryIcon,
  Chip,
  CobaltGradientButton,
  CobaltPillInput,
  CurvedCobaltHeader,
  Icon,
  PressableScale,
  Skeleton,
  Stepper,
} from '@/components/ui';

const SNACKBAR_AUTO_HIDE_MS = 4000;

export default function PengaturanUsahaScreen() {
  const { isOnline } = useOnline();

  const {
    data: business,
    isLoading,
    error: loadError,
    refetch,
  } = useMyBusiness();
  const updateBusinessMutation = useUpdateBusiness(business?.id);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('klinik');
  const [address, setAddress] = useState('');
  const [avgServiceMinutesText, setAvgServiceMinutesText] = useState('10');
  const [graceMinutesText, setGraceMinutesText] = useState('5');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);

  useEffect(() => {
    if (business) {
      setName(business.name);
      setCategory(business.category);
      setAddress(business.address ?? '');
      setAvgServiceMinutesText(String(business.avg_service_minutes));
      setGraceMinutesText(String(business.grace_minutes));
    }
  }, [business]);

  useEffect(() => {
    if (!successMessage) {
      return;
    }
    const timer = setTimeout(() => {
      setSuccessMessage(null);
    }, SNACKBAR_AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [successMessage]);

  async function handleSave(): Promise<void> {
    setErrorMessage(null);
    setSuccessMessage(null);

    const avgParsed = Number.parseInt(avgServiceMinutesText.trim(), 10);
    const graceParsed = Number.parseInt(graceMinutesText.trim(), 10);

    const parsed = businessFormSchema.safeParse({
      name,
      category,
      address,
      avgServiceMinutes: Number.isNaN(avgParsed) ? 0 : avgParsed,
      graceMinutes: Number.isNaN(graceParsed) ? 0 : graceParsed,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue?.message ?? 'Periksa kembali data pengaturan usaha Anda.'
      );
      return;
    }

    try {
      await updateBusinessMutation.mutateAsync(parsed.data);
      setSuccessMessage('Pengaturan usaha berhasil disimpan.');
    } catch (err: unknown) {
      setErrorMessage(getFriendlyErrorMessage(err));
    }
  }

  if (isLoading) {
    return (
      <View style={styles.root} accessibilityLabel="Memuat pengaturan usaha">
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Pengaturan"
          titleAccent="Usaha"
          subtitle="Kelola profil loket, estimasi waktu, dan QR antrean"
        />
        <View style={styles.bodyContent}>
          <Skeleton width="100%" height={280} radius={24} />
          <Skeleton width="100%" height={200} radius={24} />
        </View>
      </View>
    );
  }

  if (loadError || !business) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Pengaturan"
          titleAccent="Usaha"
          subtitle="Kelola profil loket, estimasi waktu, dan QR antrean"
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
              Gagal Memuat Pengaturan
            </Text>
            <Text style={styles.errorDesc}>
              {loadError
                ? getFriendlyErrorMessage(loadError)
                : 'Data usaha tidak ditemukan.'}
            </Text>
            <CobaltGradientButton
              label="Coba Lagi"
              iconLeft="refresh-outline"
              onPress={() => {
                void refetch();
              }}
              accessibilityLabel="Muat ulang pengaturan usaha"
              style={styles.fullWidth}
            />
          </View>
        </View>
      </View>
    );
  }

  const isSaving = updateBusinessMutation.isPending;
  const isActionDisabled = isSaving || !isOnline;
  const selectedCategoryLabel =
    BUSINESS_CATEGORIES.find((c) => c.value === category)?.label ?? category;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {/* CURVED COBALT HEADER */}
          <CurvedCobaltHeader
            title="Pengaturan"
            titleAccent="Usaha"
            subtitle="Kelola profil loket, estimasi waktu, dan QR antrean"
          />

          <View style={styles.bodyContent}>
            <OfflineBanner />

            {errorMessage ? (
              <View
                style={styles.errorBannerBox}
                accessibilityLiveRegion="polite"
              >
                <Icon
                  name="alert-circle"
                  size={18}
                  color={theme.colors.danger}
                />
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
                <Pressable
                  onPress={() => setErrorMessage(null)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Tutup pesan error"
                >
                  <Icon
                    name="close"
                    size={18}
                    color={theme.colors.statusInk.cancelled}
                  />
                </Pressable>
              </View>
            ) : null}

            {/* PANEL 1: INFORMASI USAHA */}
            <View style={styles.whiteCard}>
              <View style={styles.identityPreview}>
                <View style={styles.identityIconBubble}>
                  <CategoryIcon
                    category={category}
                    size={24}
                    color={theme.colors.primary}
                  />
                </View>
                <View style={styles.identityTexts}>
                  <Text style={styles.previewStoreName} numberOfLines={1}>
                    {name.trim() || 'Nama Usaha'}
                  </Text>
                  <Text style={styles.previewCategory}>
                    {selectedCategoryLabel}
                  </Text>
                </View>
              </View>

              <CobaltPillInput
                label="Nama Usaha"
                iconLeft="storefront-outline"
                value={name}
                onChangeText={setName}
                placeholder="Contoh: Klinik Pratama Sehat"
                maxLength={80}
                editable={!isSaving}
                accessibilityLabel="Nama Usaha"
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Kategori Usaha</Text>
                <View style={styles.chipsWrap}>
                  {BUSINESS_CATEGORIES.map((item) => (
                    <Chip
                      key={item.value}
                      label={item.label}
                      category={item.value}
                      active={category === item.value}
                      disabled={isSaving}
                      onPress={() => setCategory(item.value)}
                      accessibilityLabel={`Kategori ${item.label}`}
                    />
                  ))}
                </View>
              </View>

              <CobaltPillInput
                label="Alamat"
                iconLeft="location-outline"
                value={address}
                onChangeText={setAddress}
                placeholder="Alamat lengkap lokasi usaha"
                maxLength={200}
                editable={!isSaving}
                accessibilityLabel="Alamat usaha"
              />
            </View>

            {/* PANEL 2: PENGATURAN ANTREAN */}
            <View style={styles.whiteCard}>
              <View style={styles.sectionHeaderBlock}>
                <Text style={styles.sectionHeading} accessibilityRole="header">
                  Pengaturan Antrean
                </Text>
                <Text style={styles.sectionCaption}>
                  Digunakan untuk estimasi waktu tunggu dan batas kedatangan
                  pelanggan.
                </Text>
              </View>

              <Stepper
                label="Rata-rata layanan"
                valueText={avgServiceMinutesText}
                onChangeText={setAvgServiceMinutesText}
                min={1}
                max={240}
                unit="menit"
                helper="Rentang 1–240 menit"
                disabled={isSaving}
              />

              <Stepper
                label="Masa tunggu panggilan"
                valueText={graceMinutesText}
                onChangeText={setGraceMinutesText}
                min={1}
                max={30}
                unit="menit"
                helper="Rentang 1–30 menit"
                disabled={isSaving}
              />
            </View>

            {/* PANEL 3: AKSES QR CODE LOKET */}
            <PressableScale
              onPress={() => setShowQrModal(true)}
              disabled={isSaving}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel="Tampilkan QR Code loket antrean usaha"
              style={styles.qrCard}
            >
              <View style={styles.qrIconBubble}>
                <Icon
                  name="qr-code-outline"
                  size={21}
                  color={theme.colors.primary}
                />
              </View>
              <View style={styles.qrTexts}>
                <Text style={styles.qrTitle}>Tampilkan QR Code Loket</Text>
                <Text style={styles.qrSubtitle}>
                  Bagikan tautan atau cetak QR agar pelanggan langsung masuk
                </Text>
              </View>
              <Icon
                name="chevron-forward"
                size={18}
                color={theme.colors.primary}
              />
            </PressableScale>

            {/* CTA SIMPAN GRADASI COBALT */}
            <CobaltGradientButton
              label="Simpan Perubahan"
              iconLeft="checkmark-circle-outline"
              onPress={() => {
                void handleSave();
              }}
              loading={isSaving}
              disabled={isActionDisabled}
              accessibilityLabel="Simpan perubahan pengaturan usaha"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* SNACKBAR SUKSES */}
      {successMessage ? (
        <View
          pointerEvents="box-none"
          style={styles.snackbarFloating}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <AnimatedSnackbar style={styles.snackbarPill}>
            <Icon
              name="checkmark-circle"
              size={18}
              color={theme.colors.glass.statusOpenDot}
            />
            <Text style={styles.snackbarText}>{successMessage}</Text>
            <PressableScale
              onPress={() => setSuccessMessage(null)}
              hitSlop={10}
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel="Tutup notifikasi"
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
  scrollContent: {
    paddingBottom: theme.spacing.xxl,
  },
  bodyContent: {
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.lg,
    gap: theme.spacing.lg,
  },

  /* ---- ERROR ---- */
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
  errorBannerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.status.cancelled.background,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorderSoft,
    borderRadius: 16,
    paddingHorizontal: theme.spacing.md + 2,
    paddingVertical: theme.spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.statusInk.cancelled,
  },

  /* ---- WHITE CARDS ---- */
  whiteCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: 18,
    gap: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  identityPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSoft,
  },
  identityIconBubble: {
    width: 50,
    height: 50,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityTexts: {
    flex: 1,
    gap: 1,
  },
  previewStoreName: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  previewCategory: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.accent,
  },
  sectionHeaderBlock: {
    gap: 3,
  },
  sectionHeading: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  sectionCaption: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.slateText,
  },
  fieldGroup: {
    gap: theme.spacing.sm,
  },
  fieldLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.slateText,
    marginLeft: 6,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },

  /* ---- QR CARD ---- */
  qrCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.statusBorder.info,
  },
  qrIconBubble: {
    width: 46,
    height: 46,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.soft,
  },
  qrTexts: {
    flex: 1,
    gap: 2,
  },
  qrTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.primary,
  },
  qrSubtitle: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.slateText,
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
});
