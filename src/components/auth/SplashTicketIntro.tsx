/**
 * SplashTicketIntro — Fase 1 Animasi Entrance AntriYuk ("Cetak Tiket", ±2,75 detik).
 *
 * Lini masa 60fps berbasis GPU (hanya transform & opacity, useNativeDriver: true):
 * - 0.00s–0.55s: Garis slot printer melebar (scaleX 0->1) + kartu tiket #05 tercetak dari mask
 * - 0.45s–0.85s: Karakter 3D meluncur masuk dari kiri + ikon HP centang pop (0.6->1.08->1) + slot memudar
 * - 0.75s–1.15s: Logo two-tone "Antri" (#2B2D42) disusul "Yuk" (#326DDA) + "." (#2B2D42) jeda 60ms
 * - 0.95s–1.30s: Tagline "Antrean rapi, tanpa perlu tunggu lama." (#8D99AE) memudar masuk
 * - 1.30s–2.20s: Hold 0,9 detik dengan floating vertikal halus (±3px) pada kartu tiket #05
 * - 2.20s–2.75s: Grup ilustrasi keluar cepat ke kanan (ease-in) + logo/tagline memudar,
 *                overlap 100ms (mulai 2.65s) menuju Fase 2 Login tanpa layar kosong/kedipan putih.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { theme } from '@/lib/theme';
import {
  AUTH_CHARACTER_3D_IMAGE,
  areSplashAssetsPreloaded,
  markSplashIntroPlayed,
  preloadSplashAssets,
} from '@/lib/splashSession';
import { CobaltGradientFill, Icon, useReducedMotion } from '@/components/ui';

const DECEL_EASE = Easing.bezier(0.22, 1, 0.36, 1);
const EXIT_EASE_IN = Easing.bezier(0.55, 0.055, 0.675, 0.19);
const FLOAT_EASE = Easing.inOut(Easing.sin);

export interface SplashTicketIntroProps {
  /** Dipanggil 100ms sebelum overlay selesai memudar agar Fase 2 langsung overlap mulus. */
  onStartLoginEntrance: () => void;
  /** Dipanggil saat overlay benar-benar selesai dan siap di-unmount. */
  onFinish: () => void;
}

export function SplashTicketIntro({
  onStartLoginEntrance,
  onFinish,
}: SplashTicketIntroProps) {
  const { width: windowWidth } = useWindowDimensions();
  const windowWidthRef = useRef<number>(windowWidth);
  windowWidthRef.current = windowWidth;
  const reduceMotion = useReducedMotion();

  const [assetsReady, setAssetsReady] = useState<boolean>(() =>
    areSplashAssetsPreloaded()
  );
  const [exitingOverlay, setExitingOverlay] = useState(false);

  const onStartRef = useRef(onStartLoginEntrance);
  const onFinishRef = useRef(onFinish);
  onStartRef.current = onStartLoginEntrance;
  onFinishRef.current = onFinish;

  // Nilai animasi GPU-only (transform & opacity)
  const overlayOpacity = useRef(new Animated.Value(1)).current;

  // 1. Slot printer & kartu tiket #05
  const slotScaleX = useRef(new Animated.Value(0)).current;
  const slotOpacity = useRef(new Animated.Value(1)).current;
  const ticketPrintY = useRef(new Animated.Value(-158)).current;
  const ticketFloatY = useRef(new Animated.Value(0)).current;

  // 2. Karakter 3D & konfirmasi HP bercentang
  const charX = useRef(new Animated.Value(-26)).current;
  const charOpacity = useRef(new Animated.Value(0)).current;
  const phoneScale = useRef(new Animated.Value(0.6)).current;
  const phoneOpacity = useRef(new Animated.Value(0)).current;

  // Grup ilustrasi untuk exit ke kanan
  const stageExitX = useRef(new Animated.Value(0)).current;
  const stageExitOpacity = useRef(new Animated.Value(1)).current;

  // 3. Logo two-tone Antri + Yuk. (jeda 60ms)
  const antriY = useRef(new Animated.Value(14)).current;
  const antriOpacity = useRef(new Animated.Value(0)).current;
  const yukY = useRef(new Animated.Value(14)).current;
  const yukOpacity = useRef(new Animated.Value(0)).current;

  // 4. Tagline
  const taglineY = useRef(new Animated.Value(8)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;

  // Exit fade untuk blok teks (logo + tagline)
  const textExitOpacity = useRef(new Animated.Value(1)).current;

  // Preload aset ilustrasi sebelum memulai timeline untuk mencegah kedipan gambar
  useEffect(() => {
    if (assetsReady) {
      return;
    }
    let mounted = true;
    void preloadSplashAssets().then(() => {
      if (mounted) {
        setAssetsReady(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, [assetsReady]);

  // Hormati prefers-reduced-motion: lewati Fase 1 langsung ke Login
  useEffect(() => {
    if (!reduceMotion) {
      return;
    }
    markSplashIntroPlayed();
    onStartRef.current();
    onFinishRef.current();
  }, [reduceMotion]);

  // Jalankan lini masa presisi Fase 1 (total 2750ms, overlap 100ms di 2650ms)
  useEffect(() => {
    if (reduceMotion || !assetsReady) {
      return;
    }

    const exitDistanceX = Math.max(windowWidthRef.current, 390) * 1.05;
    let phase2Fired = false;

    const triggerPhase2 = () => {
      if (phase2Fired) {
        return;
      }
      phase2Fired = true;
      setExitingOverlay(true);
      markSplashIntroPlayed();
      onStartRef.current();
    };

    const phase2Timer = setTimeout(triggerPhase2, 2650);

    const timeline = Animated.parallel([
      // 0.00s – 0.20s: Slot printer melebar dari tengah
      Animated.timing(slotScaleX, {
        toValue: 1,
        duration: 200,
        easing: DECEL_EASE,
        useNativeDriver: true,
      }),

      // 0.07s – 0.55s: Kartu tiket #05 tercetak turun dari balik mask
      Animated.sequence([
        Animated.delay(70),
        Animated.timing(ticketPrintY, {
          toValue: 0,
          duration: 480,
          easing: DECEL_EASE,
          useNativeDriver: true,
        }),
      ]),

      // 0.45s – 0.85s: Karakter 3D meluncur halus dari kiri tiket
      Animated.sequence([
        Animated.delay(450),
        Animated.parallel([
          Animated.timing(charX, {
            toValue: 0,
            duration: 400,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(charOpacity, {
            toValue: 1,
            duration: 320,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 0.45s – 0.85s: Ikon HP bercentang pop (0.6 -> 1.08 -> 1)
      Animated.sequence([
        Animated.delay(450),
        Animated.parallel([
          Animated.timing(phoneOpacity, {
            toValue: 1,
            duration: 180,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(phoneScale, {
              toValue: 1.08,
              duration: 240,
              easing: DECEL_EASE,
              useNativeDriver: true,
            }),
            Animated.timing(phoneScale, {
              toValue: 1,
              duration: 160,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]),

      // 0.48s – 0.74s: Garis slot printer memudar hilang
      Animated.sequence([
        Animated.delay(480),
        Animated.timing(slotOpacity, {
          toValue: 0,
          duration: 260,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),

      // 0.75s – 1.09s: Logo "Antri" naik tipis + fade in
      Animated.sequence([
        Animated.delay(750),
        Animated.parallel([
          Animated.timing(antriY, {
            toValue: 0,
            duration: 340,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(antriOpacity, {
            toValue: 1,
            duration: 300,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 0.81s – 1.15s (+60ms): Logo "Yuk." naik tipis + fade in
      Animated.sequence([
        Animated.delay(810),
        Animated.parallel([
          Animated.timing(yukY, {
            toValue: 0,
            duration: 340,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(yukOpacity, {
            toValue: 1,
            duration: 300,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 0.95s – 1.30s: Tagline memudar masuk lembut
      Animated.sequence([
        Animated.delay(950),
        Animated.parallel([
          Animated.timing(taglineY, {
            toValue: 0,
            duration: 350,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(taglineOpacity, {
            toValue: 1,
            duration: 350,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 1.30s – 2.20s (Hold 0,9s): Floating vertikal halus ±3px pada kartu #05
      Animated.sequence([
        Animated.delay(1300),
        Animated.timing(ticketFloatY, {
          toValue: -3,
          duration: 240,
          easing: FLOAT_EASE,
          useNativeDriver: true,
        }),
        Animated.timing(ticketFloatY, {
          toValue: 3,
          duration: 420,
          easing: FLOAT_EASE,
          useNativeDriver: true,
        }),
        Animated.timing(ticketFloatY, {
          toValue: 0,
          duration: 240,
          easing: FLOAT_EASE,
          useNativeDriver: true,
        }),
      ]),

      // 2.20s – 2.70s: Grup ilustrasi keluar cepat ke sisi kanan (ease-in)
      Animated.sequence([
        Animated.delay(2200),
        Animated.parallel([
          Animated.timing(stageExitX, {
            toValue: exitDistanceX,
            duration: 500,
            easing: EXIT_EASE_IN,
            useNativeDriver: true,
          }),
          Animated.timing(stageExitOpacity, {
            toValue: 0.15,
            duration: 480,
            easing: EXIT_EASE_IN,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 2.20s – 2.54s: Logo & tagline memudar keluar
      Animated.sequence([
        Animated.delay(2200),
        Animated.timing(textExitOpacity, {
          toValue: 0,
          duration: 340,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),

      // 2.65s – 2.79s (Overlap 100ms): Latar putih memudar saat header Login turun
      Animated.sequence([
        Animated.delay(2650),
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 140,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]);

    timeline.start(({ finished }) => {
      if (finished) {
        triggerPhase2();
        onFinishRef.current();
      }
    });

    return () => {
      clearTimeout(phase2Timer);
      timeline.stop();
    };
  }, [
    antriOpacity,
    antriY,
    assetsReady,
    charOpacity,
    charX,
    overlayOpacity,
    phoneOpacity,
    phoneScale,
    reduceMotion,
    slotOpacity,
    slotScaleX,
    stageExitOpacity,
    stageExitX,
    taglineOpacity,
    taglineY,
    textExitOpacity,
    ticketFloatY,
    ticketPrintY,
    yukOpacity,
    yukY,
  ]);

  if (reduceMotion) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents={exitingOverlay ? 'none' : 'auto'}
      style={[styles.overlay, { opacity: overlayOpacity }]}
      accessibilityLabel="Animasi pembuka AntriYuk"
    >
      <StatusBar style={exitingOverlay ? 'light' : 'dark'} />

      <View style={styles.centerColumn}>
        {/* 1. PANGGUNG ILUSTRASI (ATAS) */}
        <Animated.View
          style={[
            styles.illustrationStage,
            {
              opacity: stageExitOpacity,
              transform: [{ translateX: stageExitX }],
            },
          ]}
        >
          {/* Karakter 3D melambai masuk dari kiri tiket */}
          <Animated.View
            style={[
              styles.characterWrap,
              {
                opacity: charOpacity,
                transform: [{ translateX: charX }],
              },
            ]}
          >
            <Image
              source={AUTH_CHARACTER_3D_IMAGE}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
              style={styles.characterImage}
            />
          </Animated.View>

          {/* Zona Cetak Tiket #05 + Konfirmasi HP di sisi kanan */}
          <View style={styles.ticketZone}>
            {/* Garis tipis horizontal aksen slot mesin printer */}
            <Animated.View
              style={[
                styles.printerSlotTrack,
                {
                  opacity: slotOpacity,
                  transform: [{ scaleX: slotScaleX }],
                },
              ]}
            >
              <View style={styles.printerSlotInner} />
            </Animated.View>

            {/* Kontainer bermask (overflow: hidden) tempat kartu tiket #05 tercetak turun */}
            <View style={styles.ticketMaskBox}>
              <Animated.View
                style={[
                  styles.ticketFloatAnchor,
                  { transform: [{ translateY: ticketPrintY }] },
                ]}
              >
                <Animated.View
                  style={[
                    styles.ticketCard,
                    { transform: [{ translateY: ticketFloatY }] },
                  ]}
                >
                  {/* Pita kepala tiket Cobalt Mist */}
                  <View style={styles.ticketTopBand} />

                  {/* Lencana nomor antrean #05 Deep Cobalt */}
                  <View style={styles.ticketNumberBadge}>
                    <CobaltGradientFill />
                    <Text style={styles.ticketNumberText}>#05</Text>
                  </View>

                  {/* Garis detail tiket ringkas */}
                  <View style={styles.ticketLineLong} />
                  <View style={styles.ticketLineShort} />
                  <View style={styles.ticketFooterPill} />
                </Animated.View>
              </Animated.View>
            </View>

            {/* Ikon HP bercentang Cobalt pop sebagai konfirmasi tiket */}
            <Animated.View
              style={[
                styles.phoneBadgeOuter,
                {
                  opacity: phoneOpacity,
                  transform: [{ scale: phoneScale }, { rotate: '12deg' }],
                },
              ]}
            >
              <View style={styles.phoneBadgeBody}>
                <CobaltGradientFill />
                <View style={styles.phoneNotch} />
                <View style={styles.phoneCheckWrap}>
                  <Icon name="checkmark" size={20} color={theme.colors.white} />
                </View>
                <View style={styles.phoneMiniLineA} />
                <View style={styles.phoneMiniLineB} />
              </View>
            </Animated.View>
          </View>
        </Animated.View>

        {/* 2. LOGO TWO-TONE ANTRIYUK. (TENGAH) + 3. TAGLINE (BAWAH) */}
        <Animated.View
          style={[styles.brandBlock, { opacity: textExitOpacity }]}
        >
          <View style={styles.logoRow}>
            <Animated.Text
              style={[
                styles.logoAntri,
                {
                  opacity: antriOpacity,
                  transform: [{ translateY: antriY }],
                },
              ]}
            >
              Antri
            </Animated.Text>
            <Animated.View
              style={[
                styles.logoYukGroup,
                {
                  opacity: yukOpacity,
                  transform: [{ translateY: yukY }],
                },
              ]}
            >
              <Text style={styles.logoYuk}>Yuk</Text>
              <Text style={styles.logoDot}>.</Text>
            </Animated.View>
          </View>

          <Animated.Text
            style={[
              styles.tagline,
              {
                opacity: taglineOpacity,
                transform: [{ translateY: taglineY }],
              },
            ]}
          >
            Antrean rapi, tanpa perlu tunggu lama.
          </Animated.Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xxl,
  },
  centerColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 340,
    gap: 22,
  },

  /* ---- PANGGUNG ILUSTRASI ---- */
  illustrationStage: {
    width: 268,
    height: 196,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  characterWrap: {
    position: 'absolute',
    left: 2,
    bottom: 0,
    width: 146,
    height: 194,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  characterImage: {
    width: 146,
    height: 194,
  },
  ticketZone: {
    position: 'absolute',
    right: 6,
    top: 10,
    width: 132,
    height: 170,
    alignItems: 'center',
  },
  printerSlotTrack: {
    width: 112,
    height: 5,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  printerSlotInner: {
    width: 96,
    height: 2.5,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primary,
  },
  ticketMaskBox: {
    width: 120,
    height: 152,
    overflow: 'hidden',
    alignItems: 'center',
    paddingTop: 6,
    marginTop: -1,
  },
  ticketFloatAnchor: {
    width: 104,
    alignItems: 'center',
  },
  ticketCard: {
    width: 102,
    borderRadius: 18,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    overflow: 'hidden',
    alignItems: 'center',
    paddingBottom: 12,
    ...theme.shadows.raised,
  },
  ticketTopBand: {
    width: '100%',
    height: 20,
    backgroundColor: theme.colors.primarySoft,
    marginBottom: 10,
  },
  ticketNumberBadge: {
    width: 66,
    height: 50,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  ticketNumberText: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 23,
    lineHeight: 26,
    color: theme.colors.white,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  ticketLineLong: {
    width: 62,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.border,
    marginBottom: 5,
  },
  ticketLineShort: {
    width: 44,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.canvas,
    marginBottom: 9,
  },
  ticketFooterPill: {
    width: 38,
    height: 8,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
  },

  /* ---- IKON HP BERCENTANG ---- */
  phoneBadgeOuter: {
    position: 'absolute',
    right: -2,
    bottom: 6,
    ...theme.shadows.raised,
  },
  phoneBadgeBody: {
    width: 48,
    height: 68,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    paddingTop: 6,
    paddingHorizontal: 6,
    borderWidth: 1.5,
    borderColor: theme.colors.white,
  },
  phoneNotch: {
    width: 14,
    height: 3,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    marginBottom: 8,
  },
  phoneCheckWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  phoneMiniLineA: {
    width: 24,
    height: 3,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.onInkSecondary,
    marginBottom: 4,
  },
  phoneMiniLineB: {
    width: 16,
    height: 3,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.onPrimaryTranslucent,
  },

  /* ---- LOGO TWO-TONE & TAGLINE ---- */
  brandBlock: {
    alignItems: 'center',
    gap: 8,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  logoAntri: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 36,
    lineHeight: 42,
    color: theme.colors.ink,
    letterSpacing: -0.8,
  },
  logoYukGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  logoYuk: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 44,
    lineHeight: 46,
    color: theme.colors.accent,
  },
  logoDot: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 44,
    lineHeight: 46,
    color: theme.colors.ink,
    paddingRight: 2,
  },
  tagline: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 14,
    lineHeight: 21,
    color: theme.colors.muted,
    textAlign: 'center',
  },
});
