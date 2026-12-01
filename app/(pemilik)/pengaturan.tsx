import React, { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  CategoryIcon,
  GLASS_TAB_BAR_HEIGHT,
  GlassAmbientBackdrop,
  GlassPanel,
  Icon,
  Stepper,
  useReduceTransparency,
} from '@/components/ui';

const SNACKBAR_AUTO_HIDE_MS = 4000;

export default function PengaturanUsahaScreen() {
  const insets = useSafeAreaInsets();
  const backdropRef = useRef<ComponentRef<typeof View> | null>(null);
  const { isOnline } = useOnline();
  const reduceTransparency = useReduceTransparency();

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

  const [nameFocused, setNameFocused] = useState(false);
  const [addressFocused, setAddressFocused] = useState(false);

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

  const floatingBottomClearance =
    Math.max(insets.bottom, theme.spacing.md) +
    GLASS_TAB_BAR_HEIGHT +
    theme.spacing.xl;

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
      <View
        style={styles.root}
        accessibilityLabel="Memuat pengaturan usaha"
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
          <View style={styles.skeletonTitleBar} />
          <View style={styles.skeletonCardLg} />
          <View style={styles.skeletonCardMd} />
        </View>
      </View>
    );
  }

  if (loadError || !business) {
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
                Gagal Memuat Pengaturan
              </Text>
              <Text style={styles.errorDesc}>
                {loadError
                  ? getFriendlyErrorMessage(loadError)
                  : 'Data usaha tidak ditemukan.'}
              </Text>
              <Pressable
                onPress={() => {
                  void refetch();
                }}
                accessibilityRole="button"
                accessibilityLabel="Muat ulang pengaturan usaha"
                style={({ pressed }) => [
                  styles.saveCtaPill,
                  pressed ? styles.pressedOpacity : null,
                ]}
              >
                <Icon
                  name="refresh-outline"
                  size={18}
                  color={theme.colors.glass.ctaText}
                />
                <Text style={styles.saveCtaText}>Coba Lagi</Text>
              </Pressable>
            </View>
          </GlassPanel>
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
      <GlassAmbientBackdrop backdropRef={backdropRef} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: insets.top + theme.spacing.md,
              paddingBottom: floatingBottomClearance,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {/* HEADER EDITORIAL */}
          <View style={styles.headerBlock}>
            <Text style={styles.pageTitleMix} accessibilityRole="header">
              Pengaturan{' '}
              <Text style={styles.pageTitleSerif}>Usaha</Text>
            </Text>
            <Text style={styles.pageSubtitle} numberOfLines={1}>
              Kelola profil loket, estimasi waktu, dan QR antrean
            </Text>
          </View>

          <OfflineBanner />

          {errorMessage ? (
            <View style={styles.errorBannerBox} accessibilityLiveRegion="polite">
              <Icon
                name="alert-circle"
                size={18}
                color={theme.colors.glass.statusDangerAccent}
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
                  color={theme.colors.glass.statusDangerText}
                />
              </Pressable>
            </View>
          ) : null}

          {/* PANEL 1: INFORMASI USAHA */}
          <GlassPanel
            blurTarget={backdropRef}
            variant="elevated"
            intensity={40}
            radius={24}
            padding={18}
          >
            <View style={styles.sectionBody}>
              <View style={styles.identityPreview}>
                <View style={styles.identityIconGlass}>
                  <CategoryIcon
                    category={category}
                    size={24}
                    color={theme.colors.glass.textPrimary}
                  />
                </View>
                <View style={styles.identityTexts}>
                  <Text
                    style={styles.previewStoreSerif}
                    numberOfLines={1}
                  >
                    {name.trim() || 'Nama Usaha'}
                  </Text>
                  <Text style={styles.previewCategory}>
                    {selectedCategoryLabel}
                  </Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Nama Usaha</Text>
                <View
                  style={[
                    styles.darkFieldShell,
                    nameFocused ? styles.darkFieldShellFocused : null,
                  ]}
                >
                  <Icon
                    name="storefront-outline"
                    size={18}
                    color={
                      nameFocused
                        ? theme.colors.glass.textPrimary
                        : theme.colors.glass.textMuted
                    }
                  />
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    onFocus={() => setNameFocused(true)}
                    onBlur={() => setNameFocused(false)}
                    placeholder="Contoh: Klinik Pratama Sehat"
                    placeholderTextColor={theme.colors.glass.textMuted}
                    selectionColor={theme.colors.accent}
                    cursorColor={theme.colors.glass.textPrimary}
                    maxLength={80}
                    editable={!isSaving}
                    accessibilityLabel="Nama Usaha"
                    style={styles.darkTextInput}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Kategori Usaha</Text>
                <View style={styles.chipsWrap}>
                  {BUSINESS_CATEGORIES.map((item) => {
                    const selected = category === item.value;
                    return (
                      <Pressable
                        key={item.value}
                        onPress={() => setCategory(item.value)}
                        disabled={isSaving}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel={`Kategori ${item.label}`}
                        accessibilityState={{ selected, disabled: isSaving }}
                        style={({ pressed }) => [
                          styles.categoryGlassChip,
                          selected
                            ? styles.categoryGlassChipActive
                            : styles.categoryGlassChipInactive,
                          pressed ? styles.pressedOpacity : null,
                          isSaving ? styles.disabledOpacity : null,
                        ]}
                      >
                        <CategoryIcon
                          category={item.value}
                          size={16}
                          color={
                            selected
                              ? theme.colors.glass.ctaText
                              : theme.colors.glass.textSecondary
                          }
                        />
                        <Text
                          style={[
                            styles.categoryChipText,
                            selected ? styles.categoryChipTextActive : null,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Alamat</Text>
                <View
                  style={[
                    styles.darkFieldShell,
                    addressFocused ? styles.darkFieldShellFocused : null,
                  ]}
                >
                  <Icon
                    name="location-outline"
                    size={18}
                    color={
                      addressFocused
                        ? theme.colors.glass.textPrimary
                        : theme.colors.glass.textMuted
                    }
                  />
                  <TextInput
                    value={address}
                    onChangeText={setAddress}
                    onFocus={() => setAddressFocused(true)}
                    onBlur={() => setAddressFocused(false)}
                    placeholder="Alamat lengkap lokasi usaha"
                    placeholderTextColor={theme.colors.glass.textMuted}
                    selectionColor={theme.colors.accent}
                    cursorColor={theme.colors.glass.textPrimary}
                    maxLength={200}
                    editable={!isSaving}
                    accessibilityLabel="Alamat usaha"
                    style={styles.darkTextInput}
                  />
                </View>
              </View>
            </View>
          </GlassPanel>

          {/* PANEL 2: PENGATURAN ANTREAN */}
          <GlassPanel
            blurTarget={backdropRef}
            variant="default"
            intensity={38}
            radius={24}
            padding={18}
          >
            <View style={styles.sectionBody}>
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
                variant="glass"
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
                variant="glass"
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
          </GlassPanel>

          {/* PANEL 3: AKSES QR CODE LOKET */}
          <GlassPanel
            blurTarget={backdropRef}
            variant="cobalt"
            intensity={36}
            radius={22}
            padding={16}
            onPress={() => setShowQrModal(true)}
            disabled={isSaving}
            accessibilityLabel="Tampilkan QR Code loket antrean usaha"
          >
            <View style={styles.qrRow}>
              <View style={styles.qrIconBubble}>
                <Icon
                  name="qr-code-outline"
                  size={20}
                  color={theme.colors.glass.textPrimary}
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
                color={theme.colors.glass.textSecondary}
              />
            </View>
          </GlassPanel>

          {/* CTA SIMPAN PIL PUTIH */}
          <Pressable
            onPress={() => {
              void handleSave();
            }}
            disabled={isActionDisabled}
            accessibilityRole="button"
            accessibilityLabel="Simpan perubahan pengaturan usaha"
            accessibilityState={{
              disabled: isActionDisabled,
              busy: isSaving,
            }}
            style={({ pressed }) => [
              styles.saveCtaPill,
              pressed ? styles.pressedOpacity : null,
              isActionDisabled && !isSaving ? styles.disabledOpacity : null,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator color={theme.colors.glass.ctaText} />
            ) : (
              <>
                <Icon
                  name="checkmark-circle-outline"
                  size={20}
                  color={theme.colors.glass.ctaText}
                />
                <Text style={styles.saveCtaText}>Simpan Perubahan</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* SNACKBAR SUKSES */}
      {successMessage ? (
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
          <View
            style={[
              styles.snackbarPill,
              reduceTransparency ? styles.snackbarPillSolid : null,
            ]}
          >
            <Icon
              name="checkmark-circle"
              size={18}
              color={theme.colors.glass.statusOpenDot}
            />
            <Text style={styles.snackbarText}>{successMessage}</Text>
            <Pressable
              onPress={() => setSuccessMessage(null)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Tutup notifikasi"
              style={styles.snackbarClose}
            >
              <Icon
                name="close"
                size={18}
                color={theme.colors.glass.textPrimary}
              />
            </Pressable>
          </View>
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
    backgroundColor: theme.colors.glass.backdropDeep,
  },
  flex: {
    flex: 1,
  },
  pressedOpacity: {
    opacity: 0.82,
  },
  disabledOpacity: {
    opacity: 0.45,
  },

  /* ---- SKELETON ---- */
  skeletonWrap: {
    flex: 1,
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },
  skeletonTitleBar: {
    width: '54%',
    height: 30,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.glass.surfaceElevated,
  },
  skeletonCardLg: {
    width: '100%',
    height: 290,
    borderRadius: 24,
    backgroundColor: theme.colors.glass.surface,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },
  skeletonCardMd: {
    width: '100%',
    height: 210,
    borderRadius: 24,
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

  /* ---- SCROLL & HEADER ---- */
  scrollContent: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },
  headerBlock: {
    gap: 2,
  },
  pageTitleMix: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 24,
    lineHeight: 32,
    color: theme.colors.glass.textPrimary,
  },
  pageTitleSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 31,
    color: theme.colors.glass.textPrimary,
  },
  pageSubtitle: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textSecondary,
  },

  /* ---- ERROR INLINE ---- */
  errorBannerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    borderRadius: theme.radii.tile,
    paddingHorizontal: theme.spacing.md + 2,
    paddingVertical: theme.spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.statusDangerText,
  },

  /* ---- FORM SECTIONS ---- */
  sectionBody: {
    gap: theme.spacing.lg,
  },
  identityPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.glass.divider,
  },
  identityIconGlass: {
    width: 50,
    height: 50,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusCobaltBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityTexts: {
    flex: 1,
    gap: 1,
  },
  previewStoreSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 26,
    lineHeight: 31,
    color: theme.colors.glass.textPrimary,
  },
  previewCategory: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    color: theme.colors.glass.textSecondary,
  },
  sectionHeaderBlock: {
    gap: 3,
  },
  sectionHeading: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 17,
    lineHeight: 23,
    color: theme.colors.glass.textPrimary,
  },
  sectionCaption: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textSecondary,
  },
  fieldGroup: {
    gap: theme.spacing.sm,
  },
  fieldLabel: {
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
  darkTextInput: {
    flex: 1,
    minHeight: theme.sizes.inputHeight - 4,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 15,
    lineHeight: 20,
    color: theme.colors.glass.textPrimary,
    paddingVertical: 0,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  categoryGlassChip: {
    minHeight: 40,
    paddingHorizontal: theme.spacing.md + 2,
    paddingVertical: theme.spacing.xs + 2,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryGlassChipActive: {
    backgroundColor: theme.colors.glass.ctaSurface,
    borderColor: theme.colors.glass.ctaSurface,
  },
  categoryGlassChipInactive: {
    backgroundColor: theme.colors.glass.surfaceMuted,
    borderColor: theme.colors.glass.border,
  },
  categoryChipText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    color: theme.colors.glass.textPrimary,
  },
  categoryChipTextActive: {
    color: theme.colors.glass.ctaText,
  },

  /* ---- QR ROW ---- */
  qrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  qrIconBubble: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.borderHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrTexts: {
    flex: 1,
    gap: 2,
  },
  qrTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.glass.textPrimary,
  },
  qrSubtitle: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.glass.textSecondary,
  },

  /* ---- SAVE CTA ---- */
  saveCtaPill: {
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
  saveCtaText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.glass.ctaText,
  },

  /* ---- SNACKBAR ---- */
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
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textPrimary,
  },
  snackbarClose: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
