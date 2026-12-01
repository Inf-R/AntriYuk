import React, { ComponentRef, useRef, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useCreateBusiness } from '@/hooks/useMyBusiness';
import { useOnline } from '@/hooks/useOnline';
import { OfflineBanner } from '@/components/OfflineBanner';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { BUSINESS_CATEGORIES, businessFormSchema } from '@/lib/validation';
import { theme } from '@/lib/theme';
import type { BusinessCategory } from '@/types/database';
import {
  CategoryIcon,
  GlassAmbientBackdrop,
  GlassPanel,
  Icon,
  Stepper,
} from '@/components/ui';

export default function OnboardingPemilikScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const backdropRef = useRef<ComponentRef<typeof View> | null>(null);
  const { isOnline } = useOnline();
  const createBusinessMutation = useCreateBusiness();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('klinik');
  const [address, setAddress] = useState('');
  const [avgServiceMinutesText, setAvgServiceMinutesText] = useState('10');
  const [graceMinutesText, setGraceMinutesText] = useState('5');
  const [nameFocused, setNameFocused] = useState(false);
  const [addressFocused, setAddressFocused] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(): Promise<void> {
    setErrorMessage(null);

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
        firstIssue?.message ?? 'Periksa kembali data usaha yang Anda masukkan.'
      );
      return;
    }

    try {
      await createBusinessMutation.mutateAsync(parsed.data);
      router.replace('/(pemilik)');
    } catch (err: unknown) {
      setErrorMessage(getFriendlyErrorMessage(err));
    }
  }

  const isSubmitting = createBusinessMutation.isPending;
  const isActionDisabled = isSubmitting || !isOnline;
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
              paddingBottom:
                Math.max(insets.bottom, theme.spacing.lg) + theme.spacing.xl,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {/* HEADER EDITORIAL */}
          <View style={styles.headerRow}>
            <View style={styles.flex}>
              <Text style={styles.pageTitleMix} accessibilityRole="header">
                Daftarkan{' '}
                <Text style={styles.pageTitleSerif}>usaha Anda</Text>
              </Text>
              <Text style={styles.pageSubtitle}>
                Lengkapi informasi usaha agar pelanggan dapat mengambil nomor
                antrean dari rumah.
              </Text>
            </View>

            <GlassPanel
              blurTarget={backdropRef}
              variant="elevated"
              radius={theme.radii.pill}
              onPress={() => router.push('/(pemilik)/profil')}
              accessibilityLabel="Buka profil pemilik"
              style={styles.profileGlassBtn}
              contentStyle={styles.profileGlassBtnContent}
            >
              <Icon
                name="person-circle-outline"
                size={22}
                color={theme.colors.glass.textPrimary}
              />
            </GlassPanel>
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
                  <Text style={styles.previewStoreSerif} numberOfLines={1}>
                    {name.trim() || 'Nama Usaha Anda'}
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
                    editable={!isSubmitting}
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
                        disabled={isSubmitting}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel={`Kategori ${item.label}`}
                        accessibilityState={{
                          selected,
                          disabled: isSubmitting,
                        }}
                        style={({ pressed }) => [
                          styles.categoryGlassChip,
                          selected
                            ? styles.categoryGlassChipActive
                            : styles.categoryGlassChipInactive,
                          pressed ? styles.pressedOpacity : null,
                          isSubmitting ? styles.disabledOpacity : null,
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
                    placeholder="Contoh: Jl. Melati No. 10, Bandung"
                    placeholderTextColor={theme.colors.glass.textMuted}
                    selectionColor={theme.colors.accent}
                    cursorColor={theme.colors.glass.textPrimary}
                    maxLength={200}
                    editable={!isSubmitting}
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
                  Anda dapat mengubah pengaturan ini kapan saja di menu
                  Pengaturan.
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
                disabled={isSubmitting}
              />

              <Stepper
                variant="glass"
                label="Masa tunggu panggilan"
                valueText={graceMinutesText}
                onChangeText={setGraceMinutesText}
                min={1}
                max={30}
                unit="menit"
                helper="Bawaan 5 (1–30 menit)"
                disabled={isSubmitting}
              />
            </View>
          </GlassPanel>

          {/* CTA SIMPAN & BUKA DASBOR */}
          <Pressable
            onPress={() => {
              void handleSubmit();
            }}
            disabled={isActionDisabled}
            accessibilityRole="button"
            accessibilityLabel="Simpan data usaha dan buka dasbor"
            accessibilityState={{
              disabled: isActionDisabled,
              busy: isSubmitting,
            }}
            style={({ pressed }) => [
              styles.submitCtaPill,
              pressed ? styles.pressedOpacity : null,
              isActionDisabled && !isSubmitting
                ? styles.disabledOpacity
                : null,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={theme.colors.glass.ctaText} />
            ) : (
              <>
                <Text style={styles.submitCtaText}>Simpan & Buka Dasbor</Text>
                <Icon
                  name="arrow-forward"
                  size={18}
                  color={theme.colors.glass.ctaText}
                />
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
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
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.glass.textSecondary,
    marginTop: 4,
  },
  profileGlassBtn: {
    width: 48,
    height: 48,
  },
  profileGlassBtnContent: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  submitCtaPill: {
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
  submitCtaText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.glass.ctaText,
  },
});
