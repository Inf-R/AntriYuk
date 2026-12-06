/**
 * AuthChrome — sistem tata letak autentikasi terpadu AntriYuk bergaya
 * Curved Cobalt Hero Banner + Kanvas Form Putih Bersih + Input Pil & CTA Gradasi.
 *
 * Mendukung mode `stagedEntrance` untuk Fase 2 halaman Login (total ±0,95 detik,
 * kurva cubic-bezier(0.22, 1, 0.36, 1), 100% GPU transform & opacity,
 * serta layer kartu #05 terpisah dengan idle floating halus ±4px).
 */
import React, { ReactNode, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@/lib/theme';
import {
  AUTH_LAYER_CHARACTER_IMAGE,
  AUTH_LAYER_TICKET_IMAGE,
  AUTH_QUEUE_3D_IMAGE,
} from '@/lib/splashSession';
import {
  CobaltGradientButton,
  type CobaltGradientButtonProps,
  CobaltGradientFill,
  CobaltPillInput,
  type CobaltPillInputProps,
  Icon,
  PressableScale,
  useReducedMotion,
} from '@/components/ui';

export { CobaltGradientFill };
export type AuthPillInputProps = CobaltPillInputProps;
export type AuthGradientButtonProps = CobaltGradientButtonProps;
export const AuthPillInput = CobaltPillInput;
export const AuthGradientButton = CobaltGradientButton;

const DECEL_EASE = Easing.bezier(0.22, 1, 0.36, 1);
const FLOAT_EASE = Easing.inOut(Easing.sin);

export interface AuthHeroLayoutProps {
  children: ReactNode;
  /** 'full' untuk layar Login; 'compact' untuk Daftar, Lupa Password, & Verifikasi. */
  variant?: 'full' | 'compact';
  /** Tagline 2 baris di sisi kiri hero (khusus variant='full'). */
  tagline?: string;
  /** Judul ringkas di dalam banner (khusus variant='compact'). */
  heroTitle?: string;
  /** Subjudul ringkas di dalam banner (khusus variant='compact'). */
  heroSubtitle?: string;
  /** Tombol kembali di pojok kiri atas banner. */
  onBack?: () => void;
  backAccessibilityLabel?: string;
  /** Aktifkan koreografi Fase 2 Staggered Entrance (khusus halaman Login). */
  stagedEntrance?: boolean;
  /** Penanda kapan Fase 2 mulai berjalan (mis. 100ms sebelum Splash Fase 1 selesai). */
  entranceActive?: boolean;
  /** Ubah kunci ini untuk memutar ulang Fase 2 saat kembali ke Login dari layar Auth lain. */
  entranceCycle?: number;
}

export function AuthHeroLayout({
  children,
  variant = 'full',
  tagline = 'Antrean rapi,\ntanpa perlu tunggu lama.',
  heroTitle,
  heroSubtitle,
  onBack,
  backAccessibilityLabel = 'Kembali',
  stagedEntrance = false,
  entranceActive = true,
  entranceCycle = 0,
}: AuthHeroLayoutProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const isFull = variant === 'full';

  const measuredHeaderHRef = useRef<number>(260);

  // Nilai animasi Fase 2 (atau compact default) — 100% GPU (transform & opacity)
  const headerY = useRef(
    new Animated.Value(stagedEntrance && !reduceMotion ? -280 : 0)
  ).current;
  const headerOpacity = useRef(
    new Animated.Value(stagedEntrance && reduceMotion && !entranceActive ? 0 : 1)
  ).current;

  const brandX = useRef(
    new Animated.Value(stagedEntrance && !reduceMotion ? -16 : 0)
  ).current;
  const brandOpacity = useRef(
    new Animated.Value(stagedEntrance ? 0 : 1)
  ).current;

  const taglineX = useRef(
    new Animated.Value(stagedEntrance && !reduceMotion ? -16 : 0)
  ).current;
  const taglineOpacity = useRef(
    new Animated.Value(stagedEntrance ? 0 : 1)
  ).current;

  const heroArtX = useRef(
    new Animated.Value(stagedEntrance && !reduceMotion ? 84 : 0)
  ).current;
  const heroArtY = useRef(
    new Animated.Value(!stagedEntrance && !reduceMotion ? 14 : 0)
  ).current;
  const heroArtOpacity = useRef(
    new Animated.Value(stagedEntrance ? 0 : reduceMotion ? 1 : 0.2)
  ).current;

  // Idle floating halus ±4px khusus layer kartu #05 di header Login setelah masuk
  const ticketIdleFloatY = useRef(new Animated.Value(0)).current;

  const handleHeaderLayout = (e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (h > 100 && Math.abs(h - measuredHeaderHRef.current) > 2) {
      measuredHeaderHRef.current = h;
      if (stagedEntrance && !entranceActive && !reduceMotion) {
        headerY.setValue(-h - 12);
      }
    }
  };

  // Mode standar untuk halaman compact (Daftar, Lupa Password, Verifikasi)
  useEffect(() => {
    if (stagedEntrance) {
      return;
    }
    if (reduceMotion) {
      heroArtY.setValue(0);
      heroArtOpacity.setValue(1);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(heroArtY, {
        toValue: 0,
        duration: 340,
        easing: DECEL_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(heroArtOpacity, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [heroArtOpacity, heroArtY, reduceMotion, stagedEntrance]);

  // Mode Fase 2 Staggered Entrance (Login)
  useEffect(() => {
    if (!stagedEntrance) {
      return;
    }

    let idleLoop: Animated.CompositeAnimation | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    if (reduceMotion) {
      headerY.setValue(0);
      brandX.setValue(0);
      taglineX.setValue(0);
      heroArtX.setValue(0);
      heroArtY.setValue(0);
      ticketIdleFloatY.setValue(0);

      if (!entranceActive) {
        headerOpacity.setValue(0);
        brandOpacity.setValue(0);
        taglineOpacity.setValue(0);
        heroArtOpacity.setValue(0);
        return;
      }

      headerOpacity.setValue(0);
      brandOpacity.setValue(1);
      taglineOpacity.setValue(1);
      heroArtOpacity.setValue(1);

      const quickFade = Animated.timing(headerOpacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      });
      quickFade.start();
      return () => quickFade.stop();
    }

    const startOffsetY = -(Math.max(measuredHeaderHRef.current, 240) + 12);

    if (!entranceActive) {
      headerY.setValue(startOffsetY);
      headerOpacity.setValue(1);
      brandX.setValue(-16);
      brandOpacity.setValue(0);
      taglineX.setValue(-16);
      taglineOpacity.setValue(0);
      heroArtX.setValue(84);
      heroArtY.setValue(0);
      heroArtOpacity.setValue(0);
      ticketIdleFloatY.setValue(0);
      return;
    }

    // Reset titik awal agar replay saat kembali dari Daftar/Lupa Sandi bersih
    headerY.setValue(startOffsetY);
    headerOpacity.setValue(1);
    brandX.setValue(-16);
    brandOpacity.setValue(0);
    taglineX.setValue(-16);
    taglineOpacity.setValue(0);
    heroArtX.setValue(84);
    heroArtY.setValue(0);
    heroArtOpacity.setValue(0);
    ticketIdleFloatY.setValue(0);

    const entranceAnim = Animated.parallel([
      // 0.00s – 0.40s: Header biru melengkung turun dari atas
      Animated.timing(headerY, {
        toValue: 0,
        duration: 400,
        easing: DECEL_EASE,
        useNativeDriver: true,
      }),

      // 0.18s – 0.43s: Logo AntriYuk. masuk dari kiri (-16px -> 0) + fade in
      Animated.sequence([
        Animated.delay(180),
        Animated.parallel([
          Animated.timing(brandX, {
            toValue: 0,
            duration: 250,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(brandOpacity, {
            toValue: 1,
            duration: 230,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 0.25s – 0.50s (+70ms): Tagline masuk dari kiri (-16px -> 0) + fade in
      Animated.sequence([
        Animated.delay(250),
        Animated.parallel([
          Animated.timing(taglineX, {
            toValue: 0,
            duration: 250,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(taglineOpacity, {
            toValue: 1,
            duration: 230,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 0.22s – 0.62s: Ilustrasi 3D + kartu #05 meluncur dari kanan (+45% -> 0) + fade in
      Animated.sequence([
        Animated.delay(220),
        Animated.parallel([
          Animated.timing(heroArtX, {
            toValue: 0,
            duration: 400,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(heroArtOpacity, {
            toValue: 1,
            duration: 320,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]);

    entranceAnim.start();

    // Mulai idle floating halus ±4px pada layer kartu #05 setelah selesai masuk (640ms)
    if (isFull) {
      idleTimer = setTimeout(() => {
        idleLoop = Animated.loop(
          Animated.sequence([
            Animated.timing(ticketIdleFloatY, {
              toValue: -4,
              duration: 1600,
              easing: FLOAT_EASE,
              useNativeDriver: true,
            }),
            Animated.timing(ticketIdleFloatY, {
              toValue: 4,
              duration: 1600,
              easing: FLOAT_EASE,
              useNativeDriver: true,
            }),
          ])
        );
        idleLoop.start();
      }, 640);
    }

    return () => {
      entranceAnim.stop();
      if (idleTimer) {
        clearTimeout(idleTimer);
      }
      idleLoop?.stop();
    };
  }, [
    brandOpacity,
    brandX,
    entranceActive,
    entranceCycle,
    headerOpacity,
    headerY,
    heroArtOpacity,
    heroArtX,
    heroArtY,
    isFull,
    reduceMotion,
    stagedEntrance,
    taglineOpacity,
    taglineX,
    ticketIdleFloatY,
  ]);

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
          bounces={false}
        >
          {/* HERO BANNER MELENGKUNG GRADASI COBALT */}
          <Animated.View
            onLayout={handleHeaderLayout}
            style={[
              styles.heroBanner,
              isFull ? styles.heroBannerFull : styles.heroBannerCompact,
              {
                paddingTop: insets.top + (isFull ? 20 : 12),
                opacity: headerOpacity,
                transform: [{ translateY: headerY }],
              },
            ]}
          >
            <CobaltGradientFill />

            {/* Pendar cahaya lembut di sudut kanan atas di balik ilustrasi 3D */}
            <View pointerEvents="none" style={styles.heroGlowOrb} />

            {onBack ? (
              <View style={styles.topNavRow}>
                <PressableScale
                  onPress={onBack}
                  scaleTo={0.9}
                  accessibilityRole="button"
                  accessibilityLabel={backAccessibilityLabel}
                  style={styles.backHitbox}
                >
                  <View style={styles.backCircle}>
                    <Icon
                      name="chevron-back"
                      size={20}
                      color={theme.colors.white}
                    />
                  </View>
                </PressableScale>

                <View style={styles.compactBrandRow}>
                  <Text style={styles.compactBrandSans}>Antri</Text>
                  <Text style={styles.compactBrandSerif}>Yuk.</Text>
                </View>
              </View>
            ) : null}

            <View
              style={[
                styles.heroContentRow,
                isFull ? styles.heroContentRowFull : styles.heroContentRowCompact,
              ]}
            >
              {/* Kolom Kiri: Wordmark / Judul + Tagline */}
              <View
                style={[
                  styles.heroTextCol,
                  isFull ? styles.heroTextColFull : styles.heroTextColCompact,
                ]}
              >
                {isFull ? (
                  <>
                    <Animated.View
                      style={[
                        styles.wordmarkRow,
                        {
                          opacity: brandOpacity,
                          transform: [{ translateX: brandX }],
                        },
                      ]}
                    >
                      <Text
                        style={styles.wordmarkSans}
                        accessibilityRole="header"
                      >
                        Antri
                      </Text>
                      <Text style={styles.wordmarkSerif}>Yuk.</Text>
                    </Animated.View>
                    <Animated.Text
                      style={[
                        styles.taglineText,
                        {
                          opacity: taglineOpacity,
                          transform: [{ translateX: taglineX }],
                        },
                      ]}
                    >
                      {tagline}
                    </Animated.Text>
                  </>
                ) : (
                  <>
                    {!onBack ? (
                      <View style={styles.compactBrandRowInline}>
                        <Text style={styles.compactBrandSans}>Antri</Text>
                        <Text style={styles.compactBrandSerif}>Yuk.</Text>
                      </View>
                    ) : null}
                    {heroTitle ? (
                      <Text
                        style={styles.compactHeroTitle}
                        accessibilityRole="header"
                      >
                        {heroTitle}
                      </Text>
                    ) : null}
                    {heroSubtitle ? (
                      <Text style={styles.compactHeroSub}>{heroSubtitle}</Text>
                    ) : null}
                  </>
                )}
              </View>

              {/* Kolom Kanan: Ilustrasi 3D Antrean Digital menempel rapi di tepi bawah */}
              <Animated.View
                pointerEvents="none"
                style={[
                  isFull ? styles.heroArtWrapFull : styles.heroArtWrapCompact,
                  {
                    opacity: heroArtOpacity,
                    transform: [
                      { translateX: heroArtX },
                      { translateY: heroArtY },
                    ],
                  },
                ]}
              >
                {isFull && stagedEntrance ? (
                  <View style={styles.heroArtFull}>
                    <Image
                      source={AUTH_LAYER_CHARACTER_IMAGE}
                      resizeMode="contain"
                      accessibilityIgnoresInvertColors
                      style={styles.heroArtLayer}
                    />
                    <Animated.View
                      style={[
                        styles.heroArtLayer,
                        { transform: [{ translateY: ticketIdleFloatY }] },
                      ]}
                    >
                      <Image
                        source={AUTH_LAYER_TICKET_IMAGE}
                        resizeMode="contain"
                        accessibilityIgnoresInvertColors
                        style={styles.heroArtFull}
                      />
                    </Animated.View>
                  </View>
                ) : (
                  <Image
                    source={AUTH_QUEUE_3D_IMAGE}
                    resizeMode="contain"
                    accessibilityIgnoresInvertColors
                    style={isFull ? styles.heroArtFull : styles.heroArtCompact}
                  />
                )}
              </Animated.View>
            </View>
          </Animated.View>

          {/* AREA FORM PUTIH BERSIH */}
          <View
            style={[
              styles.formSurface,
              {
                paddingBottom: Math.max(insets.bottom, theme.spacing.lg) + 16,
              },
            ]}
          >
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.white,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: theme.colors.white,
  },

  /* ---- HERO BANNER MELENGKUNG ---- */
  heroBanner: {
    position: 'relative',
    overflow: 'hidden',
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    paddingHorizontal: 24,
  },
  heroBannerFull: {
    minHeight: 236,
    justifyContent: 'flex-end',
  },
  heroBannerCompact: {
    minHeight: 168,
    justifyContent: 'space-between',
  },
  heroGlowOrb: {
    position: 'absolute',
    top: -46,
    right: -28,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: theme.colors.onPrimaryTranslucent,
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: 4,
    marginLeft: -6,
  },
  backHitbox: {
    width: theme.sizes.touchMin,
    height: theme.sizes.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backCircle: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBrandRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  compactBrandRowInline: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  compactBrandSans: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 16,
    color: theme.colors.white,
    letterSpacing: -0.2,
  },
  compactBrandSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 20,
    color: theme.colors.primarySoft,
    paddingRight: 2,
  },
  heroContentRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  heroContentRowFull: {
    paddingTop: 12,
  },
  heroContentRowCompact: {
    paddingTop: 4,
  },
  heroTextCol: {
    flex: 1,
    minWidth: 0,
  },
  heroTextColFull: {
    paddingBottom: 30,
    gap: 8,
  },
  heroTextColCompact: {
    paddingBottom: 22,
    gap: 4,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  wordmarkSans: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 30,
    lineHeight: 36,
    color: theme.colors.white,
    letterSpacing: -0.5,
  },
  wordmarkSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 36,
    lineHeight: 38,
    color: theme.colors.primarySoft,
    paddingRight: 3,
  },
  taglineText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13.5,
    lineHeight: 19,
    color: theme.colors.onInkSecondary,
  },
  compactHeroTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 22,
    lineHeight: 28,
    color: theme.colors.white,
    letterSpacing: -0.44,
  },
  compactHeroSub: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19.5,
    color: theme.colors.onInkSecondary,
  },
  heroArtWrapFull: {
    width: 170,
    height: 146,
    marginRight: -10,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
  },
  heroArtFull: {
    width: 170,
    height: 146,
    position: 'relative',
  },
  heroArtLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: 170,
    height: 146,
  },
  heroArtWrapCompact: {
    width: 118,
    height: 102,
    marginRight: -8,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
  },
  heroArtCompact: {
    width: 118,
    height: 102,
  },

  /* ---- KANVAS FORM PUTIH BERSIH ---- */
  formSurface: {
    flex: 1,
    backgroundColor: theme.colors.white,
    paddingHorizontal: 24,
    paddingTop: 26,
  },
});
