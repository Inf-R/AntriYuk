import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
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
  Chip,
  CobaltGradientButton,
  CobaltPillInput,
  CurvedCobaltHeader,
  Icon,
  PressableScale,
  Stepper,
} from '@/components/ui';

export default function OnboardingPemilikScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isOnline } = useOnline();
  const createBusinessMutation = useCreateBusiness();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('klinik');
  const [address, setAddress] = useState('');
  const [avgServiceMinutesText, setAvgServiceMinutesText] = useState('10');
  const [graceMinutesText, setGraceMinutesText] = useState('5');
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

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom:
                Math.max(insets.bottom, theme.spacing.lg) + theme.spacing.xl,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {/* CURVED COBALT HEADER */}
          <CurvedCobaltHeader
            eyebrow="Langkah Awal Pemilik"
            title="Daftarkan"
            titleAccent="usaha Anda"
            subtitle="Lengkapi informasi usaha agar pelanggan dapat mengambil nomor antrean dari rumah."
            rightSlot={
              <PressableScale
                onPress={() => router.push('/(pemilik)/profil')}
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="Buka profil pemilik"
                style={styles.profileHeaderBtn}
              >
                <Icon
                  name="person-circle-outline"
                  size={22}
                  color={theme.colors.white}
                />
              </PressableScale>
            }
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
                    {name.trim() || 'Nama Usaha Anda'}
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
                editable={!isSubmitting}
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
                      disabled={isSubmitting}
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
                placeholder="Contoh: Jl. Melati No. 10, Bandung"
                maxLength={200}
                editable={!isSubmitting}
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
                  Anda dapat mengubah pengaturan ini kapan saja di menu
                  Pengaturan.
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
                disabled={isSubmitting}
              />

              <Stepper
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

            {/* CTA SIMPAN & BUKA DASBOR */}
            <CobaltGradientButton
              label="Simpan & Buka Dasbor"
              iconRight="arrow-forward"
              onPress={() => {
                void handleSubmit();
              }}
              loading={isSubmitting}
              disabled={isActionDisabled}
              accessibilityLabel="Simpan data usaha dan buka dasbor"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    flexGrow: 1,
  },
  profileHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyContent: {
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.lg,
    gap: theme.spacing.lg,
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
});
