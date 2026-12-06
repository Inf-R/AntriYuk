/**
 * CobaltChrome — primitif tata letak & kontrol terpadu AntriYuk bergaya
 * Curved Cobalt Hero Banner + Kanvas Terang Bersih + Input Pil & CTA Gradasi.
 *
 * Seluruh warna diturunkan ketat dari 8 warna LOCKED di theme.ts
 * (Deep Cobalt #063C92 -> Vivid Cobalt #326DDA, Pure White #FFFFFF, Ice Canvas #EDF2F4).
 */
import React, { ComponentRef, ReactNode, useId, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  UIManager,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { theme } from '@/lib/theme';
import { Icon, IconName } from './Icon';
import { PressableScale } from './GlassMotion';

function isNativeSvgAvailable(): boolean {
  if (Platform.OS === 'web') {
    return true;
  }
  if (typeof UIManager.getViewManagerConfig !== 'function') {
    return true;
  }
  return Boolean(
    UIManager.getViewManagerConfig('RNSVGSvgView') ||
      UIManager.getViewManagerConfig('RNSVGSvgViewAndroid')
  );
}

/**
 * Latar gradasi horizontal Deep Cobalt (#063C92) -> Vivid Cobalt (#326DDA)
 * berbasis react-native-svg dengan fallback aman untuk dev APK lama.
 */
export function CobaltGradientFill({ style }: { style?: StyleProp<ViewStyle> }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const svgSupported = useMemo(() => isNativeSvgAvailable(), []);
  const gradId = `cobaltGrad_${uid}`;

  if (!svgSupported) {
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.fallbackGradientBase, style]}
      >
        <View style={styles.fallbackGradientRight} />
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={theme.colors.primary} />
            <Stop offset="100%" stopColor={theme.colors.accent} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradId})`} />
      </Svg>
    </View>
  );
}

export interface CurvedCobaltHeaderProps {
  /** Label kecil di atas judul (mis. "Selamat datang kembali"). */
  eyebrow?: string;
  /** Bagian utama judul (Plus Jakarta Sans Bold). */
  title?: string;
  /** Bagian aksen penekanan berwarna lembut di sebelah title (Plus Jakarta Sans Bold). */
  titleAccent?: string;
  /** Baris keterangan ringkas di bawah judul. */
  subtitle?: string;
  /** Tombol kembali di sisi kiri atas. */
  onBack?: () => void;
  backAccessibilityLabel?: string;
  /** Slot kiri khusus (mis. avatar lingkaran / ikon kategori). */
  leftSlot?: ReactNode;
  /** Slot kanan (mis. tombol TTS, badge WIB, StatusPill, tombol profil). */
  rightSlot?: ReactNode;
  /** Konten tambahan di bagian bawah dalam banner melengkung (mis. kolom pencarian / navigator tanggal). */
  children?: ReactNode;
  /** Tambahan padding bawah saat kartu di bawah banner dibuat overlap ke atas. */
  overlapBottom?: number;
  /** Sisakan ruang aman status bar di bagian atas. Default true. */
  includeSafeTop?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Header melengkung penuh bergaya Curved Cobalt Hero untuk seluruh halaman aplikasi.
 */
export function CurvedCobaltHeader({
  eyebrow,
  title,
  titleAccent,
  subtitle,
  onBack,
  backAccessibilityLabel = 'Kembali',
  leftSlot,
  rightSlot,
  children,
  overlapBottom = 0,
  includeSafeTop = true,
  style,
}: CurvedCobaltHeaderProps) {
  const insets = useSafeAreaInsets();
  const topPadding = includeSafeTop
    ? insets.top + theme.spacing.md
    : theme.spacing.lg;
  const bottomPadding = theme.spacing.lg + 4 + overlapBottom;

  return (
    <View
      style={[
        styles.headerBanner,
        {
          paddingTop: topPadding,
          paddingBottom: bottomPadding,
        },
        style,
      ]}
    >
      <CobaltGradientFill />
      <View pointerEvents="none" style={styles.headerGlowOrb} />
      <View pointerEvents="none" style={styles.headerGlowOrbSecondary} />

      {onBack || leftSlot || title || titleAccent || rightSlot ? (
        <View style={styles.headerRow}>
          {onBack ? (
            <PressableScale
              onPress={onBack}
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel={backAccessibilityLabel}
              style={styles.backHitbox}
            >
              <View style={styles.headerIconCircle}>
                <Icon
                  name="chevron-back"
                  size={20}
                  color={theme.colors.white}
                />
              </View>
            </PressableScale>
          ) : leftSlot ? (
            <View style={styles.leftSlotWrap}>{leftSlot}</View>
          ) : null}

          <View style={styles.headerTitleCol}>
            {eyebrow ? (
              <Text style={styles.headerEyebrow} numberOfLines={1}>
                {eyebrow}
              </Text>
            ) : null}

            {title || titleAccent ? (
              title && !titleAccent ? (
                <Text
                  style={styles.headerTitleSans}
                  numberOfLines={1}
                  accessibilityRole="header"
                >
                  {title}
                </Text>
              ) : (
                <View style={styles.headerMixedTitleRow}>
                  {title ? (
                    <Text
                      style={styles.headerTitleSans}
                      numberOfLines={1}
                      accessibilityRole="header"
                    >
                      {title}
                    </Text>
                  ) : null}
                  {titleAccent ? (
                    <Text style={styles.headerTitleAccent} numberOfLines={1}>
                      {titleAccent}
                    </Text>
                  ) : null}
                </View>
              )
            ) : null}

            {subtitle ? (
              <Text style={styles.headerSubtitle} numberOfLines={2}>
                {subtitle}
              </Text>
            ) : null}
          </View>

          {rightSlot ? <View style={styles.rightSlotWrap}>{rightSlot}</View> : null}
        </View>
      ) : null}

      {children ? <View style={styles.headerChildrenWrap}>{children}</View> : null}
    </View>
  );
}

export interface CobaltPillInputProps
  extends Omit<TextInputProps, 'secureTextEntry'> {
  ref?: React.Ref<ComponentRef<typeof TextInput>>;
  label?: string;
  /** Label tambahan di sisi kanan baris label (mis. penghitung karakter "6/50"). */
  labelRight?: ReactNode;
  helper?: string;
  iconLeft?: IconName;
  secure?: boolean;
  error?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Input pil modern AntriYuk: latar Ice Canvas (#EDF2F4) saat diam,
 * berganti Pure White + border Vivid Cobalt (#326DDA) saat fokus.
 */
export function CobaltPillInput({
  ref,
  label,
  labelRight,
  helper,
  iconLeft,
  secure = false,
  error = false,
  editable = true,
  containerStyle,
  onFocus,
  onBlur,
  style,
  ...rest
}: CobaltPillInputProps) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const iconColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.accent
      : theme.colors.muted;

  return (
    <View style={[styles.fieldGroup, containerStyle]}>
      {label || labelRight ? (
        <View style={styles.fieldLabelRow}>
          {label ? <Text style={styles.fieldLabel}>{label}</Text> : <View />}
          {labelRight ?? null}
        </View>
      ) : null}

      <View
        style={[
          styles.pillShell,
          focused ? styles.pillShellFocused : null,
          error ? styles.pillShellError : null,
          !editable ? styles.pillShellDisabled : null,
        ]}
      >
        {iconLeft ? (
          <Icon name={iconLeft} size={19} color={iconColor} />
        ) : null}

        <TextInput
          ref={ref}
          {...rest}
          editable={editable}
          secureTextEntry={secure && !revealed}
          placeholderTextColor={theme.colors.muted}
          selectionColor={theme.colors.accent}
          cursorColor={theme.colors.accent}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.pillTextInput, style]}
        />

        {secure ? (
          <PressableScale
            onPress={() => setRevealed((prev) => !prev)}
            scaleTo={0.88}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={
              revealed ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
            }
            style={styles.eyeBtn}
          >
            <Icon
              name={revealed ? 'eye-outline' : 'eye-off-outline'}
              size={19}
              color={focused ? theme.colors.slateText : theme.colors.muted}
            />
          </PressableScale>
        ) : null}
      </View>

      {helper ? <Text style={styles.fieldHelper}>{helper}</Text> : null}
    </View>
  );
}

export interface CobaltGradientButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  iconLeft?: IconName;
  iconRight?: IconName;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Tombol utama pil gradasi horizontal Deep Cobalt -> Vivid Cobalt
 * dengan umpan balik tekan taktil (PressableScale).
 */
export function CobaltGradientButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  iconLeft,
  iconRight,
  accessibilityLabel,
  style,
}: CobaltGradientButtonProps) {
  const inactive = disabled || loading;

  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      scaleTo={0.968}
      pressedOpacity={0.92}
      containerStyle={style}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[
        styles.gradientCtaShell,
        disabled && !loading ? styles.gradientCtaDisabled : null,
      ]}
    >
      <CobaltGradientFill />
      <View style={styles.gradientCtaContent}>
        {loading ? (
          <ActivityIndicator
            color={theme.colors.white}
            accessibilityLabel="Memproses"
          />
        ) : (
          <>
            {iconLeft ? (
              <Icon name={iconLeft} size={19} color={theme.colors.white} />
            ) : null}
            <Text style={styles.gradientCtaLabel} numberOfLines={1}>
              {label}
            </Text>
            {iconRight ? (
              <Icon name={iconRight} size={18} color={theme.colors.white} />
            ) : null}
          </>
        )}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  fallbackGradientBase: {
    backgroundColor: theme.colors.primary,
    overflow: 'hidden',
  },
  fallbackGradientRight: {
    position: 'absolute',
    top: -40,
    right: -40,
    bottom: -40,
    width: '65%',
    borderRadius: 160,
    backgroundColor: theme.colors.accent,
    opacity: 0.55,
  },

  /* ---- CURVED COBALT HEADER ---- */
  headerBanner: {
    position: 'relative',
    overflow: 'hidden',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    paddingHorizontal: theme.spacing.screen,
    gap: theme.spacing.md,
  },
  headerGlowOrb: {
    position: 'absolute',
    top: -54,
    right: -34,
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: theme.colors.onPrimaryTranslucent,
  },
  headerGlowOrbSecondary: {
    position: 'absolute',
    bottom: -70,
    left: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    opacity: 0.45,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  backHitbox: {
    width: theme.sizes.touchMin,
    height: theme.sizes.touchMin,
    marginLeft: -6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconCircle: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.onPrimaryTranslucent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftSlotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  headerEyebrow: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.onInkSecondary,
  },
  headerMixedTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  headerTitleSans: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 23,
    lineHeight: 29,
    color: theme.colors.white,
    letterSpacing: -0.45,
  },
  headerTitleAccent: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 23,
    lineHeight: 29,
    color: theme.colors.primarySoft,
    letterSpacing: -0.45,
    flexShrink: 1,
  },
  headerSubtitle: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19.5,
    color: theme.colors.onInkSecondary,
    marginTop: 1,
  },
  rightSlotWrap: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  headerChildrenWrap: {
    width: '100%',
  },

  /* ---- COBALT PILL INPUT ---- */
  fieldGroup: {
    gap: 6,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingHorizontal: 6,
  },
  fieldLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.slateText,
  },
  pillShell: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.canvas,
    borderRadius: theme.radii.pill,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: 18,
  },
  pillShellFocused: {
    backgroundColor: theme.colors.white,
    borderColor: theme.colors.accent,
  },
  pillShellError: {
    borderColor: theme.colors.danger,
  },
  pillShellDisabled: {
    opacity: 0.6,
  },
  pillTextInput: {
    flex: 1,
    minHeight: 50,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 14,
    lineHeight: 21,
    color: theme.colors.ink,
    paddingVertical: 0,
  },
  eyeBtn: {
    width: 40,
    height: 40,
    marginRight: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldHelper: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.slateText,
    marginLeft: 8,
  },

  /* ---- COBALT GRADIENT BUTTON ---- */
  gradientCtaShell: {
    minHeight: 54,
    borderRadius: theme.radii.pill,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    ...theme.shadows.soft,
  },
  gradientCtaDisabled: {
    opacity: 0.5,
  },
  gradientCtaContent: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
  },
  gradientCtaLabel: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 15.5,
    lineHeight: 21,
    color: theme.colors.white,
  },
});
