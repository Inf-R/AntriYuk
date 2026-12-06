import { TextStyle, ViewStyle } from 'react-native';

/**
 * Sistem tipografi tunggal AntriYuk (Single Typeface):
 * - Plus Jakarta Sans (400..800): huruf default global seluruh UI, judul, angka tabular, tombol, & daftar.
 * - Instrument Serif Italic (`serifItalic`): DIKHUSUSKAN HANYA untuk bagian "Yuk." pada logo brand "AntriYuk.".
 * Catatan Android: saat memakai nama family berbobot spesifik ini, hindari menambahkan
 * `fontWeight` atau `fontStyle` agar Android tidak kembali ke font sistem.
 */
export const fonts = {
  /** KHUSUS logo brand "Yuk." pada "AntriYuk." (login & splash). Jangan dipakai di konten UI. */
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  sansRegular: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
  sansExtraBold: 'PlusJakartaSans_800ExtraBold',
} as const;

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

/**
 * Peran warna (palet inti).
 * - ink: judul, teks utama, permukaan gelap
 * - slateText: teks sekunder & label (kontras >= 4.5:1 di atas putih/canvas)
 * - muted: ikon nonaktif, garis, border, placeholder. JANGAN untuk teks kecil.
 * - canvas: latar layar, latar input, tile netral
 * - primary: tombol utama, angka hero, tab aktif, kepala kartu tiket
 * - accent: chip aktif, link, ikon aktif, progres, tile KPI sekunder
 * - white: permukaan kartu
 * - primarySoft: latar ikon & chip lembut
 * Teks putih hanya di atas primary atau accent.
 */
const palette = {
  ink: '#2B2D42',
  slateText: '#5F6B80',
  muted: '#8D99AE',
  canvas: '#EDF2F4',
  primary: '#063C92',
  accent: '#326DDA',
  white: '#FFFFFF',
  primarySoft: '#E4ECFB',
} as const;

export const colors = {
  ...palette,

  // Nama token lama (dipertahankan; nilainya diselaraskan dengan peran baru).
  primaryDark: palette.primary,
  textPrimary: palette.ink,
  /** Teks sekunder. Dulu #8D99AE; kini slateText agar kontras teks kecil cukup. */
  textMuted: palette.slateText,
  background: palette.canvas,
  surface: palette.white,
  border: '#DCE3EA',

  // Alias tambahan.
  textSecondary: palette.slateText,
  borderSoft: '#E3E8EF',
  /** Border muted lembut (chip nonaktif, garis putus timeline). */
  mutedSoft: 'rgba(141, 153, 174, 0.45)',
  onPrimary: palette.white,
  /** Teks di atas permukaan ink (blok hero gelap). Bukan putih murni. */
  onInk: palette.canvas,
  onInkSecondary: 'rgba(237, 242, 244, 0.78)',
  danger: '#DC2626',
  dangerBorderSoft: 'rgba(220, 38, 38, 0.22)',
  onPrimaryTranslucent: 'rgba(255, 255, 255, 0.18)',
  overlay: 'rgba(43, 45, 66, 0.45)',

  statusBorder: {
    info: 'rgba(50, 109, 218, 0.18)',
    warning: 'rgba(217, 119, 6, 0.22)',
    success: 'rgba(5, 150, 105, 0.2)',
    danger: 'rgba(220, 38, 38, 0.2)',
  },

  // Varian teks status yang lebih gelap untuk teks kecil (kontras >= 4.5:1).
  // Warna status di atas tetap dipakai untuk ikon dan aksen.
  statusInk: {
    called: '#047857',
    approaching: '#92400E',
    cancelled: '#B91C1C',
  },

  // Warna status: nilai lama dipertahankan.
  status: {
    waiting: {
      text: '#8D99AE',
      background: '#EDF2F4',
    },
    approaching: {
      text: '#D97706',
      background: '#FEF3C7',
    },
    called: {
      text: '#059669',
      background: '#ECFDF5',
    },
    cancelled: {
      text: '#DC2626',
      background: '#FEE2E2',
    },
  },

  /**
   * Token permukaan Glass Gelap (diturunkan ketat dari 8 warna LOCKED).
   * Mematuhi kontras WCAG AA >= 4.5:1 di atas latar Charcoal Ink (#2B2D42).
   */
  glass: {
    backdrop: palette.ink,
    backdropDeep: '#1E2030',
    surface: 'rgba(255, 255, 255, 0.08)',
    surfaceElevated: 'rgba(255, 255, 255, 0.12)',
    surfaceFallback: 'rgba(43, 45, 66, 0.80)',
    surfaceSolid: '#353852',
    surfacePressed: 'rgba(255, 255, 255, 0.17)',
    surfaceMuted: 'rgba(237, 242, 244, 0.06)',
    border: 'rgba(237, 242, 244, 0.16)',
    borderHighlight: 'rgba(255, 255, 255, 0.28)',
    divider: 'rgba(237, 242, 244, 0.11)',
    glowPrimary: 'rgba(6, 60, 146, 0.62)',
    glowAccent: 'rgba(50, 109, 218, 0.34)',
    glowMist: 'rgba(228, 236, 251, 0.10)',
    textPrimary: palette.canvas,
    textSecondary: 'rgba(237, 242, 244, 0.78)',
    textMuted: 'rgba(237, 242, 244, 0.62)',
    ctaSurface: palette.white,
    ctaText: palette.primary,
    tabBarSurface: 'rgba(30, 32, 48, 0.90)',
    tabBarBorder: 'rgba(237, 242, 244, 0.18)',
    tabActiveCircle: palette.white,
    tabActiveIcon: palette.primary,
    tabInactiveIcon: 'rgba(237, 242, 244, 0.70)',
    statusOpenBg: 'rgba(5, 150, 105, 0.22)',
    statusOpenBorder: 'rgba(52, 211, 153, 0.38)',
    statusOpenDot: '#34D399',
    statusWarningBg: 'rgba(217, 119, 6, 0.22)',
    statusWarningBorder: 'rgba(251, 191, 36, 0.38)',
    statusWarningAccent: '#FBBF24',
    statusDangerBg: 'rgba(220, 38, 38, 0.22)',
    statusDangerBorder: 'rgba(248, 113, 113, 0.42)',
    statusDangerAccent: '#F87171',
    statusDangerText: '#FEE2E2',
    statusCobaltBg: 'rgba(50, 109, 218, 0.26)',
    statusCobaltBorder: 'rgba(228, 236, 251, 0.28)',
    statusNeutralBg: 'rgba(237, 242, 244, 0.10)',
    statusNeutralBorder: 'rgba(237, 242, 244, 0.20)',
  },
} as const;

/** Jarak berbasis kelipatan 4. */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  /** Padding horizontal standar layar. */
  screen: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  huge: 56,
} as const;

export const radii = {
  sm: 8,
  /** Kartu (dulu 14). */
  card: 20,
  button: 14,
  input: 14,
  tile: 16,
  sheet: 28,
  chip: 999,
  pill: 999,
} as const;

export const sizes = {
  buttonMinHeight: 50,
  buttonLargeHeight: 56,
  buttonXLHeight: 60,
  tabBarHeight: 64,
  inputHeight: 52,
  /** Area sentuh minimum. */
  touchMin: 48,
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
  avatar: 40,
} as const;

export const shadows: Record<'none' | 'soft' | 'raised', ViewStyle> = {
  none: {
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  soft: {
    shadowColor: palette.ink,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  raised: {
    shadowColor: palette.ink,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
};

/** Durasi gerak (ms). Pakai Easing.out; hormati reduce motion. */
export const motion = {
  fast: 150,
  base: 200,
  slow: 250,
  pressScale: 0.98,
} as const;

type TypographyKey =
  // Token lama
  | 'displayTicket'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyBold'
  | 'caption'
  // Token baru
  | 'displayHero'
  | 'display'
  | 'stat'
  | 'title'
  | 'subtitle'
  | 'bodyLg'
  | 'bodyLgStrong'
  | 'label'
  | 'captionStrong';

export const typography: Record<TypographyKey, TextStyle> = {
  // ---- Skala tipografi terpadu berbasis Plus Jakarta Sans ----
  /** Nomor tiket utama (48–56px, leading-none, tabular-nums). */
  displayHero: {
    fontFamily: fonts.sansExtraBold,
    fontSize: 54,
    color: palette.primary,
    lineHeight: 56,
    letterSpacing: -1,
    fontVariant: tabular,
  },
  /** Angka besar sekunder (52px, leading-none, tabular-nums). */
  display: {
    fontFamily: fonts.sansExtraBold,
    fontSize: 52,
    color: palette.primary,
    lineHeight: 54,
    letterSpacing: -0.8,
    fontVariant: tabular,
  },
  /** Alias nomor tiket besar (52px, Bold, leading-none, tabular-nums). */
  displayTicket: {
    fontFamily: fonts.sansBold,
    fontSize: 52,
    color: colors.textPrimary,
    lineHeight: 54,
    letterSpacing: -0.8,
    fontVariant: tabular,
  },
  /** Angka ringkasan / KPI (28px, ExtraBold, tabular-nums). */
  stat: {
    fontFamily: fonts.sansExtraBold,
    fontSize: 28,
    color: palette.ink,
    lineHeight: 34,
    fontVariant: tabular,
  },
  /** Header / Greeting & Judul Halaman (22–24px, Bold, tracking-tight). */
  title: {
    fontFamily: fonts.sansBold,
    fontSize: 23,
    color: palette.ink,
    lineHeight: 29,
    letterSpacing: -0.45,
  },
  /** Heading kartu / navigasi (20px, Bold, tracking-tight). */
  heading: {
    fontFamily: fonts.sansBold,
    fontSize: 20,
    color: colors.textPrimary,
    lineHeight: 26,
    letterSpacing: -0.35,
  },
  /** Section Title (18px, SemiBold, tracking-tight). */
  subtitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 18,
    color: palette.ink,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  /** Subheading / Card Title (16px, SemiBold). */
  subheading: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 16,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  /** Card Title & Tombol CTA Utama (15–16px, SemiBold). */
  bodyLgStrong: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15.5,
    color: palette.ink,
    lineHeight: 22,
  },
  /** Body text & Input Field (14px, Regular, line-height 1.5). */
  bodyLg: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: palette.ink,
    lineHeight: 21,
  },
  /** Body standar (14px, Regular, line-height 1.5). */
  body: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 21,
  },
  /** Body penekanan (14px, SemiBold, line-height 1.5). */
  bodyBold: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 21,
  },
  /** Label input / tile (13px, SemiBold). */
  label: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: palette.slateText,
    lineHeight: 19,
  },
  /** Teks pendukung / alamat ringkas (12px, Regular, line-height 1.5). */
  caption: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 18,
  },
  /** Badge status, Label Chip, & Bottom Navigation (12px, SemiBold). */
  captionStrong: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: palette.slateText,
    lineHeight: 16,
  },
};

export const theme = {
  colors,
  fonts,
  spacing,
  radii,
  sizes,
  shadows,
  motion,
  typography,
} as const;

export type Theme = typeof theme;
