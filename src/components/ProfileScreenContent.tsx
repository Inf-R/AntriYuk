import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
  CobaltGradientButton,
  CobaltGradientFill,
  CobaltPillInput,
  CurvedCobaltHeader,
  Icon,
  type IconName,
  PressableScale,
  Skeleton,
  useReducedMotion,
} from '@/components/ui';

export interface ProfileScreenContentProps {
  roleLabel: string;
  roleIcon: IconName;
  fallbackInitials: string;
  dangerTitle: string;
  dangerDescription: string;
  dangerButtonA11y: string;
  /** Label ringkas pemicu hapus akun di footer bawah. */
  deleteTriggerLabel?: string;
  /** Poin ringkas dampak penghapusan akun yang ditampilkan di bottom sheet konfirmasi. */
  deleteImpactPoints?: readonly string[];
  modalDeleteTitle: string;
  modalDeleteDescription: string;
  onBack?: () => void;
  backAccessibilityLabel?: string;
}

const SNACKBAR_AUTO_HIDE_MS = 4000;
const DISPLAY_NAME_MAX_LENGTH = 50;
const HERO_OVERLAP = 32;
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
  dangerButtonA11y,
  deleteTriggerLabel = 'Hapus Akun & Data Usaha',
  deleteImpactPoints = DEFAULT_DELETE_IMPACT_POINTS,
  modalDeleteTitle,
  modalDeleteDescription,
  onBack,
  backAccessibilityLabel,
}: ProfileScreenContentProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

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
  const [editNameError, setEditNameError] = useState<string | null>(null);

  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loginSummary = useMemo(() => getLoginMethodSummary(session), [session]);
  const accountEmail = session?.user?.email?.trim() ?? '';
  const isEmailVerified = Boolean(session?.user?.email_confirmed_at);

  useEffect(() => {
    if (!successMessage) {
      return;
    }
    const timer = setTimeout(() => {
      setSuccessMessage(null);
    }, SNACKBAR_AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [successMessage]);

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

  /* ---- STATE MEMUAT / TRANSISI KELUAR ---- */
  if (isLoading || !session) {
    return (
      <View style={styles.root} accessibilityLabel="Memuat profil">
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Profil"
          titleAccent="Akun"
          subtitle="Kelola identitas, privasi, dan keamanan akun Anda"
          onBack={onBack}
          backAccessibilityLabel={backAccessibilityLabel}
          overlapBottom={HERO_OVERLAP}
        />
        <View style={styles.bodyContent}>
          <View style={styles.identityCard}>
            <View style={styles.identityRow}>
              <Skeleton width={58} height={58} radius={29} />
              <View style={styles.skeletonCol}>
                <Skeleton width="62%" height={20} />
                <Skeleton width="80%" height={14} />
                <Skeleton width="42%" height={22} radius={999} />
              </View>
            </View>
          </View>
          <Skeleton width="100%" height={138} radius={22} />
        </View>
      </View>
    );
  }

  /* ---- STATE GAGAL MEMUAT ---- */
  if (!profile) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <CurvedCobaltHeader
          title="Profil"
          titleAccent="Akun"
          subtitle="Kelola identitas, privasi, dan keamanan akun Anda"
          onBack={onBack}
          backAccessibilityLabel={backAccessibilityLabel}
        />
        <View style={styles.errorWrap}>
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
              Gagal Memuat Profil
            </Text>
            <Text style={styles.errorDesc}>
              Data profil tidak dapat dimuat saat ini.
            </Text>
            <CobaltGradientButton
              label="Coba Lagi"
              iconLeft="refresh-outline"
              onPress={() => {
                void refreshUserContext();
              }}
              accessibilityLabel="Muat ulang profil"
              style={styles.fullWidth}
            />
          </View>
        </View>
      </View>
    );
  }

  const initials = getInitials(profile.display_name, fallbackInitials);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          onBack
            ? {
                paddingBottom:
                  Math.max(insets.bottom, theme.spacing.lg) + theme.spacing.xl,
              }
            : null,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. CURVED COBALT HERO HEADER */}
        <CurvedCobaltHeader
          title="Profil"
          titleAccent="Akun"
          subtitle="Kelola identitas, privasi, dan keamanan akun Anda"
          onBack={onBack}
          backAccessibilityLabel={backAccessibilityLabel}
          overlapBottom={HERO_OVERLAP}
        />

        <View style={styles.bodyContent}>
          {/* 2. KARTU IDENTITAS HORIZONTAL 3-KOLOM (OVERLAP KE BANNER COBALT) */}
          <View style={styles.identityCard}>
            <View style={styles.identityRow}>
              {/* Kolom Kiri: Avatar Lingkaran Gradasi Cobalt */}
              <View
                style={styles.avatarCircle}
                accessible
                accessibilityRole="image"
                accessibilityLabel={`Avatar inisial ${profile.display_name}`}
              >
                <CobaltGradientFill />
                <Text style={styles.avatarInitials}>{initials}</Text>
              </View>

              {/* Kolom Tengah: Nama, Email, Badge Peran */}
              <View style={styles.identityCenter}>
                <Text
                  style={styles.displayName}
                  accessibilityRole="header"
                  numberOfLines={1}
                >
                  {profile.display_name}
                </Text>

                {accountEmail ? (
                  <Text
                    style={styles.identityEmail}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {accountEmail}
                  </Text>
                ) : null}

                <View style={styles.rolePill}>
                  <Icon
                    name={roleIcon}
                    size={12}
                    color={theme.colors.primary}
                  />
                  <Text style={styles.rolePillText}>{roleLabel}</Text>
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
                  styles.editIconHitbox,
                  !isOnline || isBusy ? styles.disabledOpacity : null,
                ]}
              >
                <View style={styles.editIconCircle}>
                  <Icon
                    name="pencil-outline"
                    size={17}
                    color={theme.colors.primary}
                  />
                </View>
              </PressableScale>
            </View>
          </View>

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

          {/* 3. SEKSI MENU AKUN & PRIVASI */}
          <View style={styles.menuSection}>
            <Text style={styles.sectionLabel} accessibilityRole="header">
              AKUN &amp; PRIVASI
            </Text>

            <View style={styles.menuCard}>
              <PressableScale
                onPress={handleOpenSecurityModal}
                disabled={isBusy}
                scaleTo={0.985}
                pressedOpacity={0.94}
                accessibilityRole="button"
                accessibilityLabel={`Keamanan dan Login, ${loginSummary.subtitle}`}
                accessibilityState={{ disabled: isBusy }}
                style={[
                  styles.menuRow,
                  styles.menuRowDivider,
                  isBusy ? styles.disabledOpacity : null,
                ]}
              >
                <View style={styles.menuIconCircle}>
                  <Icon
                    name="lock-closed-outline"
                    size={18}
                    color={theme.colors.primary}
                  />
                </View>
                <View style={styles.menuTexts}>
                  <Text style={styles.menuTitle}>Keamanan &amp; Login</Text>
                  <Text style={styles.menuSubtitle} numberOfLines={1}>
                    {loginSummary.subtitle}
                  </Text>
                </View>
                <Icon
                  name="chevron-forward"
                  size={18}
                  color={theme.colors.muted}
                />
              </PressableScale>

              <PressableScale
                onPress={() => router.push('/kebijakan-privasi')}
                disabled={isBusy}
                scaleTo={0.985}
                pressedOpacity={0.94}
                accessibilityRole="button"
                accessibilityLabel="Baca Kebijakan Privasi AntriYuk"
                accessibilityState={{ disabled: isBusy }}
                style={[styles.menuRow, isBusy ? styles.disabledOpacity : null]}
              >
                <View style={styles.menuIconCircle}>
                  <Icon
                    name="shield-checkmark-outline"
                    size={18}
                    color={theme.colors.primary}
                  />
                </View>
                <View style={styles.menuTexts}>
                  <Text style={styles.menuTitle}>Kebijakan Privasi</Text>
                  <Text style={styles.menuSubtitle} numberOfLines={2}>
                    Pelindungan data pribadi dan hak pengguna
                  </Text>
                </View>
                <Icon
                  name="chevron-forward"
                  size={18}
                  color={theme.colors.muted}
                />
              </PressableScale>
            </View>
          </View>

          {/* 4. AKSI SESI, PEMICU HAPUS AKUN RINGKAS & VERSI APLIKASI */}
          <View style={styles.sessionFooterSection}>
            <PressableScale
              onPress={() => {
                void handleSignOut();
              }}
              disabled={isBusy}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel="Keluar dari akun"
              accessibilityState={{ disabled: isBusy, busy: signingOut }}
              style={[
                styles.signOutPillBtn,
                isBusy && !signingOut ? styles.disabledOpacity : null,
              ]}
            >
              {signingOut ? (
                <ActivityIndicator color={theme.colors.ink} />
              ) : (
                <>
                  <Icon
                    name="log-out-outline"
                    size={19}
                    color={theme.colors.ink}
                  />
                  <Text style={styles.signOutText}>Keluar dari Akun</Text>
                </>
              )}
            </PressableScale>

            <View style={styles.lowPriorityFooter}>
              <PressableScale
                onPress={handleOpenDeleteModal}
                disabled={!isOnline || isBusy}
                scaleTo={0.95}
                accessibilityRole="button"
                accessibilityLabel={dangerButtonA11y}
                accessibilityState={{ disabled: !isOnline || isBusy }}
                style={[
                  styles.deleteTextTrigger,
                  !isOnline || isBusy ? styles.disabledOpacity : null,
                ]}
              >
                <Icon
                  name="trash-outline"
                  size={15}
                  color={theme.colors.danger}
                />
                <Text style={styles.deleteTextTriggerLabel}>
                  {deleteTriggerLabel}
                </Text>
                <Icon
                  name="chevron-forward"
                  size={14}
                  color={theme.colors.danger}
                />
              </PressableScale>

              <Text style={styles.appVersionText}>Versi {APP_VERSION}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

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

      {/* BOTTOM SHEET 1: UBAH NAMA TAMPILAN */}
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
          style={styles.sheetBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={styles.sheetDismissArea}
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
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
              <View style={styles.sheetTitleWrap}>
                <View style={styles.sheetMixedTitleRow}>
                  <Text
                    style={styles.sheetTitleSans}
                    accessibilityRole="header"
                  >
                    Ubah Nama
                  </Text>
                  <Text style={styles.sheetTitleAccent}>Tampilan</Text>
                </View>
                <Text style={styles.sheetDesc} numberOfLines={1}>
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
                style={styles.sheetCloseBtn}
              >
                <Icon name="close" size={20} color={theme.colors.ink} />
              </PressableScale>
            </View>

            {editNameError ? (
              <View style={styles.sheetErrorBox} accessibilityLiveRegion="polite">
                <Icon
                  name="alert-circle"
                  size={16}
                  color={theme.colors.danger}
                />
                <Text style={styles.sheetErrorText}>{editNameError}</Text>
              </View>
            ) : null}

            <CobaltPillInput
              label="Nama Tampilan"
              labelRight={
                <Text
                  style={[
                    styles.charCounterText,
                    displayNameInput.length >= DISPLAY_NAME_MAX_LENGTH
                      ? styles.charCounterLimit
                      : null,
                  ]}
                  accessibilityLabel={`${displayNameInput.length} dari ${DISPLAY_NAME_MAX_LENGTH} karakter`}
                >
                  {displayNameInput.length}/{DISPLAY_NAME_MAX_LENGTH}
                </Text>
              }
              iconLeft="person-outline"
              value={displayNameInput}
              onChangeText={setDisplayNameInput}
              placeholder="Masukkan nama tampilan"
              maxLength={DISPLAY_NAME_MAX_LENGTH}
              autoCapitalize="words"
              editable={!savingName}
              error={Boolean(editNameError)}
              accessibilityLabel="Kolom nama tampilan baru"
            />

            <View style={styles.sheetHorizontalActions}>
              <PressableScale
                onPress={() => setShowEditNameModal(false)}
                disabled={savingName}
                scaleTo={0.96}
                containerStyle={styles.sheetActionNarrow}
                accessibilityRole="button"
                accessibilityLabel="Batalkan perubahan nama tampilan"
                style={[
                  styles.secondaryPillBtn,
                  savingName ? styles.disabledOpacity : null,
                ]}
              >
                <Text style={styles.secondaryPillText}>Batal</Text>
              </PressableScale>

              <CobaltGradientButton
                label="Simpan"
                iconLeft="checkmark-outline"
                onPress={() => {
                  void handleSaveDisplayName();
                }}
                loading={savingName}
                disabled={!canSaveName}
                accessibilityLabel="Simpan perubahan nama tampilan"
                style={styles.sheetActionWide}
              />
            </View>
          </AnimatedSheetContent>
        </KeyboardAvoidingView>
      </Modal>

      {/* BOTTOM SHEET 2: KEAMANAN & LOGIN */}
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
          style={styles.sheetBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={styles.sheetDismissArea}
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
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
              <View style={styles.sheetTitleWrap}>
                <View style={styles.sheetMixedTitleRow}>
                  <Text
                    style={styles.sheetTitleSans}
                    accessibilityRole="header"
                  >
                    Keamanan &amp;
                  </Text>
                  <Text style={styles.sheetTitleAccent}>Login</Text>
                </View>
                <Text style={styles.sheetDesc}>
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
                style={styles.sheetCloseBtn}
              >
                <Icon name="close" size={20} color={theme.colors.ink} />
              </PressableScale>
            </View>

            {/* Ringkasan Identitas Login */}
            <View style={styles.securitySummaryBox}>
              <View style={[styles.securityInfoRow, styles.menuRowDivider]}>
                <Text style={styles.securityInfoLabel}>Email Akun</Text>
                <View style={styles.securityEmailCol}>
                  <Text style={styles.securityInfoValue} numberOfLines={1}>
                    {accountEmail || 'Tidak tersedia'}
                  </Text>
                  {isEmailVerified ? (
                    <View style={styles.verifiedPill}>
                      <View style={styles.verifiedDot} />
                      <Text style={styles.verifiedPillText}>Terverifikasi</Text>
                    </View>
                  ) : null}
                </View>
              </View>

              <View style={[styles.securityInfoRow, styles.menuRowDivider]}>
                <Text style={styles.securityInfoLabel}>Metode Masuk</Text>
                <View style={styles.securityMethodBadge}>
                  <Icon
                    name={loginSummary.icon}
                    size={14}
                    color={theme.colors.primary}
                  />
                  <Text style={styles.securityInfoValue}>
                    {loginSummary.methodLabel}
                  </Text>
                </View>
              </View>

              <View style={styles.securityInfoRow}>
                <Text style={styles.securityInfoLabel}>Status Sesi</Text>
                <View style={styles.securityMethodBadge}>
                  <View style={styles.verifiedDot} />
                  <Text style={styles.securityInfoValue}>
                    Aktif di perangkat ini
                  </Text>
                </View>
              </View>
            </View>

            {passwordError ? (
              <View style={styles.sheetErrorBox} accessibilityLiveRegion="polite">
                <Icon
                  name="alert-circle"
                  size={16}
                  color={theme.colors.danger}
                />
                <Text style={styles.sheetErrorText}>{passwordError}</Text>
              </View>
            ) : null}

            {loginSummary.canChangePassword ? (
              showPasswordForm ? (
                <>
                  <View style={styles.passwordFieldsStack}>
                    <CobaltPillInput
                      label="Kata Sandi Baru"
                      iconLeft="lock-closed-outline"
                      value={newPasswordInput}
                      onChangeText={setNewPasswordInput}
                      placeholder="Minimal 8 karakter"
                      secure
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!savingPassword}
                      error={Boolean(passwordError)}
                      accessibilityLabel="Kolom kata sandi baru"
                    />

                    <CobaltPillInput
                      label="Ulangi Kata Sandi Baru"
                      iconLeft="checkmark-circle-outline"
                      value={confirmPasswordInput}
                      onChangeText={setConfirmPasswordInput}
                      placeholder="Masukkan ulang kata sandi baru"
                      secure
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!savingPassword}
                      error={Boolean(passwordError)}
                      accessibilityLabel="Kolom konfirmasi kata sandi baru"
                    />
                  </View>

                  <View style={styles.sheetActions}>
                    <CobaltGradientButton
                      label="Simpan Kata Sandi"
                      iconLeft="shield-checkmark-outline"
                      onPress={() => {
                        void handleSavePassword();
                      }}
                      loading={savingPassword}
                      disabled={!canSavePassword}
                      accessibilityLabel="Simpan kata sandi baru"
                    />

                    <PressableScale
                      onPress={() => {
                        setShowPasswordForm(false);
                        setPasswordError(null);
                      }}
                      disabled={savingPassword}
                      scaleTo={0.97}
                      accessibilityRole="button"
                      accessibilityLabel="Batalkan ubah kata sandi"
                      style={styles.sheetCancelBtn}
                    >
                      <Text style={styles.sheetCancelText}>Batal</Text>
                    </PressableScale>
                  </View>
                </>
              ) : (
                <View style={styles.sheetActions}>
                  <CobaltGradientButton
                    label="Ubah Kata Sandi"
                    iconLeft="key-outline"
                    onPress={() => {
                      setPasswordError(null);
                      setShowPasswordForm(true);
                    }}
                    disabled={!isOnline}
                    accessibilityLabel="Ubah kata sandi akun"
                  />

                  <PressableScale
                    onPress={() => setShowSecurityModal(false)}
                    scaleTo={0.97}
                    accessibilityRole="button"
                    accessibilityLabel="Tutup lembar keamanan"
                    style={styles.sheetCancelBtn}
                  >
                    <Text style={styles.sheetCancelText}>Tutup</Text>
                  </PressableScale>
                </View>
              )
            ) : (
              <View style={styles.sheetActions}>
                <Text style={styles.oauthHintText}>
                  Keamanan kata sandi dikelola langsung oleh penyedia akun{' '}
                  {loginSummary.methodLabel} Anda.
                </Text>
                <CobaltGradientButton
                  label="Mengerti"
                  onPress={() => setShowSecurityModal(false)}
                  accessibilityLabel="Tutup lembar keamanan"
                />
              </View>
            )}
          </AnimatedSheetContent>
        </KeyboardAvoidingView>
      </Modal>

      {/* BOTTOM SHEET 3: KONFIRMASI HAPUS AKUN */}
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
          style={styles.sheetBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={styles.sheetDismissArea}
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
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
              <View style={styles.deleteWarnBadge}>
                <Icon
                  name="warning-outline"
                  size={21}
                  color={theme.colors.danger}
                />
              </View>
              <View style={styles.sheetTitleWrap}>
                <Text
                  style={styles.deleteModalTitle}
                  accessibilityRole="header"
                >
                  {modalDeleteTitle}
                </Text>
                <Text style={styles.sheetDesc}>{modalDeleteDescription}</Text>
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
                style={styles.sheetCloseBtn}
              >
                <Icon name="close" size={20} color={theme.colors.ink} />
              </PressableScale>
            </View>

            {/* Ringkasan Dampak Permanen (Poin Singkat) */}
            <View style={styles.deleteImpactBox}>
              <Text style={styles.deleteImpactHeading}>
                Data yang akan dihapus permanen:
              </Text>
              <View style={styles.deleteImpactList}>
                {deleteImpactPoints.map((point) => (
                  <View key={point} style={styles.deleteImpactRow}>
                    <View style={styles.deleteImpactDot} />
                    <Text style={styles.deleteImpactText}>{point}</Text>
                  </View>
                ))}
              </View>
            </View>

            {deleteError ? (
              <View style={styles.sheetErrorBox} accessibilityLiveRegion="polite">
                <Icon
                  name="alert-circle"
                  size={16}
                  color={theme.colors.danger}
                />
                <Text style={styles.sheetErrorText}>{deleteError}</Text>
              </View>
            ) : null}

            <CobaltPillInput
              label="Ketik HAPUS untuk mengonfirmasi"
              iconLeft="shield-outline"
              value={confirmText}
              onChangeText={setConfirmText}
              placeholder="HAPUS"
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!deleting}
              error={Boolean(deleteError)}
              accessibilityLabel="Kolom verifikasi ketik HAPUS"
            />

            <View style={styles.sheetActions}>
              <PressableScale
                onPress={() => {
                  void handleConfirmDeleteAccount();
                }}
                disabled={!canConfirmDelete}
                scaleTo={0.965}
                accessibilityRole="button"
                accessibilityLabel="Konfirmasi hapus akun secara permanen"
                accessibilityState={{
                  disabled: !canConfirmDelete,
                  busy: deleting,
                }}
                style={[
                  styles.deleteConfirmBtn,
                  !canConfirmDelete && !deleting
                    ? styles.disabledOpacity
                    : null,
                ]}
              >
                {deleting ? (
                  <ActivityIndicator color={theme.colors.white} />
                ) : (
                  <>
                    <Icon
                      name="trash-outline"
                      size={18}
                      color={theme.colors.white}
                    />
                    <Text style={styles.deleteConfirmBtnText}>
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
                style={styles.secondaryFullPillBtn}
              >
                <Text style={styles.secondaryPillText}>Batalkan</Text>
              </PressableScale>
            </View>
          </AnimatedSheetContent>
        </KeyboardAvoidingView>
      </Modal>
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
  disabledOpacity: {
    opacity: 0.45,
  },
  scrollContent: {
    paddingBottom: theme.spacing.xxl,
  },
  bodyContent: {
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.lg,
  },
  skeletonCol: {
    flex: 1,
    gap: theme.spacing.xs + 2,
  },

  /* ---- ERROR ---- */
  errorWrap: {
    flex: 1,
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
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

  /* ---- KARTU IDENTITAS 3-KOLOM ---- */
  identityCard: {
    marginTop: -HERO_OVERLAP,
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.raised,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.soft,
  },
  avatarInitials: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 20,
    color: theme.colors.white,
  },
  identityCenter: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  displayName: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  identityEmail: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19.5,
    color: theme.colors.slateText,
  },
  rolePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 2,
  },
  rolePillText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11.5,
    color: theme.colors.primary,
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
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ---- MENU AKUN & PRIVASI ---- */
  menuSection: {
    gap: theme.spacing.sm,
  },
  sectionLabel: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11.5,
    letterSpacing: 0.8,
    color: theme.colors.slateText,
    paddingHorizontal: 6,
  },
  menuCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    overflow: 'hidden',
    ...theme.shadows.soft,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: 16,
    paddingVertical: 15,
    minHeight: 64,
  },
  menuRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSoft,
  },
  menuIconCircle: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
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
    lineHeight: 21,
    color: theme.colors.ink,
  },
  menuSubtitle: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19.5,
    color: theme.colors.slateText,
  },

  /* ---- SESSION & FOOTER ---- */
  sessionFooterSection: {
    gap: theme.spacing.lg,
    marginTop: theme.spacing.xs,
  },
  signOutPillBtn: {
    minHeight: 52,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
    ...theme.shadows.soft,
  },
  signOutText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 15.5,
    color: theme.colors.ink,
  },
  lowPriorityFooter: {
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  deleteTextTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: theme.sizes.touchMin,
    paddingHorizontal: theme.spacing.md,
  },
  deleteTextTriggerLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13.5,
    color: theme.colors.danger,
  },
  appVersionText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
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

  /* ---- BOTTOM SHEETS PUTIH ---- */
  sheetBackdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-end',
  },
  sheetDismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: theme.radii.sheet,
    borderTopRightRadius: theme.radii.sheet,
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.md,
    gap: theme.spacing.lg,
    ...theme.shadows.raised,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.border,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
  },
  sheetTitleWrap: {
    flex: 1,
    gap: 3,
  },
  sheetMixedTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 5,
  },
  sheetTitleSans: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  sheetTitleAccent: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.primary,
  },
  sheetDesc: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.slateText,
  },
  sheetCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.status.cancelled.background,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorderSoft,
    borderRadius: 14,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
  },
  sheetErrorText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    color: theme.colors.statusInk.cancelled,
  },
  charCounterText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  charCounterLimit: {
    color: theme.colors.danger,
  },
  sheetHorizontalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
  },
  sheetActionNarrow: {
    flex: 0.72,
  },
  sheetActionWide: {
    flex: 1.28,
  },
  secondaryPillBtn: {
    minHeight: 54,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
  },
  secondaryFullPillBtn: {
    minHeight: 50,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xl,
  },
  secondaryPillText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 14.5,
    color: theme.colors.ink,
  },
  sheetActions: {
    gap: theme.spacing.sm,
  },
  sheetCancelBtn: {
    minHeight: theme.sizes.touchMin,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCancelText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 14,
    color: theme.colors.slateText,
  },

  /* ---- SECURITY SHEET ---- */
  securitySummaryBox: {
    backgroundColor: theme.colors.canvas,
    borderRadius: 18,
    paddingHorizontal: 14,
  },
  securityInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingVertical: 13,
  },
  securityInfoLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12.5,
    color: theme.colors.slateText,
  },
  securityEmailCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 4,
  },
  securityInfoValue: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 13,
    color: theme.colors.ink,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.status.called.background,
    borderRadius: theme.radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  verifiedDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.status.called.text,
  },
  verifiedPillText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 11,
    color: theme.colors.statusInk.called,
  },
  securityMethodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  passwordFieldsStack: {
    gap: theme.spacing.md,
  },
  oauthHintText: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.slateText,
    textAlign: 'center',
  },

  /* ---- DELETE CONFIRM SHEET ---- */
  deleteWarnBadge: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.status.cancelled.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteModalTitle: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 18,
    lineHeight: 24,
    color: theme.colors.ink,
  },
  deleteImpactBox: {
    backgroundColor: theme.colors.status.cancelled.background,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorderSoft,
    borderRadius: 16,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  deleteImpactHeading: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12.5,
    color: theme.colors.statusInk.cancelled,
  },
  deleteImpactList: {
    gap: 6,
  },
  deleteImpactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteImpactDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.danger,
  },
  deleteImpactText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12.5,
    lineHeight: 17,
    color: theme.colors.ink,
  },
  deleteConfirmBtn: {
    minHeight: 54,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
  },
  deleteConfirmBtnText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.white,
  },
});
