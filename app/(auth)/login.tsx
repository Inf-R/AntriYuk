import React, { ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link, Stack, useIsFocused, useRouter } from 'expo-router';
import { useOnline } from '@/hooks/useOnline';
import { useSession } from '@/hooks/useSession';
import { OfflineBanner } from '@/components/OfflineBanner';
import {
  AuthGradientButton,
  AuthHeroLayout,
  AuthPillInput,
} from '@/components/auth/AuthChrome';
import { SplashTicketIntro } from '@/components/auth/SplashTicketIntro';
import {
  markSplashIntroPlayed,
  preloadSplashAssets,
  shouldPlaySplashIntro,
} from '@/lib/splashSession';
import { supabase } from '@/lib/supabase';
import { getFriendlyErrorMessage, isEmailNotConfirmedError } from '@/lib/errors';
import { loginSchema } from '@/lib/validation';
import { theme } from '@/lib/theme';
import { Banner, PressableScale, useReducedMotion } from '@/components/ui';

const DECEL_EASE = Easing.bezier(0.22, 1, 0.36, 1);

export default function LoginScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { isOnline } = useOnline();
  const { isLoading: sessionLoading } = useSession();
  const reduceMotion = useReducedMotion();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);

  // Status 2-fase: Fase 1 Splash ("Cetak Tiket") hanya sekali per cold start sesi
  const [showSplash, setShowSplash] = useState<boolean>(() =>
    shouldPlaySplashIntro()
  );
  const [phase2Active, setPhase2Active] = useState<boolean>(
    () => !shouldPlaySplashIntro()
  );
  const [phase2Cycle, setPhase2Cycle] = useState<number>(0);
  const prevFocusedRef = useRef<boolean>(isFocused);

  // Nilai animasi Fase 2 konten form Login (100% GPU: transform & opacity)
  const headingY = useRef(new Animated.Value(16)).current;
  const headingOpacity = useRef(new Animated.Value(0)).current;

  const emailY = useRef(new Animated.Value(16)).current;
  const emailOpacity = useRef(new Animated.Value(0)).current;

  const passwordY = useRef(new Animated.Value(16)).current;
  const passwordOpacity = useRef(new Animated.Value(0)).current;

  const forgotY = useRef(new Animated.Value(14)).current;
  const forgotOpacity = useRef(new Animated.Value(0)).current;

  const ctaY = useRef(new Animated.Value(14)).current;
  const ctaScale = useRef(new Animated.Value(0.97)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;

  const footerOpacity = useRef(new Animated.Value(0)).current;

  // Preload aset sedini mungkin agar transisi bebas kedipan
  useEffect(() => {
    void preloadSplashAssets();
  }, []);

  // Hormati reduced motion bila aktif: lewati Fase 1 Splash langsung ke Login
  useEffect(() => {
    if (reduceMotion && showSplash) {
      markSplashIntroPlayed();
      setShowSplash(false);
      setPhase2Active(true);
    }
  }, [reduceMotion, showSplash]);

  // Saat kembali dari Daftar / Lupa Sandi ke Login (fokus kembali), putar Fase 2 saja
  useEffect(() => {
    if (isFocused && !prevFocusedRef.current && !showSplash) {
      setPhase2Active(true);
      setPhase2Cycle((prev) => prev + 1);
    }
    prevFocusedRef.current = isFocused;
  }, [isFocused, showSplash]);

  const handleStartLoginEntrance = useCallback(() => {
    setPhase2Active(true);
  }, []);

  const handleFinishSplash = useCallback(() => {
    setShowSplash(false);
  }, []);

  const canRunEntrance = !sessionLoading && phase2Active;

  // Jalankan staggered entrance Fase 2 (0.32s – 0.95s) seragam dengan header
  useEffect(() => {
    if (reduceMotion) {
      headingY.setValue(0);
      emailY.setValue(0);
      passwordY.setValue(0);
      forgotY.setValue(0);
      ctaY.setValue(0);
      ctaScale.setValue(1);

      if (!canRunEntrance) {
        headingOpacity.setValue(0);
        emailOpacity.setValue(0);
        passwordOpacity.setValue(0);
        forgotOpacity.setValue(0);
        ctaOpacity.setValue(0);
        footerOpacity.setValue(0);
        return;
      }

      headingOpacity.setValue(0);
      emailOpacity.setValue(0);
      passwordOpacity.setValue(0);
      forgotOpacity.setValue(0);
      ctaOpacity.setValue(0);
      footerOpacity.setValue(0);

      const quickFade = Animated.parallel([
        Animated.timing(headingOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(emailOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(passwordOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(forgotOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(ctaOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(footerOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]);
      quickFade.start();
      return () => quickFade.stop();
    }

    // Posisi awal sebelum Fase 2 dimulai
    headingY.setValue(16);
    headingOpacity.setValue(0);
    emailY.setValue(16);
    emailOpacity.setValue(0);
    passwordY.setValue(16);
    passwordOpacity.setValue(0);
    forgotY.setValue(14);
    forgotOpacity.setValue(0);
    ctaY.setValue(14);
    ctaScale.setValue(0.97);
    ctaOpacity.setValue(0);
    footerOpacity.setValue(0);

    if (!canRunEntrance) {
      return;
    }

    const anim = Animated.parallel([
      // 0.32s – 0.62s: Judul "Selamat Datang" + subjudul
      Animated.sequence([
        Animated.delay(320),
        Animated.parallel([
          Animated.timing(headingY, {
            toValue: 0,
            duration: 300,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(headingOpacity, {
            toValue: 1,
            duration: 280,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 0.40s – 0.65s: Input "Alamat email"
      Animated.sequence([
        Animated.delay(400),
        Animated.parallel([
          Animated.timing(emailY, {
            toValue: 0,
            duration: 250,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(emailOpacity, {
            toValue: 1,
            duration: 240,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 0.47s – 0.72s (+70ms): Input "Kata sandi"
      Animated.sequence([
        Animated.delay(470),
        Animated.parallel([
          Animated.timing(passwordY, {
            toValue: 0,
            duration: 250,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(passwordOpacity, {
            toValue: 1,
            duration: 240,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 0.55s – 0.85s: Tautan "Lupa kata sandi?" & Tombol "Masuk" (micro-scale 0.97 -> 1)
      Animated.sequence([
        Animated.delay(550),
        Animated.parallel([
          Animated.timing(forgotY, {
            toValue: 0,
            duration: 300,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(forgotOpacity, {
            toValue: 1,
            duration: 280,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(ctaY, {
            toValue: 0,
            duration: 300,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(ctaScale, {
            toValue: 1,
            duration: 300,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(ctaOpacity, {
            toValue: 1,
            duration: 280,
            easing: DECEL_EASE,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 0.68s – 0.95s: Footer "Belum punya akun? Daftar Sekarang"
      Animated.sequence([
        Animated.delay(680),
        Animated.timing(footerOpacity, {
          toValue: 1,
          duration: 270,
          easing: DECEL_EASE,
          useNativeDriver: true,
        }),
      ]),
    ]);

    anim.start();
    return () => anim.stop();
  }, [
    canRunEntrance,
    ctaOpacity,
    ctaScale,
    ctaY,
    emailOpacity,
    emailY,
    footerOpacity,
    forgotOpacity,
    forgotY,
    headingOpacity,
    headingY,
    passwordOpacity,
    passwordY,
    phase2Cycle,
    reduceMotion,
  ]);

  async function handleLogin(): Promise<void> {
    setErrorMessage(null);
    setNeedsEmailVerification(false);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue?.message ?? 'Periksa kembali email dan kata sandi Anda.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        setErrorMessage(getFriendlyErrorMessage(error));
        if (isEmailNotConfirmedError(error)) {
          setNeedsEmailVerification(true);
        }
        return;
      }
      // Sesi login otomatis ditangani oleh useSession dan penjaga pintu di app/_layout.tsx
    } catch (err: unknown) {
      setErrorMessage(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const isActionDisabled = submitting || !isOnline;

  const submit = () => {
    if (!isActionDisabled) {
      void handleLogin();
    }
  };

  return (
    <View style={styles.screenRoot}>
      <AuthHeroLayout
        variant="full"
        tagline={'Antrean rapi,\ntanpa perlu tunggu lama.'}
        stagedEntrance
        entranceActive={canRunEntrance}
        entranceCycle={phase2Cycle}
      >
        <Stack.Screen options={{ headerShown: false }} />
        <OfflineBanner />

        <View style={styles.body}>
          <Animated.View
            style={[
              styles.headingBlock,
              {
                opacity: headingOpacity,
                transform: [{ translateY: headingY }],
              },
            ]}
          >
            <Text style={styles.welcomeTitle} accessibilityRole="header">
              Selamat Datang
            </Text>
            <Text style={styles.welcomeSub}>
              Masuk untuk memantau antrean atau mengelola loket Anda.
            </Text>
          </Animated.View>

          {errorMessage ? (
            <Banner
              tone="danger"
              message={errorMessage}
              actionLabel={
                needsEmailVerification ? 'Masukkan kode verifikasi' : undefined
              }
              onAction={
                needsEmailVerification
                  ? () =>
                      router.push({
                        pathname: '/(auth)/verifikasi',
                        params: { email: email.trim().toLowerCase() },
                      })
                  : undefined
              }
              style={styles.banner}
            />
          ) : null}

          <View style={styles.fields}>
            <Animated.View
              style={{
                opacity: emailOpacity,
                transform: [{ translateY: emailY }],
              }}
            >
              <AuthPillInput
                iconLeft="mail-outline"
                value={email}
                onChangeText={setEmail}
                placeholder="Alamat email"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                submitBehavior="submit"
                editable={!submitting}
                accessibilityLabel="Alamat email"
              />
            </Animated.View>

            <Animated.View
              style={{
                opacity: passwordOpacity,
                transform: [{ translateY: passwordY }],
              }}
            >
              <AuthPillInput
                ref={passwordRef}
                iconLeft="lock-closed-outline"
                secure
                value={password}
                onChangeText={setPassword}
                placeholder="Kata sandi"
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                editable={!submitting}
                accessibilityLabel="Kata sandi"
              />
            </Animated.View>
          </View>

          <Animated.View
            style={[
              styles.utilityRow,
              {
                opacity: forgotOpacity,
                transform: [{ translateY: forgotY }],
              },
            ]}
          >
            <Link href="/(auth)/lupa-password" asChild>
              <PressableScale
                scaleTo={0.96}
                accessibilityRole="link"
                accessibilityLabel="Lupa kata sandi"
                style={styles.forgotLink}
              >
                <Text style={styles.forgotLinkText}>Lupa kata sandi?</Text>
              </PressableScale>
            </Link>
          </Animated.View>

          <Animated.View
            style={{
              opacity: ctaOpacity,
              transform: [{ translateY: ctaY }, { scale: ctaScale }],
            }}
          >
            <AuthGradientButton
              label="Masuk"
              onPress={submit}
              loading={submitting}
              disabled={isActionDisabled}
              accessibilityLabel="Masuk ke akun AntriYuk"
              style={styles.ctaButton}
            />
          </Animated.View>

          <Animated.View
            style={[styles.footerRow, { opacity: footerOpacity }]}
          >
            <Text style={styles.footerText}>Belum punya akun?</Text>
            <Link href="/(auth)/daftar" asChild>
              <PressableScale
                scaleTo={0.96}
                accessibilityRole="link"
                accessibilityLabel="Daftar akun baru"
                style={styles.inlineLink}
              >
                <Text style={styles.signupLinkText}>Daftar Sekarang</Text>
              </PressableScale>
            </Link>
          </Animated.View>
        </View>
      </AuthHeroLayout>

      {/* FASE 1: OVERLAY SPLASH "CETAK TIKET" (HANYA SEKALI SAAT COLD START) */}
      {showSplash && !sessionLoading && !reduceMotion ? (
        <SplashTicketIntro
          onStartLoginEntrance={handleStartLoginEntrance}
          onFinish={handleFinishSplash}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: theme.colors.white,
  },
  body: {
    flex: 1,
  },
  headingBlock: {
    gap: 4,
    marginBottom: 22,
  },
  welcomeTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 24,
    lineHeight: 30,
    color: theme.colors.ink,
    letterSpacing: -0.48,
  },
  welcomeSub: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.slateText,
  },
  banner: {
    marginBottom: theme.spacing.lg,
  },
  fields: {
    gap: 14,
  },
  utilityRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 14,
  },
  forgotLink: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  forgotLinkText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13.5,
    color: theme.colors.accent,
  },
  ctaButton: {
    marginTop: 2,
  },
  footerRow: {
    marginTop: 'auto',
    paddingTop: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 2,
  },
  footerText: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 14,
    color: theme.colors.slateText,
  },
  inlineLink: {
    minHeight: theme.sizes.touchMin,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  signupLinkText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14,
    color: theme.colors.accent,
  },
});
