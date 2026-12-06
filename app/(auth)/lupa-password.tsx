import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { forgotPasswordEmailSchema, resetPasswordSchema } from '@/lib/validation';
import { useOnline } from '@/hooks/useOnline';
import { useSession } from '@/hooks/useSession';
import { OfflineBanner } from '@/components/OfflineBanner';
import {
  AuthGradientButton,
  AuthHeroLayout,
  AuthPillInput,
} from '@/components/auth/AuthChrome';
import { theme } from '@/lib/theme';
import {
  Banner,
  Icon,
  OtpInput,
  PressableScale,
  StepIndicator,
} from '@/components/ui';

const RESEND_COOLDOWN_SECONDS = 60;
const STEPS = ['Email', 'Kode', 'Sandi baru'];

export default function LupaPasswordScreen() {
  const router = useRouter();
  const { setIsResettingPassword } = useSession();
  const { isOnline } = useOnline();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleSendRecoveryCode(): Promise<void> {
    setErrorMessage(null);
    setInfoMessage(null);

    const parsed = forgotPasswordEmailSchema.safeParse({ email });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue?.message ?? 'Masukkan alamat email yang valid.'
      );
      return;
    }

    setSubmitting(true);
    try {
      /**
       * Mengirim email kode OTP pemulihan kata sandi.
       * [VERIFIKASI: pemanggilan supabase.auth.resetPasswordForEmail perlu diverifikasi di dokumentasi resmi Supabase Auth]
       */
      const { error } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email
      );
      if (error) {
        setErrorMessage(getFriendlyErrorMessage(error));
        return;
      }

      setEmail(parsed.data.email);
      setStep('reset');
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMessage('Kode pemulihan 6 angka telah dikirim ke email Anda.');
    } catch (err: unknown) {
      setErrorMessage(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyAndUpdatePassword(): Promise<void> {
    setErrorMessage(null);
    setInfoMessage(null);

    const parsed = resetPasswordSchema.safeParse({
      email,
      code,
      newPassword,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue?.message ?? 'Periksa kembali kode dan kata sandi baru Anda.'
      );
      return;
    }

    setSubmitting(true);
    setIsResettingPassword(true);

    try {
      /**
       * Alur pemulihan kata sandi dengan OTP 6 angka:
       * 1. Verifikasi kode OTP bertipe 'recovery' lewat supabase.auth.verifyOtp.
       * 2. Setelah sesi recovery terbentuk, perbarui kata sandi lewat supabase.auth.updateUser({ password }).
       * [VERIFIKASI: alur verifyOtp(type: 'recovery') lalu updateUser({ password }) perlu diverifikasi di dokumentasi resmi Supabase Auth]
       */
      const { error: otpError } = await supabase.auth.verifyOtp({
        email: parsed.data.email,
        token: parsed.data.code,
        type: 'recovery',
      });

      if (otpError) {
        setIsResettingPassword(false);
        setErrorMessage(getFriendlyErrorMessage(otpError));
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: parsed.data.newPassword,
      });

      if (updateError) {
        setIsResettingPassword(false);
        setErrorMessage(getFriendlyErrorMessage(updateError));
        return;
      }

      // Selesai: lepaskan flag agar penjaga pintu di app/_layout.tsx mengarahkan user ke beranda perannya
      setIsResettingPassword(false);
    } catch (err: unknown) {
      setIsResettingPassword(false);
      setErrorMessage(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const isActionDisabled = submitting || !isOnline;
  const isResendDisabled = cooldown > 0 || submitting || !isOnline;
  const currentStep = step === 'request' ? 0 : code.length < 6 ? 1 : 2;

  return (
    <AuthHeroLayout
      variant="compact"
      heroTitle="Atur Ulang Sandi"
      heroSubtitle={
        step === 'request'
          ? 'Kami kirimkan kode pemulihan 6 angka ke email akun Anda.'
          : 'Masukkan kode dari email, lalu buat kata sandi baru.'
      }
      onBack={router.canGoBack() ? () => router.back() : undefined}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <OfflineBanner />

      <StepIndicator steps={STEPS} current={currentStep} style={styles.steps} />

      {infoMessage ? (
        <Banner tone="success" message={infoMessage} style={styles.banner} />
      ) : null}
      {errorMessage ? (
        <Banner tone="danger" message={errorMessage} style={styles.banner} />
      ) : null}

      <View style={styles.fields}>
        <AuthPillInput
          label="Alamat email"
          iconLeft="mail-outline"
          value={email}
          onChangeText={setEmail}
          placeholder="nama@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          editable={!submitting && step === 'request'}
          accessibilityLabel="Alamat email pemulihan"
        />

        {step === 'reset' ? (
          <>
            <OtpInput
              label="Kode pemulihan"
              value={code}
              onChangeText={(val) => setCode(val.replace(/\D/g, '').slice(0, 6))}
              editable={!submitting}
              accessibilityLabel="Kode pemulihan 6 angka"
            />
            <AuthPillInput
              label="Kata sandi baru"
              iconLeft="lock-closed-outline"
              secure
              helper="Minimal 8 karakter."
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Buat kata sandi baru"
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              editable={!submitting}
              accessibilityLabel="Kata sandi baru"
            />
          </>
        ) : null}
      </View>

      {step === 'request' ? (
        <AuthGradientButton
          label="Kirim Kode Pemulihan"
          onPress={() => {
            void handleSendRecoveryCode();
          }}
          loading={submitting}
          disabled={isActionDisabled}
          accessibilityLabel="Kirim kode pemulihan ke email"
          style={styles.primaryButton}
        />
      ) : (
        <AuthGradientButton
          label="Simpan Kata Sandi Baru"
          onPress={() => {
            void handleVerifyAndUpdatePassword();
          }}
          loading={submitting}
          disabled={isActionDisabled}
          accessibilityLabel="Simpan kata sandi baru"
          style={styles.primaryButton}
        />
      )}

      {step === 'reset' ? (
        <PressableScale
          onPress={() => {
            void handleSendRecoveryCode();
          }}
          disabled={isResendDisabled}
          scaleTo={0.96}
          accessibilityRole="button"
          accessibilityLabel="Kirim ulang kode pemulihan"
          accessibilityHint={
            cooldown > 0 ? `Tersedia dalam ${cooldown} detik` : undefined
          }
          style={[
            styles.resendBtn,
            isResendDisabled ? styles.disabledOpacity : null,
          ]}
        >
          <Icon
            name={cooldown > 0 ? 'time-outline' : 'refresh'}
            size={16}
            color={cooldown > 0 ? theme.colors.slateText : theme.colors.accent}
          />
          <Text
            style={[
              styles.resendText,
              cooldown > 0 ? styles.resendTextMuted : null,
            ]}
          >
            {cooldown > 0
              ? `Kirim ulang kode dalam ${cooldown} dtk`
              : 'Kirim ulang kode'}
          </Text>
        </PressableScale>
      ) : null}
    </AuthHeroLayout>
  );
}

const styles = StyleSheet.create({
  steps: {
    marginBottom: theme.spacing.xl,
  },
  banner: {
    marginBottom: theme.spacing.lg,
  },
  fields: {
    gap: 16,
  },
  primaryButton: {
    marginTop: theme.spacing.xl,
  },
  resendBtn: {
    marginTop: theme.spacing.md,
    minHeight: theme.sizes.touchMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  resendText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 14,
    color: theme.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  resendTextMuted: {
    color: theme.colors.slateText,
  },
  disabledOpacity: {
    opacity: 0.55,
  },
});
