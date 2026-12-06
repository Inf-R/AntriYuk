import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Link, Stack, useRouter } from 'expo-router';
import { useOnline } from '@/hooks/useOnline';
import { OfflineBanner } from '@/components/OfflineBanner';
import {
  AuthGradientButton,
  AuthHeroLayout,
  AuthPillInput,
} from '@/components/auth/AuthChrome';
import { supabase } from '@/lib/supabase';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { registerSchema } from '@/lib/validation';
import { theme } from '@/lib/theme';
import type { ProfileRole } from '@/types/database';
import { Banner, Icon, IconName, PressableScale } from '@/components/ui';

interface RoleOption {
  value: ProfileRole;
  title: string;
  description: string;
  icon: IconName;
  a11y: string;
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    value: 'customer',
    title: 'Pelanggan',
    description: 'Ambil nomor antrean dan pantau giliran dari mana saja.',
    icon: 'person-outline',
    a11y: 'Daftar sebagai Pelanggan',
  },
  {
    value: 'owner',
    title: 'Pemilik Usaha',
    description: 'Buka antrean untuk usaha Anda dan panggil pelanggan.',
    icon: 'storefront-outline',
    a11y: 'Daftar sebagai Pemilik Usaha',
  },
];

export default function DaftarScreen() {
  const router = useRouter();
  const { isOnline } = useOnline();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<ProfileRole>('customer');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleRegister(): Promise<void> {
    setErrorMessage(null);

    const parsed = registerSchema.safeParse({
      displayName,
      email,
      password,
      role,
      acceptedPrivacy,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue?.message ?? 'Mohon periksa kembali data pendaftaran Anda.'
      );
      return;
    }

    setSubmitting(true);
    try {
      /**
       * Pendaftaran mengirimkan role dan display_name lewat options.data.
       * Baris di tabel public.profiles dibuat otomatis oleh trigger database private.handle_new_user().
       * [VERIFIKASI: opsi options.data pada supabase.auth.signUp perlu diverifikasi di dokumentasi resmi Supabase Auth]
       */
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: {
            role: parsed.data.role,
            display_name: parsed.data.displayName,
          },
        },
      });

      if (error) {
        setErrorMessage(getFriendlyErrorMessage(error));
        return;
      }

      // Bila konfirmasi email aktif, Supabase mengembalikan session = null sampai OTP diverifikasi
      if (!data.session) {
        router.push({
          pathname: '/(auth)/verifikasi',
          params: { email: parsed.data.email },
        });
      }
    } catch (err: unknown) {
      setErrorMessage(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const isActionDisabled = submitting || !isOnline;

  return (
    <AuthHeroLayout
      variant="compact"
      heroTitle="Buat Akun"
      heroSubtitle="Cukup beberapa langkah untuk mulai memakai AntriYuk."
      onBack={router.canGoBack() ? () => router.back() : undefined}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <OfflineBanner />

      <View style={styles.fields}>
        <AuthPillInput
          label="Nama tampilan"
          iconLeft="person-outline"
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Contoh: Budi Santoso"
          maxLength={50}
          autoComplete="name"
          textContentType="name"
          editable={!submitting}
          accessibilityLabel="Nama tampilan"
        />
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
          textContentType="emailAddress"
          editable={!submitting}
          accessibilityLabel="Alamat email"
        />
        <AuthPillInput
          label="Kata sandi"
          iconLeft="lock-closed-outline"
          secure
          helper="Minimal 8 karakter."
          value={password}
          onChangeText={setPassword}
          placeholder="Buat kata sandi"
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          editable={!submitting}
          accessibilityLabel="Kata sandi"
        />
      </View>

      <Text style={styles.sectionLabel} accessibilityRole="header">
        Daftar sebagai
      </Text>
      <View style={styles.roleList} accessibilityRole="radiogroup">
        {ROLE_OPTIONS.map((opt) => {
          const selected = role === opt.value;
          return (
            <PressableScale
              key={opt.value}
              onPress={() => setRole(opt.value)}
              disabled={submitting}
              scaleTo={0.975}
              accessibilityRole="radio"
              accessibilityState={{
                selected,
                checked: selected,
                disabled: submitting,
              }}
              accessibilityLabel={opt.a11y}
              accessibilityHint={opt.description}
              style={[
                styles.roleCard,
                selected ? styles.roleCardSelected : null,
              ]}
            >
              <View
                style={[
                  styles.roleIcon,
                  selected ? styles.roleIconSelected : null,
                ]}
              >
                <Icon
                  name={opt.icon}
                  size={22}
                  color={selected ? theme.colors.white : theme.colors.accent}
                />
              </View>
              <View style={styles.roleTexts}>
                <Text style={styles.roleTitle}>{opt.title}</Text>
                <Text style={styles.roleDesc}>{opt.description}</Text>
              </View>
              <View
                style={[styles.radio, selected ? styles.radioSelected : null]}
              >
                {selected ? <View style={styles.radioDot} /> : null}
              </View>
            </PressableScale>
          );
        })}
      </View>

      <View style={styles.helperRow}>
        <Icon
          name="information-circle-outline"
          size={16}
          color={theme.colors.slateText}
        />
        <Text style={styles.helperText}>
          Peran akun bersifat tetap dan tidak dapat diubah setelah pendaftaran.
        </Text>
      </View>

      <View style={styles.privacyRow}>
        <PressableScale
          onPress={() => setAcceptedPrivacy((prev) => !prev)}
          disabled={submitting}
          scaleTo={0.88}
          accessibilityRole="checkbox"
          accessibilityState={{
            checked: acceptedPrivacy,
            disabled: submitting,
          }}
          accessibilityLabel="Setujui Kebijakan Privasi AntriYuk"
          style={styles.checkboxHit}
        >
          <View
            style={[
              styles.checkbox,
              acceptedPrivacy ? styles.checkboxChecked : null,
            ]}
          >
            {acceptedPrivacy ? (
              <Icon name="checkmark" size={15} color={theme.colors.white} />
            ) : null}
          </View>
        </PressableScale>
        <Text style={styles.privacyText}>
          Saya menyetujui{' '}
          <Link href="/kebijakan-privasi" style={styles.linkText}>
            Kebijakan Privasi
          </Link>{' '}
          AntriYuk.
        </Text>
      </View>

      {errorMessage ? (
        <Banner tone="danger" message={errorMessage} style={styles.banner} />
      ) : null}

      <AuthGradientButton
        label="Daftar & Kirim Kode Verifikasi"
        onPress={() => {
          void handleRegister();
        }}
        loading={submitting}
        disabled={isActionDisabled}
        accessibilityLabel="Daftar dan kirim kode verifikasi"
      />

      <View style={styles.footerRow}>
        <Text style={styles.footerText}>Sudah punya akun?</Text>
        <Link href="/(auth)/login" asChild>
          <PressableScale
            scaleTo={0.96}
            accessibilityRole="link"
            accessibilityLabel="Masuk di sini"
            style={styles.inlineLink}
          >
            <Text style={styles.linkText}>Masuk di sini</Text>
          </PressableScale>
        </Link>
      </View>
    </AuthHeroLayout>
  );
}

const styles = StyleSheet.create({
  fields: {
    gap: 14,
    marginBottom: 22,
  },
  sectionLabel: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    lineHeight: 20,
    color: theme.colors.ink,
    marginBottom: theme.spacing.md,
  },
  roleList: {
    gap: theme.spacing.sm + 2,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: 14,
    minHeight: 78,
    borderRadius: theme.radii.card,
    backgroundColor: theme.colors.canvas,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  roleCardSelected: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.accent,
  },
  roleIcon: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleIconSelected: {
    backgroundColor: theme.colors.accent,
  },
  roleTexts: {
    flex: 1,
    gap: 2,
  },
  roleTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.ink,
  },
  roleDesc: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12.5,
    lineHeight: 17,
    color: theme.colors.slateText,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: theme.radii.pill,
    borderWidth: 2,
    borderColor: theme.colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.white,
  },
  radioSelected: {
    borderColor: theme.colors.accent,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.accent,
  },
  helperRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.xs + 2,
    marginTop: theme.spacing.md,
    paddingHorizontal: 2,
  },
  helperText: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.slateText,
    flex: 1,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    marginLeft: -theme.spacing.sm - 2,
  },
  checkboxHit: {
    width: theme.sizes.touchMin,
    height: theme.sizes.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.8,
    borderColor: theme.colors.muted,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  privacyText: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.ink,
    flex: 1,
  },
  banner: {
    marginBottom: theme.spacing.lg,
  },
  inlineLink: {
    minHeight: theme.sizes.touchMin,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  linkText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14,
    color: theme.colors.accent,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: theme.spacing.md,
    gap: 2,
  },
  footerText: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 14,
    color: theme.colors.slateText,
  },
});
