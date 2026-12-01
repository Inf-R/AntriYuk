import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { OfflineBanner } from '@/components/OfflineBanner';
import { useOnline } from '@/hooks/useOnline';
import { useSession } from '@/hooks/useSession';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import {
  changePasswordSchema,
  deleteAccountConfirmSchema,
  updateDisplayNameSchema,
} from '@/lib/validation';
import { theme } from '@/lib/theme';
import {
  AnimatedSheetContent,
  AnimatedSnackbar,
  Banner,
  Button,
  Card,
  EmptyState,
  GLASS_TAB_BAR_HEIGHT,
  GlassAmbientBackdrop,
  GlassPanel,
  Icon,
  type IconName,
  Input,
  ListRow,
  PressableScale,
  Screen,
  ScreenHeader,
  Skeleton,
  useReducedMotion,
  useReduceTransparency,
} from '@/components/ui';

export interface ProfileScreenContentProps {
  roleLabel: string;
  roleIcon: IconName;
  fallbackInitials: string;
  dangerTitle: string;
  dangerDescription: string;
  dangerButtonA11y: string;
  /** Label ringkas pemicu hapus akun pada varian glass. */
  deleteTriggerLabel?: string;
  /** Poin ringkas dampak penghapusan akun yang ditampilkan di bottom sheet konfirmasi. */
  deleteImpactPoints?: readonly string[];
  modalDeleteTitle: string;
  modalDeleteDescription: string;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  /** Tema visual. Default 'light' (pelanggan); 'glass' untuk sisi pemilik. */
  variant?: 'light' | 'glass';
  /** Sisakan ruang bawah ekstra untuk GlassTabBar mengambang. Default true saat variant='glass' dan tanpa onBack. */
  hasFloatingTabBar?: boolean;
}

const SNACKBAR_AUTO_HIDE_MS = 4000;
const DISPLAY_NAME_MAX_LENGTH = 50;
const DEFAULT_DELETE_IMPACT_POINTS: readonly string[] = [
  'Profil pemilik & akses login',
  'Data usaha Anda',
  'Seluruh sesi antrean & riwayat tiket terkait',
];
const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

interface LoginMethodSummary {
  subtitle: string;
  methodLabel: string;
  icon: IconName;
  canChangePassword: boolean;
}

function getLoginMethodSummary(session: Session | null): LoginMethodSummary {
  const user = session?.user;
  const rawProvider =
    typeof user?.app_metadata?.provider === 'string'
      ? user.app_metadata.provider.toLowerCase()
      : '';
  const providersList = Array.isArray(user?.app_metadata?.providers)
    ? user.app_metadata.providers
        .filter((p): p is string => typeof p === 'string')
        .map((p) => p.toLowerCase())
    : [];
  const hasGoogle =
    rawProvider === 'google' || providersList.includes('google');
  const hasApple = rawProvider === 'apple' || providersList.includes('apple');

  if (hasGoogle) {
    return {
      subtitle: 'Terhubung dengan Google',
      methodLabel: 'Google',
      icon: 'logo-google',
      canChangePassword: providersList.includes('email'),
    };
  }
  if (hasApple) {
    return {
      subtitle: 'Terhubung dengan Apple',
      methodLabel: 'Apple',
      icon: 'logo-apple',
      canChangePassword: providersList.includes('email'),
    };
  }
  if (rawProvider === 'email' || user?.email) {
    return {
      subtitle: 'Masuk dengan Email & Sandi',
      methodLabel: 'Email & Kata Sandi',
      icon: 'mail-outline',
      canChangePassword: true,
    };
  }
  return {
    subtitle: 'Sesi akun aktif',
    methodLabel: 'Akun AntriYuk',
    icon: 'key-outline',
    canChangePassword: false,
  };
}

function getInitials(displayName: string, fallbackInitials: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return fallbackInitials;
  }
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + second).toUpperCase();
}

export function ProfileScreenContent({
  roleLabel,
  roleIcon,
  fallbackInitials,
  dangerTitle,
  dangerDescription,
  dangerButtonA11y,
  deleteTriggerLabel = 'Hapus Akun & Data Usaha',
  deleteImpactPoints = DEFAULT_DELETE_IMPACT_POINTS,
  modalDeleteTitle,
  modalDeleteDescription,
  onBack,
  backAccessibilityLabel,
  variant = 'light',
  hasFloatingTabBar,
}: ProfileScreenContentProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const backdropRef = useRef<ComponentRef<typeof View> | null>(null);
  const reduceMotion = useReducedMotion();
  const reduceTransparency = useReduceTransparency();

  const {
    session,
    profile,
    isLoading,
    refreshUserContext,
    updateDisplayName,
    signOut,
    deleteAccount,
  } = useSession();
  const { isOnline } = useOnline();
  const queryClient = useQueryClient();

  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [showEditNameModal, setShowEditNameModal] = useState(false);
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [editNameFocused, setEditNameFocused] = useState(false);
  const [editNameError, setEditNameError] = useState<string | null>(null);

  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [newPassFocused, setNewPassFocused] = useState(false);
  const [confirmPassFocused, setConfirmPassFocused] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [confirmFocused, setConfirmFocused] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isGlass = variant === 'glass';
  const showTabClearance = hasFloatingTabBar ?? (isGlass && !onBack);
  const loginSummary = useMemo(() => getLoginMethodSummary(session), [session]);
  const accountEmail = session?.user?.email?.trim() ?? '';
  const isEmailVerified = Boolean(session?.user?.email_confirmed_at);

  useEffect(() => {
    if (!isGlass || !successMessage) {
      return;
    }
    const timer = setTimeout(() => {
      setSuccessMessage(null);
    }, SNACKBAR_AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [isGlass, successMessage]);

  const isBusy = signingOut || deleting || savingName || savingPassword;
  const confirmParsed = deleteAccountConfirmSchema.safeParse({ confirmText });
  const canConfirmDelete = confirmParsed.success && isOnline && !isBusy;

  const nameParsed = updateDisplayNameSchema.safeParse({
    displayName: displayNameInput,
  });
  const canSaveName = nameParsed.success && isOnline && !isBusy;

  const passwordParsed = changePasswordSchema.safeParse({
    newPassword: newPasswordInput,
    confirmPassword: confirmPasswordInput,
  });
  const canSavePassword = passwordParsed.success && isOnline && !isBusy;

  function handleOpenEditNameModal(): void {
    if (isBusy || !profile) {
      return;
    }
    setDisplayNameInput(profile.display_name);
    setEditNameError(null);
    setSuccessMessage(null);
    setShowEditNameModal(true);
  }

  function handleOpenSecurityModal(): void {
    if (isBusy) {
      return;
    }
    setShowPasswordForm(false);
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setPasswordError(null);
    setShowSecurityModal(true);
  }

  async function handleSavePassword(): Promise<void> {
    const parsed = changePasswordSchema.safeParse({
      newPassword: newPasswordInput,
      confirmPassword: confirmPasswordInput,
    });
    if (!parsed.success) {
      setPasswordError(
        parsed.error.issues[0]?.message ?? 'Periksa kembali kata sandi baru Anda.'
      );
      return;
    }
    if (!isOnline || isBusy) {
      return;
    }
    setSavingPassword(true);
    setPasswordError(null);
    try {
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.newPassword,
      });
      if (error) {
        setPasswordError(getFriendlyErrorMessage(error));
        return;
      }
      setShowSecurityModal(false);
      setShowPasswordForm(false);
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      setSuccessMessage('Kata sandi akun berhasil diperbarui.');
    } catch (err: unknown) {
      setPasswordError(getFriendlyErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSaveDisplayName(): Promise<void> {
    if (!profile) {
      return;
    }
    const parsed = updateDisplayNameSchema.safeParse({
      displayName: displayNameInput,
    });
    if (!parsed.success) {
      setEditNameError(
        parsed.error.issues[0]?.message ?? 'Nama tampilan tidak valid.'
      );
      return;
    }
    if (parsed.data.displayName === profile.display_name) {
      setShowEditNameModal(false);
      return;
    }
    if (!isOnline || isBusy) {
      return;
    }

    setSavingName(true);
    setEditNameError(null);
    setErrorMessage(null);
    try {
      await updateDisplayName(parsed.data.displayName);
      setShowEditNameModal(false);
      setSuccessMessage('Nama tampilan berhasil diperbarui.');
    } catch (err: unknown) {
      setEditNameError(getFriendlyErrorMessage(err));
    } finally {
      setSavingName(false);
    }
  }

  async function handleSignOut(): Promise<void> {
    if (isBusy) {
      return;
    }
    setSigningOut(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await signOut();
      queryClient.clear();
      router.replace('/(auth)/login');
    } catch (err: unknown) {
      setErrorMessage(getFriendlyErrorMessage(err));
    } finally {
      setSigningOut(false);
    }
  }

  function handleOpenDeleteModal(): void {
    if (isBusy) {
      return;
    }
    setConfirmText('');
    setDeleteError(null);
    setShowDeleteModal(true);
  }

  async function handleConfirmDeleteAccount(): Promise<void> {
    const parsed = deleteAccountConfirmSchema.safeParse({ confirmText });
    if (!parsed.success) {
      setDeleteError(
        parsed.error.issues[0]?.message ??
          'Ketik HAPUS untuk mengonfirmasi penghapusan akun.'
      );
      return;
    }
    if (!isOnline || isBusy) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      queryClient.clear();
      setShowDeleteModal(false);
      router.replace('/(auth)/login');
    } catch (err: unknown) {
      setDeleteError(getFriendlyErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  /* ========================================================================
   * VARIAN DARK GLASS (SISI PEMILIK USAHA)
   * ====================================================================== */
  if (isGlass) {
    const bottomClearance = showTabClearance
      ? Math.max(insets.bottom, theme.spacing.md) +
        GLASS_TAB_BAR_HEIGHT +
        theme.spacing.xxl
      : Math.max(insets.bottom, theme.spacing.lg) + theme.spacing.xl;

    if (isLoading) {
      return (
        <View style={glassStyles.root} accessibilityLabel="Memuat profil">
          <StatusBar style="light" />
          <GlassAmbientBackdrop backdropRef={backdropRef} />
          <View
            style={[
              glassStyles.skeletonWrap,
              {
                paddingTop: insets.top + theme.spacing.md,
                paddingBottom: bottomClearance,
              },
            ]}
          >
            <View style={glassStyles.skeletonTitle} />
            <View style={glassStyles.skeletonIdentity} />
            <View style={glassStyles.skeletonMenu} />
          </View>
        </View>
      );
    }

    if (!profile) {
      return (
        <View style={glassStyles.root}>
          <StatusBar style="light" />
          <GlassAmbientBackdrop backdropRef={backdropRef} />
          <View
            style={[
              glassStyles.errorScreenWrap,
              {
                paddingTop: insets.top + theme.spacing.xl,
                paddingBottom: bottomClearance,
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
              <View style={glassStyles.errorCardBody}>
                <View style={glassStyles.errorIconCircle}>
                  <Icon
                    name="alert-circle-outline"
                    size={28}
                    color={theme.colors.glass.statusDangerAccent}
                  />
                </View>
                <Text style={glassStyles.errorTitle} accessibilityRole="header">
                  Gagal Memuat Profil
                </Text>
                <Text style={glassStyles.errorDesc}>
                  Data profil tidak dapat dimuat saat ini.
                </Text>
                <PressableScale
                  onPress={() => {
                    void refreshUserContext();
                  }}
                  scaleTo={0.96}
                  accessibilityRole="button"
                  accessibilityLabel="Muat ulang profil"
                  style={glassStyles.whitePillBtn}
                >
                  <Icon
                    name="refresh-outline"
                    size={18}
                    color={theme.colors.glass.ctaText}
                  />
                  <Text style={glassStyles.whitePillBtnText}>Coba Lagi</Text>
                </PressableScale>
              </View>
            </GlassPanel>
          </View>
        </View>
      );
    }

    const initials = getInitials(profile.display_name, fallbackInitials);

    return (
      <View style={glassStyles.root}>
        <StatusBar style="light" />
        <GlassAmbientBackdrop backdropRef={backdropRef} />

        <ScrollView
          style={glassStyles.flex}
          contentContainerStyle={[
            glassStyles.scrollContent,
            {
              paddingTop: insets.top + theme.spacing.md,
              paddingBottom: bottomClearance,
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. HEADER HALAMAN (RATA KIRI, RINGKAS) */}
          <View style={glassStyles.headerRow}>
            {onBack ? (
              <GlassPanel
                blurTarget={backdropRef}
                variant="elevated"
                radius={theme.radii.pill}
                onPress={onBack}
                accessibilityLabel={backAccessibilityLabel ?? 'Kembali'}
                style={glassStyles.backBtnGlass}
                contentStyle={glassStyles.backBtnContent}
              >
                <Icon
                  name="chevron-back"
                  size={20}
                  color={theme.colors.glass.textPrimary}
                />
              </GlassPanel>
            ) : null}

            <View style={glassStyles.headerTextCol}>
              <View style={glassStyles.mixedTitleRow}>
                <Text
                  style={glassStyles.pageTitleSans}
                  accessibilityRole="header"
                >
                  Profil
                </Text>
                <Text style={glassStyles.pageTitleSerif}>Akun</Text>
              </View>
              <Text style={glassStyles.pageSubtitle}>
                Kelola identitas, privasi, dan keamanan akun Anda
              </Text>
            </View>
          </View>

          <OfflineBanner />

          {errorMessage ? (
            <View
              style={glassStyles.errorBannerBox}
              accessibilityLiveRegion="polite"
            >
              <Icon
                name="alert-circle"
                size={18}
                color={theme.colors.glass.statusDangerAccent}
              />
              <Text style={glassStyles.errorBannerText}>{errorMessage}</Text>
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

          {/* 2. KARTU IDENTITAS HORIZONTAL (3 KOLOM SEJAJAR) */}
          <GlassPanel
            blurTarget={backdropRef}
            variant="elevated"
            intensity={42}
            radius={24}
            padding={16}
          >
            <View style={glassStyles.identityRow}>
              {/* Kolom Kiri: Avatar Lingkaran Berinisial */}
              <View
                style={glassStyles.avatarGlassCircle}
                accessible
                accessibilityRole="image"
                accessibilityLabel={`Avatar inisial ${profile.display_name}`}
              >
                <Text style={glassStyles.avatarInitials}>{initials}</Text>
              </View>

              {/* Kolom Tengah: Nama, Email, Badge Peran */}
              <View style={glassStyles.identityCenter}>
                <Text
                  style={glassStyles.displayNameSerif}
                  accessibilityRole="header"
                  numberOfLines={1}
                >
                  {profile.display_name}
                </Text>

                {accountEmail ? (
                  <Text
                    style={glassStyles.identityEmail}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {accountEmail}
                  </Text>
                ) : null}

                <View style={glassStyles.roleGlassPill}>
                  <Icon
                    name={roleIcon}
                    size={12}
                    color={theme.colors.glass.textPrimary}
                  />
                  <Text style={glassStyles.roleGlassText}>{roleLabel}</Text>
                </View>
              </View>

              {/* Kolom Kanan: Tombol Ikon Edit Nama Tampilan */}
              <PressableScale
                onPress={handleOpenEditNameModal}
                disabled={!isOnline || isBusy}
                scaleTo={0.89}
                accessibilityRole="button"
                accessibilityLabel="Ubah nama tampilan profil"
                accessibilityState={{ disabled: !isOnline || isBusy }}
                style={[
                  glassStyles.editIconHitbox,
                  !isOnline || isBusy ? glassStyles.disabledOpacity : null,
                ]}
              >
                <View style={glassStyles.editIconCircle}>
                  <Icon
                    name="pencil-outline"
                    size={17}
                    color={theme.colors.glass.textPrimary}
                  />
                </View>
              </PressableScale>
            </View>
          </GlassPanel>

          {/* 3. SEKSI MENU AKUN & PRIVASI */}
          <View style={glassStyles.menuSection}>
            <Text style={glassStyles.sectionLabel} accessibilityRole="header">
              AKUN &amp; PRIVASI
            </Text>

            <GlassPanel
              blurTarget={backdropRef}
              variant="default"
              intensity={36}
              radius={22}
              padding={0}
            >
              <PressableScale
                onPress={handleOpenSecurityModal}
                disabled={isBusy}
                scaleTo={0.985}
                pressedOpacity={0.95}
                accessibilityRole="button"
                accessibilityLabel={`Keamanan dan Login, ${loginSummary.subtitle}`}
                accessibilityState={{ disabled: isBusy }}
                style={({ pressed }) => [
                  glassStyles.menuRow,
                  glassStyles.menuRowDivider,
                  pressed ? glassStyles.menuRowPressed : null,
                  isBusy ? glassStyles.disabledOpacity : null,
                ]}
              >
                <View style={glassStyles.menuIconCircle}>
                  <Icon
                    name="lock-closed-outline"
                    size={18}
                    color={theme.colors.glass.textPrimary}
                  />
                </View>
                <View style={glassStyles.menuTexts}>
                  <Text style={glassStyles.menuTitle}>Keamanan &amp; Login</Text>
                  <Text style={glassStyles.menuSubtitle} numberOfLines={1}>
                    {loginSummary.subtitle}
                  </Text>
                </View>
                <Icon
                  name="chevron-forward"
                  size={18}
                  color={theme.colors.glass.textMuted}
                />
              </PressableScale>

              <PressableScale
                onPress={() => router.push('/kebijakan-privasi')}
                disabled={isBusy}
                scaleTo={0.985}
                pressedOpacity={0.95}
                accessibilityRole="button"
                accessibilityLabel="Baca Kebijakan Privasi AntriYuk"
                accessibilityState={{ disabled: isBusy }}
                style={({ pressed }) => [
                  glassStyles.menuRow,
                  pressed ? glassStyles.menuRowPressed : null,
                  isBusy ? glassStyles.disabledOpacity : null,
                ]}
              >
                <View style={glassStyles.menuIconCircle}>
                  <Icon
                    name="shield-checkmark-outline"
                    size={18}
                    color={theme.colors.glass.textPrimary}
                  />
                </View>
                <View style={glassStyles.menuTexts}>
                  <Text style={glassStyles.menuTitle}>Kebijakan Privasi</Text>
                  <Text style={glassStyles.menuSubtitle} numberOfLines={2}>
                    Pelindungan data pribadi dan hak pengguna
                  </Text>
                </View>
                <Icon
                  name="chevron-forward"
                  size={18}
                  color={theme.colors.glass.textMuted}
                />
              </PressableScale>
            </GlassPanel>
          </View>

          {/* 4. AKSI SESI, PEMICU HAPUS AKUN RINGKAS & VERSI APLIKASI */}
          <View style={glassStyles.sessionFooterSection}>
            <GlassPanel
              blurTarget={backdropRef}
              variant="default"
              intensity={36}
              radius={theme.radii.pill}
              padding={14}
              onPress={() => {
                void handleSignOut();
              }}
              disabled={isBusy}
              accessibilityLabel="Keluar dari akun"
            >
              <View style={glassStyles.signOutRow}>
                {signingOut ? (
                  <ActivityIndicator color={theme.colors.glass.textPrimary} />
                ) : (
                  <>
                    <Icon
                      name="log-out-outline"
                      size={19}
                      color={theme.colors.glass.textPrimary}
                    />
                    <Text style={glassStyles.signOutText}>Keluar dari Akun</Text>
                  </>
                )}
              </View>
            </GlassPanel>

            <View style={glassStyles.lowPriorityFooter}>
              <PressableScale
                onPress={handleOpenDeleteModal}
                disabled={!isOnline || isBusy}
                scaleTo={0.95}
                accessibilityRole="button"
                accessibilityLabel={dangerButtonA11y}
                accessibilityState={{ disabled: !isOnline || isBusy }}
                style={[
                  glassStyles.deleteTextTrigger,
                  !isOnline || isBusy ? glassStyles.disabledOpacity : null,
                ]}
              >
                <Icon
                  name="trash-outline"
                  size={15}
                  color={theme.colors.glass.statusDangerAccent}
                />
                <Text style={glassStyles.deleteTextTriggerLabel}>
                  {deleteTriggerLabel}
                </Text>
                <Icon
                  name="chevron-forward"
                  size={14}
                  color={theme.colors.glass.statusDangerAccent}
                />
              </PressableScale>

              <Text style={glassStyles.appVersionText}>
                Versi {APP_VERSION}
              </Text>
            </View>
          </View>
        </ScrollView>

        {/* SNACKBAR SUKSES */}
        {successMessage ? (
          <View
            pointerEvents="box-none"
            style={[
              glassStyles.snackbarFloating,
              {
                bottom: showTabClearance
                  ? Math.max(insets.bottom, theme.spacing.md) +
                    GLASS_TAB_BAR_HEIGHT +
                    theme.spacing.md
                  : Math.max(insets.bottom, theme.spacing.md) + theme.spacing.md,
              },
            ]}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
          >
            <AnimatedSnackbar
              style={[
                glassStyles.snackbarPill,
                reduceTransparency ? glassStyles.sheetSolid : null,
              ]}
            >
              <Icon
                name="checkmark-circle"
                size={18}
                color={theme.colors.glass.statusOpenDot}
              />
              <Text style={glassStyles.snackbarText}>{successMessage}</Text>
              <PressableScale
                onPress={() => setSuccessMessage(null)}
                hitSlop={10}
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="Tutup notifikasi"
                style={glassStyles.snackbarClose}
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

        {/* LEMBAR KACA: UBAH NAMA TAMPILAN */}
        <Modal
          visible={showEditNameModal}
          transparent
          animationType={reduceMotion ? 'none' : 'fade'}
          onRequestClose={() => {
            if (!savingName) {
              setShowEditNameModal(false);
            }
          }}
        >
          <KeyboardAvoidingView
            style={glassStyles.sheetBackdrop}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Pressable
              style={glassStyles.sheetDismissArea}
              onPress={() => {
                if (!savingName) {
                  setShowEditNameModal(false);
                }
              }}
              accessibilityLabel="Tutup lembar ubah nama"
            />
            <AnimatedSheetContent
              visible={showEditNameModal}
              style={[
                glassStyles.glassSheet,
                reduceTransparency ? glassStyles.sheetSolid : null,
                { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
              ]}
            >
              <View style={glassStyles.sheetHandle} />

              <View style={glassStyles.sheetHeaderRow}>
                <View style={glassStyles.sheetTitleWrap}>
                  <View style={glassStyles.sheetMixedTitleRow}>
                    <Text
                      style={glassStyles.sheetTitleSans}
                      accessibilityRole="header"
                    >
                      Ubah Nama
                    </Text>
                    <Text style={glassStyles.sheetTitleSerif}>Tampilan</Text>
                  </View>
                  <Text style={glassStyles.sheetDesc} numberOfLines={1}>
                    Ditampilkan pada kartu profil dan panggilan antrean.
                  </Text>
                </View>
                <PressableScale
                  onPress={() => {
                    if (!savingName) {
                      setShowEditNameModal(false);
                    }
                  }}
                  hitSlop={8}
                  scaleTo={0.9}
                  accessibilityRole="button"
                  accessibilityLabel="Tutup"
                  style={glassStyles.sheetCloseBtn}
                >
                  <Icon
                    name="close"
                    size={20}
                    color={theme.colors.glass.textPrimary}
                  />
                </PressableScale>
              </View>

              {editNameError ? (
                <View
                  style={glassStyles.sheetErrorBox}
                  accessibilityLiveRegion="polite"
                >
                  <Icon
                    name="alert-circle"
                    size={16}
                    color={theme.colors.glass.statusDangerAccent}
                  />
                  <Text style={glassStyles.sheetErrorText}>{editNameError}</Text>
                </View>
              ) : null}

              <View style={glassStyles.darkFieldGroup}>
                <View style={glassStyles.darkFieldLabelRow}>
                  <Text style={glassStyles.darkFieldLabel}>Nama Tampilan</Text>
                  <Text
                    style={[
                      glassStyles.charCounterText,
                      displayNameInput.length >= DISPLAY_NAME_MAX_LENGTH
                        ? glassStyles.charCounterLimit
                        : null,
                    ]}
                    accessibilityLabel={`${displayNameInput.length} dari ${DISPLAY_NAME_MAX_LENGTH} karakter`}
                  >
                    {displayNameInput.length}/{DISPLAY_NAME_MAX_LENGTH}
                  </Text>
                </View>
                <View
                  style={[
                    glassStyles.darkFieldShell,
                    editNameFocused ? glassStyles.darkFieldShellFocused : null,
                    editNameError ? glassStyles.darkFieldShellError : null,
                  ]}
                >
                  <Icon
                    name="person-outline"
                    size={18}
                    color={
                      editNameFocused
                        ? theme.colors.glass.textPrimary
                        : theme.colors.glass.textMuted
                    }
                  />
                  <TextInput
                    value={displayNameInput}
                    onChangeText={setDisplayNameInput}
                    onFocus={() => setEditNameFocused(true)}
                    onBlur={() => setEditNameFocused(false)}
                    placeholder="Masukkan nama tampilan"
                    placeholderTextColor={theme.colors.glass.textMuted}
                    selectionColor={theme.colors.accent}
                    cursorColor={theme.colors.glass.textPrimary}
                    maxLength={DISPLAY_NAME_MAX_LENGTH}
                    autoCapitalize="words"
                    editable={!savingName}
                    accessibilityLabel="Kolom nama tampilan baru"
                    style={glassStyles.darkTextInput}
                  />
                </View>
              </View>

              <View style={glassStyles.sheetHorizontalActions}>
                <PressableScale
                  onPress={() => setShowEditNameModal(false)}
                  disabled={savingName}
                  scaleTo={0.96}
                  containerStyle={glassStyles.sheetActionNarrow}
                  accessibilityRole="button"
                  accessibilityLabel="Batalkan perubahan nama tampilan"
                  style={[
                    glassStyles.secondaryGlassPillBtn,
                    savingName ? glassStyles.disabledOpacity : null,
                  ]}
                >
                  <Text style={glassStyles.secondaryGlassPillText}>Batal</Text>
                </PressableScale>

                <PressableScale
                  onPress={() => {
                    void handleSaveDisplayName();
                  }}
                  disabled={!canSaveName}
                  scaleTo={0.965}
                  pressedOpacity={0.92}
                  containerStyle={glassStyles.sheetActionWide}
                  accessibilityRole="button"
                  accessibilityLabel="Simpan perubahan nama tampilan"
                  accessibilityState={{
                    disabled: !canSaveName,
                    busy: savingName,
                  }}
                  style={[
                    glassStyles.whitePillBtn,
                    !canSaveName && !savingName
                      ? glassStyles.disabledOpacity
                      : null,
                  ]}
                >
                  {savingName ? (
                    <ActivityIndicator color={theme.colors.glass.ctaText} />
                  ) : (
                    <>
                      <Icon
                        name="checkmark-outline"
                        size={18}
                        color={theme.colors.glass.ctaText}
                      />
                      <Text style={glassStyles.whitePillBtnText}>Simpan</Text>
                    </>
                  )}
                </PressableScale>
              </View>
            </AnimatedSheetContent>
          </KeyboardAvoidingView>
        </Modal>

        {/* LEMBAR KACA: KEAMANAN & LOGIN */}
        <Modal
          visible={showSecurityModal}
          transparent
          animationType={reduceMotion ? 'none' : 'fade'}
          onRequestClose={() => {
            if (!savingPassword) {
              setShowSecurityModal(false);
            }
          }}
        >
          <KeyboardAvoidingView
            style={glassStyles.sheetBackdrop}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Pressable
              style={glassStyles.sheetDismissArea}
              onPress={() => {
                if (!savingPassword) {
                  setShowSecurityModal(false);
                }
              }}
              accessibilityLabel="Tutup lembar keamanan dan login"
            />
            <AnimatedSheetContent
              visible={showSecurityModal}
              style={[
                glassStyles.glassSheet,
                reduceTransparency ? glassStyles.sheetSolid : null,
                { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
              ]}
            >
              <View style={glassStyles.sheetHandle} />

              <View style={glassStyles.sheetHeaderRow}>
                <View style={glassStyles.sheetTitleWrap}>
                  <View style={glassStyles.sheetMixedTitleRow}>
                    <Text
                      style={glassStyles.sheetTitleSans}
                      accessibilityRole="header"
                    >
                      Keamanan &amp;
                    </Text>
                    <Text style={glassStyles.sheetTitleSerif}>Login</Text>
                  </View>
                  <Text style={glassStyles.sheetDesc}>
                    Ringkasan metode masuk dan keamanan akses akun Anda.
                  </Text>
                </View>
                <PressableScale
                  onPress={() => {
                    if (!savingPassword) {
                      setShowSecurityModal(false);
                    }
                  }}
                  hitSlop={8}
                  scaleTo={0.9}
                  accessibilityRole="button"
                  accessibilityLabel="Tutup"
                  style={glassStyles.sheetCloseBtn}
                >
                  <Icon
                    name="close"
                    size={20}
                    color={theme.colors.glass.textPrimary}
                  />
                </PressableScale>
              </View>

              {/* Ringkasan Identitas Login */}
              <View style={glassStyles.securitySummaryBox}>
                <View
                  style={[
                    glassStyles.securityInfoRow,
                    glassStyles.menuRowDivider,
                  ]}
                >
                  <Text style={glassStyles.securityInfoLabel}>Email Akun</Text>
                  <View style={glassStyles.securityEmailCol}>
                    <Text
                      style={glassStyles.securityInfoValue}
                      numberOfLines={1}
                    >
                      {accountEmail || 'Tidak tersedia'}
                    </Text>
                    {isEmailVerified ? (
                      <View style={glassStyles.verifiedPill}>
                        <View style={glassStyles.verifiedDot} />
                        <Text style={glassStyles.verifiedPillText}>
                          Terverifikasi
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                <View
                  style={[
                    glassStyles.securityInfoRow,
                    glassStyles.menuRowDivider,
                  ]}
                >
                  <Text style={glassStyles.securityInfoLabel}>
                    Metode Masuk
                  </Text>
                  <View style={glassStyles.securityMethodBadge}>
                    <Icon
                      name={loginSummary.icon}
                      size={14}
                      color={theme.colors.glass.textPrimary}
                    />
                    <Text style={glassStyles.securityInfoValue}>
                      {loginSummary.methodLabel}
                    </Text>
                  </View>
                </View>

                <View style={glassStyles.securityInfoRow}>
                  <Text style={glassStyles.securityInfoLabel}>Status Sesi</Text>
                  <View style={glassStyles.securityMethodBadge}>
                    <View style={glassStyles.verifiedDot} />
                    <Text style={glassStyles.securityInfoValue}>
                      Aktif di perangkat ini
                    </Text>
                  </View>
                </View>
              </View>

              {passwordError ? (
                <View
                  style={glassStyles.sheetErrorBox}
                  accessibilityLiveRegion="polite"
                >
                  <Icon
                    name="alert-circle"
                    size={16}
                    color={theme.colors.glass.statusDangerAccent}
                  />
                  <Text style={glassStyles.sheetErrorText}>{passwordError}</Text>
                </View>
              ) : null}

              {loginSummary.canChangePassword ? (
                showPasswordForm ? (
                  <>
                    <View style={glassStyles.darkFieldGroupCompact}>
                      <Text style={glassStyles.darkFieldLabel}>
                        Kata Sandi Baru
                      </Text>
                      <View
                        style={[
                          glassStyles.darkFieldShell,
                          newPassFocused
                            ? glassStyles.darkFieldShellFocused
                            : null,
                          passwordError
                            ? glassStyles.darkFieldShellError
                            : null,
                        ]}
                      >
                        <Icon
                          name="lock-closed-outline"
                          size={18}
                          color={
                            newPassFocused
                              ? theme.colors.glass.textPrimary
                              : theme.colors.glass.textMuted
                          }
                        />
                        <TextInput
                          value={newPasswordInput}
                          onChangeText={setNewPasswordInput}
                          onFocus={() => setNewPassFocused(true)}
                          onBlur={() => setNewPassFocused(false)}
                          placeholder="Minimal 8 karakter"
                          placeholderTextColor={theme.colors.glass.textMuted}
                          selectionColor={theme.colors.accent}
                          cursorColor={theme.colors.glass.textPrimary}
                          secureTextEntry={!showNewPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          editable={!savingPassword}
                          accessibilityLabel="Kolom kata sandi baru"
                          style={glassStyles.darkTextInput}
                        />
                        <Pressable
                          onPress={() => setShowNewPassword((prev) => !prev)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={
                            showNewPassword
                              ? 'Sembunyikan kata sandi baru'
                              : 'Tampilkan kata sandi baru'
                          }
                        >
                          <Icon
                            name={
                              showNewPassword
                                ? 'eye-off-outline'
                                : 'eye-outline'
                            }
                            size={18}
                            color={theme.colors.glass.textMuted}
                          />
                        </Pressable>
                      </View>
                    </View>

                    <View style={glassStyles.darkFieldGroup}>
                      <Text style={glassStyles.darkFieldLabel}>
                        Ulangi Kata Sandi Baru
                      </Text>
                      <View
                        style={[
                          glassStyles.darkFieldShell,
                          confirmPassFocused
                            ? glassStyles.darkFieldShellFocused
                            : null,
                          passwordError
                            ? glassStyles.darkFieldShellError
                            : null,
                        ]}
                      >
                        <Icon
                          name="checkmark-circle-outline"
                          size={18}
                          color={
                            confirmPassFocused
                              ? theme.colors.glass.textPrimary
                              : theme.colors.glass.textMuted
                          }
                        />
                        <TextInput
                          value={confirmPasswordInput}
                          onChangeText={setConfirmPasswordInput}
                          onFocus={() => setConfirmPassFocused(true)}
                          onBlur={() => setConfirmPassFocused(false)}
                          placeholder="Masukkan ulang kata sandi baru"
                          placeholderTextColor={theme.colors.glass.textMuted}
                          selectionColor={theme.colors.accent}
                          cursorColor={theme.colors.glass.textPrimary}
                          secureTextEntry={!showConfirmPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          editable={!savingPassword}
                          accessibilityLabel="Kolom konfirmasi kata sandi baru"
                          style={glassStyles.darkTextInput}
                        />
                        <Pressable
                          onPress={() =>
                            setShowConfirmPassword((prev) => !prev)
                          }
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={
                            showConfirmPassword
                              ? 'Sembunyikan konfirmasi kata sandi'
                              : 'Tampilkan konfirmasi kata sandi'
                          }
                        >
                          <Icon
                            name={
                              showConfirmPassword
                                ? 'eye-off-outline'
                                : 'eye-outline'
                            }
                            size={18}
                            color={theme.colors.glass.textMuted}
                          />
                        </Pressable>
                      </View>
                    </View>

                    <View style={glassStyles.sheetActions}>
                      <PressableScale
                        onPress={() => {
                          void handleSavePassword();
                        }}
                        disabled={!canSavePassword}
                        scaleTo={0.965}
                        pressedOpacity={0.92}
                        accessibilityRole="button"
                        accessibilityLabel="Simpan kata sandi baru"
                        accessibilityState={{
                          disabled: !canSavePassword,
                          busy: savingPassword,
                        }}
                        style={[
                          glassStyles.whitePillBtn,
                          !canSavePassword && !savingPassword
                            ? glassStyles.disabledOpacity
                            : null,
                        ]}
                      >
                        {savingPassword ? (
                          <ActivityIndicator
                            color={theme.colors.glass.ctaText}
                          />
                        ) : (
                          <>
                            <Icon
                              name="shield-checkmark-outline"
                              size={18}
                              color={theme.colors.glass.ctaText}
                            />
                            <Text style={glassStyles.whitePillBtnText}>
                              Simpan Kata Sandi
                            </Text>
                          </>
                        )}
                      </PressableScale>

                      <PressableScale
                        onPress={() => {
                          setShowPasswordForm(false);
                          setPasswordError(null);
                        }}
                        disabled={savingPassword}
                        scaleTo={0.97}
                        accessibilityRole="button"
                        accessibilityLabel="Batalkan ubah kata sandi"
                        style={glassStyles.sheetCancelBtn}
                      >
                        <Text style={glassStyles.sheetCancelText}>Batal</Text>
                      </PressableScale>
                    </View>
                  </>
                ) : (
                  <View style={glassStyles.sheetActions}>
                    <PressableScale
                      onPress={() => {
                        setPasswordError(null);
                        setShowPasswordForm(true);
                      }}
                      disabled={!isOnline}
                      scaleTo={0.965}
                      pressedOpacity={0.92}
                      accessibilityRole="button"
                      accessibilityLabel="Ubah kata sandi akun"
                      accessibilityState={{ disabled: !isOnline }}
                      style={[
                        glassStyles.whitePillBtn,
                        !isOnline ? glassStyles.disabledOpacity : null,
                      ]}
                    >
                      <Icon
                        name="key-outline"
                        size={18}
                        color={theme.colors.glass.ctaText}
                      />
                      <Text style={glassStyles.whitePillBtnText}>
                        Ubah Kata Sandi
                      </Text>
                    </PressableScale>

                    <PressableScale
                      onPress={() => setShowSecurityModal(false)}
                      scaleTo={0.97}
                      accessibilityRole="button"
                      accessibilityLabel="Tutup lembar keamanan"
                      style={glassStyles.sheetCancelBtn}
                    >
                      <Text style={glassStyles.sheetCancelText}>Tutup</Text>
                    </PressableScale>
                  </View>
                )
              ) : (
                <View style={glassStyles.sheetActions}>
                  <Text style={glassStyles.oauthHintText}>
                    Keamanan kata sandi dikelola langsung oleh penyedia akun{' '}
                    {loginSummary.methodLabel} Anda.
                  </Text>
                  <PressableScale
                    onPress={() => setShowSecurityModal(false)}
                    scaleTo={0.965}
                    pressedOpacity={0.92}
                    accessibilityRole="button"
                    accessibilityLabel="Tutup lembar keamanan"
                    style={glassStyles.whitePillBtn}
                  >
                    <Text style={glassStyles.whitePillBtnText}>Mengerti</Text>
                  </PressableScale>
                </View>
              )}
            </AnimatedSheetContent>
          </KeyboardAvoidingView>
        </Modal>

        {/* LEMBAR KACA: KONFIRMASI HAPUS AKUN (DETAIL PERINGATAN + KETIK HAPUS) */}
        <Modal
          visible={showDeleteModal}
          transparent
          animationType={reduceMotion ? 'none' : 'fade'}
          onRequestClose={() => {
            if (!deleting) {
              setShowDeleteModal(false);
            }
          }}
        >
          <KeyboardAvoidingView
            style={glassStyles.sheetBackdrop}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Pressable
              style={glassStyles.sheetDismissArea}
              onPress={() => {
                if (!deleting) {
                  setShowDeleteModal(false);
                }
              }}
              accessibilityLabel="Tutup lembar konfirmasi hapus akun"
            />
            <AnimatedSheetContent
              visible={showDeleteModal}
              style={[
                glassStyles.glassSheet,
                glassStyles.glassSheetDanger,
                reduceTransparency ? glassStyles.sheetSolid : null,
                { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
              ]}
            >
              <View style={glassStyles.sheetHandle} />

              <View style={glassStyles.sheetHeaderRow}>
                <View style={glassStyles.deleteHeaderLeft}>
                  <View style={glassStyles.deleteWarnBadge}>
                    <Icon
                      name="warning-outline"
                      size={20}
                      color={theme.colors.glass.statusDangerAccent}
                    />
                  </View>
                  <View style={glassStyles.sheetTitleWrap}>
                    <Text
                      style={glassStyles.sheetDeleteTitle}
                      accessibilityRole="header"
                    >
                      {modalDeleteTitle}
                    </Text>
                    <Text style={glassStyles.sheetDesc}>
                      {modalDeleteDescription}
                    </Text>
                  </View>
                </View>
                <PressableScale
                  onPress={() => {
                    if (!deleting) {
                      setShowDeleteModal(false);
                    }
                  }}
                  hitSlop={8}
                  scaleTo={0.9}
                  accessibilityRole="button"
                  accessibilityLabel="Tutup"
                  style={glassStyles.sheetCloseBtn}
                >
                  <Icon
                    name="close"
                    size={20}
                    color={theme.colors.glass.textPrimary}
                  />
                </PressableScale>
              </View>

              {/* Ringkasan dampak permanen dalam format poin singkat */}
              <View style={glassStyles.sheetDangerCallout}>
                <Text style={glassStyles.sheetDangerCalloutTitle}>
                  Data yang akan dihapus permanen:
                </Text>
                <View style={glassStyles.impactList}>
                  {deleteImpactPoints.map((point) => (
                    <View key={point} style={glassStyles.impactRow}>
                      <View style={glassStyles.impactBullet} />
                      <Text style={glassStyles.impactText}>{point}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {deleteError ? (
                <View
                  style={glassStyles.sheetErrorBox}
                  accessibilityLiveRegion="polite"
                >
                  <Icon
                    name="alert-circle"
                    size={16}
                    color={theme.colors.glass.statusDangerAccent}
                  />
                  <Text style={glassStyles.sheetErrorText}>{deleteError}</Text>
                </View>
              ) : null}

              <View style={glassStyles.darkFieldGroup}>
                <Text style={glassStyles.sheetInstruction}>
                  Ketik <Text style={glassStyles.sheetKeyword}>HAPUS</Text>{' '}
                  untuk mengonfirmasi
                </Text>
                <View
                  style={[
                    glassStyles.darkFieldShell,
                    confirmFocused ? glassStyles.darkFieldShellFocused : null,
                    deleteError ? glassStyles.darkFieldShellError : null,
                  ]}
                >
                  <TextInput
                    value={confirmText}
                    onChangeText={setConfirmText}
                    onFocus={() => setConfirmFocused(true)}
                    onBlur={() => setConfirmFocused(false)}
                    placeholder="HAPUS"
                    placeholderTextColor={theme.colors.glass.textMuted}
                    selectionColor={theme.colors.glass.statusDangerAccent}
                    cursorColor={theme.colors.glass.textPrimary}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    editable={!deleting}
                    accessibilityLabel="Ketik HAPUS untuk mengonfirmasi"
                    style={glassStyles.darkTextInput}
                  />
                  {confirmParsed.success ? (
                    <Icon
                      name="checkmark-circle"
                      size={18}
                      color={theme.colors.glass.statusOpenDot}
                    />
                  ) : null}
                </View>
              </View>

              <View style={glassStyles.sheetActions}>
                <PressableScale
                  onPress={() => {
                    void handleConfirmDeleteAccount();
                  }}
                  disabled={!canConfirmDelete}
                  scaleTo={0.965}
                  accessibilityRole="button"
                  accessibilityLabel="Konfirmasi hapus akun permanen"
                  accessibilityState={{
                    disabled: !canConfirmDelete,
                    busy: deleting,
                  }}
                  style={[
                    glassStyles.dangerPillBtn,
                    glassStyles.dangerPillBtnLg,
                    !canConfirmDelete && !deleting
                      ? glassStyles.disabledOpacity
                      : null,
                  ]}
                >
                  {deleting ? (
                    <ActivityIndicator
                      color={theme.colors.glass.statusDangerText}
                    />
                  ) : (
                    <>
                      <Icon
                        name="trash-outline"
                        size={18}
                        color={theme.colors.glass.statusDangerText}
                      />
                      <Text style={glassStyles.dangerPillText}>
                        Hapus Akun Permanen
                      </Text>
                    </>
                  )}
                </PressableScale>

                <PressableScale
                  onPress={() => setShowDeleteModal(false)}
                  disabled={deleting}
                  scaleTo={0.97}
                  accessibilityRole="button"
                  accessibilityLabel="Batalkan penghapusan akun"
                  style={[
                    glassStyles.secondaryGlassPillBtn,
                    deleting ? glassStyles.disabledOpacity : null,
                  ]}
                >
                  <Text style={glassStyles.secondaryGlassPillText}>
                    Batalkan
                  </Text>
                </PressableScale>
              </View>
            </AnimatedSheetContent>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    );
  }

  /* ========================================================================
   * VARIAN LIGHT STANDAR (SISI PELANGGAN — TIDAK BERUBAH)
   * ====================================================================== */
  if (isLoading) {
    return (
      <Screen
        header={
          <ScreenHeader
            title="Profil"
            onBack={onBack}
            backAccessibilityLabel={backAccessibilityLabel}
          />
        }
      >
        <Card style={styles.skeletonCard}>
          <Skeleton width={80} height={80} radius={theme.radii.pill} />
          <Skeleton width="55%" height={22} />
          <Skeleton width="35%" height={28} radius={theme.radii.pill} />
        </Card>
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen
        header={
          <ScreenHeader
            title="Profil"
            onBack={onBack}
            backAccessibilityLabel={backAccessibilityLabel}
          />
        }
      >
        <OfflineBanner />
        <Card>
          <EmptyState
            illustration="empty"
            title="Gagal Memuat Profil"
            description="Data profil tidak dapat dimuat saat ini."
            actionLabel="Coba Lagi"
            onAction={() => {
              void refreshUserContext();
            }}
          />
        </Card>
      </Screen>
    );
  }

  const initials = getInitials(profile.display_name, fallbackInitials);

  return (
    <Screen
      header={
        <ScreenHeader
          title="Profil"
          onBack={onBack}
          backAccessibilityLabel={backAccessibilityLabel}
        />
      }
    >
      <OfflineBanner />

      <View style={styles.contentStack}>
        {/* Kartu Identitas dengan Avatar Inisial & Chip Peran */}
        <Card style={styles.identityCard}>
          <View
            style={styles.avatarCircle}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Avatar inisial ${profile.display_name}`}
          >
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>

          <Text style={styles.displayName} accessibilityRole="header">
            {profile.display_name}
          </Text>

          <View style={styles.roleChip}>
            <Icon name={roleIcon} size={14} color={theme.colors.primary} />
            <Text style={styles.roleChipText}>{roleLabel}</Text>
          </View>
        </Card>

        {successMessage ? (
          <Banner tone="success" message={successMessage} />
        ) : null}

        {errorMessage ? <Banner tone="danger" message={errorMessage} /> : null}

        {/* Menu & Aksi Akun */}
        <Card padding="md" style={styles.menuCard}>
          <ListRow
            icon="create-outline"
            title="Ubah Nama Tampilan"
            subtitle={profile.display_name}
            onPress={handleOpenEditNameModal}
            disabled={!isOnline || isBusy}
            divider
            accessibilityLabel="Ubah nama tampilan profil"
          />
          <ListRow
            icon="shield-checkmark-outline"
            title="Kebijakan Privasi"
            subtitle="Pelindungan data pribadi dan hak pengguna"
            onPress={() => router.push('/kebijakan-privasi')}
            disabled={isBusy}
            accessibilityLabel="Baca Kebijakan Privasi AntriYuk"
          />
        </Card>

        <Button
          label="Keluar"
          variant="secondary"
          iconLeft="log-out-outline"
          onPress={() => {
            void handleSignOut();
          }}
          loading={signingOut}
          disabled={isBusy}
          accessibilityLabel="Keluar dari akun"
        />

        {/* ZONA BERBAHAYA: HAPUS AKUN */}
        <Card style={styles.dangerCard}>
          <View style={styles.dangerHeader}>
            <View style={styles.dangerIconWrap}>
              <Icon
                name="trash-outline"
                size={18}
                color={theme.colors.danger}
              />
            </View>
            <Text style={styles.dangerTitle}>{dangerTitle}</Text>
          </View>

          <Text style={styles.dangerDescription}>{dangerDescription}</Text>

          <Button
            label="Hapus Akun Saya"
            variant="dangerOutline"
            onPress={handleOpenDeleteModal}
            disabled={!isOnline || isBusy}
            accessibilityLabel={dangerButtonA11y}
          />
        </Card>
      </View>

      {/* MODAL UBAH NAMA TAMPILAN */}
      <Modal
        visible={showEditNameModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!savingName) {
            setShowEditNameModal(false);
          }
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Card style={styles.modalCard}>
            <View style={styles.editModalIconWrap}>
              <Icon
                name="create-outline"
                size={24}
                color={theme.colors.primary}
              />
            </View>

            <Text style={styles.editModalTitle} accessibilityRole="header">
              Ubah Nama Tampilan
            </Text>
            <Text style={styles.modalDescription}>
              Nama ini ditampilkan pada kartu profil serta saat antrean Anda
              dipanggil.
            </Text>

            {editNameError ? (
              <Banner
                tone="danger"
                message={editNameError}
                style={styles.modalErrorBanner}
              />
            ) : null}

            <Input
              label="Nama Tampilan"
              iconLeft="person-outline"
              value={displayNameInput}
              onChangeText={setDisplayNameInput}
              placeholder="Masukkan nama tampilan"
              maxLength={50}
              autoCapitalize="words"
              editable={!savingName}
              accessibilityLabel="Kolom nama tampilan baru"
              containerStyle={styles.confirmInputWrap}
            />

            <View style={styles.modalButtons}>
              <Button
                label="Simpan Nama"
                variant="primary"
                iconLeft="checkmark-circle-outline"
                onPress={() => {
                  void handleSaveDisplayName();
                }}
                loading={savingName}
                disabled={!canSaveName}
                accessibilityLabel="Simpan perubahan nama tampilan"
              />
              <Button
                label="Batal"
                variant="ghost"
                onPress={() => setShowEditNameModal(false)}
                disabled={savingName}
                accessibilityLabel="Batalkan perubahan nama tampilan"
              />
            </View>
          </Card>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL KONFIRMASI DUA TAHAP (KETIK HAPUS) */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) {
            setShowDeleteModal(false);
          }
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Card style={styles.modalCard}>
            <View style={styles.modalIconWrap}>
              <Icon
                name="warning-outline"
                size={26}
                color={theme.colors.danger}
              />
            </View>

            <Text style={styles.modalTitle} accessibilityRole="header">
              {modalDeleteTitle}
            </Text>
            <Text style={styles.modalDescription}>
              {modalDeleteDescription}
            </Text>

            <Text style={styles.modalInstruction}>
              Ketik <Text style={styles.modalKeyword}>HAPUS</Text> dengan huruf
              kapital di bawah ini untuk mengonfirmasi:
            </Text>

            {deleteError ? (
              <Banner
                tone="danger"
                message={deleteError}
                style={styles.modalErrorBanner}
              />
            ) : null}

            <Input
              value={confirmText}
              onChangeText={setConfirmText}
              placeholder="Ketik HAPUS"
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!deleting}
              accessibilityLabel="Kolom konfirmasi ketik HAPUS"
              containerStyle={styles.confirmInputWrap}
            />

            <View style={styles.modalButtons}>
              <Button
                label="Hapus Akun Selamanya"
                variant="dangerOutline"
                iconLeft="trash-outline"
                onPress={() => {
                  void handleConfirmDeleteAccount();
                }}
                loading={deleting}
                disabled={!canConfirmDelete}
                accessibilityLabel="Konfirmasi hapus akun permanen"
              />
              <Button
                label="Batal"
                variant="ghost"
                onPress={() => setShowDeleteModal(false)}
                disabled={deleting}
                accessibilityLabel="Batalkan penghapusan akun"
              />
            </View>
          </Card>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

const glassStyles = StyleSheet.create({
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
  skeletonWrap: {
    flex: 1,
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },
  skeletonTitle: {
    width: '45%',
    height: 30,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.glass.surfaceElevated,
  },
  skeletonIdentity: {
    width: '100%',
    height: 108,
    borderRadius: 24,
    backgroundColor: theme.colors.glass.surface,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },
  skeletonMenu: {
    width: '100%',
    height: 132,
    borderRadius: 22,
    backgroundColor: theme.colors.glass.surface,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
  },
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
  scrollContent: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  backBtnGlass: {
    width: 48,
    height: 48,
  },
  backBtnContent: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mixedTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  pageTitleSans: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 24,
    lineHeight: 32,
    color: theme.colors.glass.textPrimary,
  },
  pageTitleSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 31,
    lineHeight: 34,
    color: theme.colors.glass.textPrimary,
    paddingRight: 2,
  },
  pageSubtitle: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textSecondary,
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
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarGlassCircle: {
    width: 56,
    height: 56,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderWidth: 1.5,
    borderColor: theme.colors.glass.borderHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 21,
    color: theme.colors.glass.textPrimary,
  },
  identityCenter: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: 2,
  },
  displayNameSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 25,
    lineHeight: 29,
    color: theme.colors.glass.textPrimary,
    paddingRight: 2,
  },
  identityEmail: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textSecondary,
  },
  roleGlassPill: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusCobaltBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radii.pill,
  },
  roleGlassText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
    color: theme.colors.glass.textPrimary,
  },
  editIconHitbox: {
    width: theme.sizes.touchMin,
    height: theme.sizes.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -4,
  },
  editIconCircle: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.borderHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuSection: {
    gap: theme.spacing.sm,
  },
  sectionLabel: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.1,
    color: theme.colors.glass.textMuted,
    paddingHorizontal: 4,
  },
  menuRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  menuRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.glass.divider,
  },
  menuRowPressed: {
    backgroundColor: theme.colors.glass.surfacePressed,
  },
  menuIconCircle: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTexts: {
    flex: 1,
    gap: 2,
  },
  menuTitle: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 15,
    color: theme.colors.glass.textPrimary,
  },
  menuSubtitle: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.glass.textSecondary,
  },
  sessionFooterSection: {
    marginTop: theme.spacing.sm,
  },
  signOutRow: {
    minHeight: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  signOutText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.glass.textPrimary,
  },
  lowPriorityFooter: {
    marginTop: theme.spacing.xl,
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  deleteTextTrigger: {
    minHeight: theme.sizes.touchMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.md,
  },
  deleteTextTriggerLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.statusDangerAccent,
  },
  appVersionText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textMuted,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  dangerPillBtn: {
    minHeight: theme.sizes.touchMin,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  dangerPillBtnLg: {
    minHeight: 54,
  },
  dangerPillText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14,
    color: theme.colors.glass.statusDangerText,
  },
  whitePillBtn: {
    minHeight: 54,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.ctaSurface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
  },
  whitePillBtnText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.glass.ctaText,
  },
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
  glassSheetDanger: {
    borderColor: theme.colors.glass.statusDangerBorder,
  },
  sheetSolid: {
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
    gap: 4,
  },
  sheetMixedTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  sheetTitleSans: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 20,
    lineHeight: 26,
    color: theme.colors.glass.textPrimary,
  },
  sheetTitleSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 25,
    lineHeight: 28,
    color: theme.colors.glass.textPrimary,
    paddingRight: 2,
  },
  sheetDeleteTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 19,
    lineHeight: 25,
    color: theme.colors.glass.statusDangerText,
  },
  sheetDesc: {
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
  securitySummaryBox: {
    backgroundColor: theme.colors.glass.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    borderRadius: theme.radii.tile,
    marginBottom: theme.spacing.lg,
    overflow: 'hidden',
  },
  securityInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md + 2,
    paddingVertical: theme.spacing.md,
  },
  securityInfoLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    color: theme.colors.glass.textMuted,
  },
  securityEmailCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 4,
  },
  securityInfoValue: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    color: theme.colors.glass.textPrimary,
  },
  securityMethodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.glass.statusOpenBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusOpenBorder,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  verifiedDot: {
    width: 6,
    height: 6,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusOpenDot,
  },
  verifiedPillText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 10,
    color: theme.colors.glass.textPrimary,
  },
  oauthHintText: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  sheetDangerCallout: {
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    borderRadius: theme.radii.tile,
    padding: theme.spacing.md,
    gap: 8,
    marginBottom: theme.spacing.lg,
  },
  deleteHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
  },
  deleteWarnBadge: {
    width: 42,
    height: 42,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  sheetDangerCalloutTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.glass.statusDangerText,
  },
  impactList: {
    gap: 6,
  },
  impactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  impactBullet: {
    width: 5,
    height: 5,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusDangerAccent,
  },
  impactText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textPrimary,
  },
  sheetInstruction: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.textPrimary,
  },
  sheetKeyword: {
    fontFamily: theme.fonts.sansExtraBold,
    color: theme.colors.glass.statusDangerText,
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
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.glass.statusDangerText,
  },
  darkFieldGroup: {
    gap: 6,
    marginBottom: theme.spacing.lg,
  },
  darkFieldGroupCompact: {
    gap: 6,
    marginBottom: theme.spacing.md,
  },
  darkFieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  darkFieldLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    color: theme.colors.glass.textPrimary,
  },
  charCounterText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.glass.textMuted,
    fontVariant: ['tabular-nums'],
  },
  charCounterLimit: {
    color: theme.colors.glass.statusWarningAccent,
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
  sheetHorizontalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
  },
  sheetActionNarrow: {
    flex: 1,
  },
  sheetActionWide: {
    flex: 1.65,
  },
  secondaryGlassPillBtn: {
    minHeight: 54,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  secondaryGlassPillText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 15,
    color: theme.colors.glass.textPrimary,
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
    color: theme.colors.glass.textSecondary,
  },
});

const styles = StyleSheet.create({
  skeletonCard: {
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  contentStack: {
    gap: theme.spacing.lg,
  },
  identityCard: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  avatarCircle: {
    width: 84,
    height: 84,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    borderWidth: 3,
    borderColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.xs,
    ...theme.shadows.soft,
  },
  avatarInitials: {
    ...theme.typography.title,
    fontSize: 28,
    color: theme.colors.primary,
  },
  displayName: {
    ...theme.typography.title,
    fontSize: 22,
    textAlign: 'center',
  },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs + 1,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xs + 2,
    borderRadius: theme.radii.pill,
  },
  roleChipText: {
    ...theme.typography.captionStrong,
    fontSize: 13,
    color: theme.colors.primary,
  },
  menuCard: {
    paddingVertical: theme.spacing.xs,
  },
  dangerCard: {
    marginTop: theme.spacing.sm,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorderSoft,
    gap: theme.spacing.md,
  },
  dangerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  dangerIconWrap: {
    width: 34,
    height: 34,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.status.cancelled.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerTitle: {
    ...theme.typography.subtitle,
    fontSize: 16,
    color: theme.colors.statusInk.cancelled,
  },
  dangerDescription: {
    ...theme.typography.body,
    color: theme.colors.slateText,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.screen,
  },
  modalCard: {
    width: '100%',
  },
  editModalIconWrap: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  editModalTitle: {
    ...theme.typography.subtitle,
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.ink,
    marginBottom: theme.spacing.xs,
  },
  modalIconWrap: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.status.cancelled.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  modalTitle: {
    ...theme.typography.subtitle,
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.statusInk.cancelled,
    marginBottom: theme.spacing.xs,
  },
  modalDescription: {
    ...theme.typography.body,
    color: theme.colors.ink,
    marginBottom: theme.spacing.md,
  },
  modalInstruction: {
    ...theme.typography.body,
    marginBottom: theme.spacing.sm,
  },
  modalKeyword: {
    ...theme.typography.bodyBold,
    color: theme.colors.statusInk.cancelled,
  },
  modalErrorBanner: {
    marginBottom: theme.spacing.md,
  },
  confirmInputWrap: {
    marginBottom: theme.spacing.lg,
  },
  modalButtons: {
    gap: theme.spacing.xs,
  },
});
