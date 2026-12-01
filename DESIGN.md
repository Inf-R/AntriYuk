---
name: AntriYuk
description: Sistem desain antrean digital waktu-nyata lintas peran (Pelanggan & Pemilik UMKM) berbasis Expo / React Native dengan palet Cobalt-Slate terkunci.
colors:
  # --- LOCKED BRAND PALETTE (Primary, Secondary, Core Neutrals) ---
  deep-cobalt: "#063C92"
  vivid-cobalt: "#326DDA"
  cobalt-mist: "#E4ECFB"
  charcoal-ink: "#2B2D42"
  cool-slate: "#5F6B80"
  muted-steel: "#8D99AE"
  ice-canvas: "#EDF2F4"
  pure-white: "#FFFFFF"
  # --- Supporting Borders & Translucent Surfaces ---
  border-default: "#DCE3EA"
  border-soft: "#E3E8EF"
  muted-soft: "rgba(141, 153, 174, 0.45)"
  on-ink-secondary: "rgba(237, 242, 244, 0.78)"
  on-primary-translucent: "rgba(255, 255, 255, 0.18)"
  scrim-overlay: "rgba(43, 45, 66, 0.45)"
  # --- Semantic Status Tokens ---
  status-called: "#059669"
  status-called-ink: "#047857"
  status-called-bg: "#ECFDF5"
  status-approaching: "#D97706"
  status-approaching-ink: "#92400E"
  status-approaching-bg: "#FEF3C7"
  status-danger: "#DC2626"
  status-danger-ink: "#B91C1C"
  status-danger-bg: "#FEE2E2"
  status-border-info: "rgba(50, 109, 218, 0.18)"
  status-border-warning: "rgba(217, 119, 6, 0.22)"
  status-border-success: "rgba(5, 150, 105, 0.2)"
  status-border-danger: "rgba(220, 38, 38, 0.2)"
  danger-border-soft: "rgba(220, 38, 38, 0.22)"
typography:
  display-hero:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "72px"
    fontWeight: 800
    lineHeight: 1.11
    letterSpacing: "-1px"
    fontFeature: "tnum"
  display:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "56px"
    fontWeight: 800
    lineHeight: 1.14
    letterSpacing: "-0.5px"
    fontFeature: "tnum"
  stat:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "32px"
    fontWeight: 800
    lineHeight: 1.19
    letterSpacing: "0px"
    fontFeature: "tnum"
  title:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.31
    letterSpacing: "-0.2px"
  heading:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0px"
  subtitle:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.39
    letterSpacing: "0px"
  body-lg:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0px"
  body-lg-strong:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0px"
  body:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: "0px"
  body-bold:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.43
    letterSpacing: "0px"
  label:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.38
    letterSpacing: "0px"
  caption:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.42
    letterSpacing: "0px"
  caption-strong:
    fontFamily: "Roboto, System, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.42
    letterSpacing: "0px"
rounded:
  sm: "8px"
  button: "14px"
  input: "14px"
  tile: "16px"
  card: "20px"
  sheet: "28px"
  pill: "999px"
spacing:
  xxs: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  screen: "20px"
  xl: "24px"
  xxl: "32px"
  xxxl: "40px"
  huge: "56px"
components:
  button-primary:
    backgroundColor: "{colors.deep-cobalt}"
    textColor: "{colors.pure-white}"
    typography: "{typography.body-lg-strong}"
    rounded: "{rounded.button}"
    padding: "8px 20px"
    height: "50px"
  button-accent:
    backgroundColor: "{colors.vivid-cobalt}"
    textColor: "{colors.pure-white}"
    typography: "{typography.body-lg-strong}"
    rounded: "{rounded.button}"
    padding: "8px 20px"
    height: "50px"
  button-secondary:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.deep-cobalt}"
    typography: "{typography.body-lg-strong}"
    rounded: "{rounded.button}"
    padding: "8px 20px"
    height: "50px"
  button-danger-outline:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.status-danger}"
    typography: "{typography.body-lg-strong}"
    rounded: "{rounded.button}"
    padding: "8px 20px"
    height: "50px"
  card-default:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.card}"
    padding: "20px"
  card-dark:
    backgroundColor: "{colors.charcoal-ink}"
    textColor: "{colors.ice-canvas}"
    rounded: "{rounded.card}"
    padding: "20px"
  input-default:
    backgroundColor: "{colors.ice-canvas}"
    textColor: "{colors.charcoal-ink}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.input}"
    padding: "0px 14px"
    height: "52px"
  input-focused:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.charcoal-ink}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.input}"
    padding: "0px 14px"
    height: "52px"
  chip-active:
    backgroundColor: "{colors.vivid-cobalt}"
    textColor: "{colors.pure-white}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0px 16px"
    height: "40px"
  chip-inactive:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.charcoal-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0px 16px"
    height: "40px"
  ticket-banner:
    backgroundColor: "{colors.deep-cobalt}"
    textColor: "{colors.pure-white}"
    typography: "{typography.display-hero}"
    rounded: "{rounded.tile}"
    padding: "24px 16px"
  bottom-tab-bar:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.deep-cobalt}"
    typography: "{typography.caption-strong}"
    rounded: "{rounded.card}"
    padding: "4px 8px"
    height: "64px"
---

# Design System: AntriYuk

## Overview

**Creative North Star: "The Civic Counter — Crisp, Calm Queue Clarity"**

AntriYuk is a real-time digital queue mobile application built with React Native and Expo Router for two distinct daily operators: customers waiting remotely for clinics, barbershops, workshops, or eateries, and UMKM business owners running live service counters. Its visual language operates in **Operate** mode: immediate number legibility from arm's length, unmistakable queue status at a glance, and calm structural order that replaces crowded waiting rooms with dependable digital cadence.

The surface architecture pairs a cool, low-glare ice-tinted canvas (`#EDF2F4`) with crisp pure-white elevated cards (`#FFFFFF`) and high-authority Cobalt blue accents (`#063C92` and `#326DDA`). On the owner's live counter console, a solid Charcoal Ink (`#2B2D42`) command header anchors operational focus without shifting the entire application into dark mode. Every component is engineered around Android/iOS native ergonomics: generous `>= 48dp` touch targets, `tabular-nums` alignment on live queue counters, WCAG AA text contrast (`>= 4.5:1`), and clean geometric vector iconography without decorative clutter or raw emojis.

**Key Characteristics:**
- **Locked Brand Identity:** Deep Cobalt (`#063C92`), Vivid Cobalt (`#326DDA`), Charcoal Ink (`#2B2D42`), and Ice Canvas (`#EDF2F4`) form the non-negotiable visual signature across both customer and owner surfaces.
- **Number-First Hierarchy:** Live queue numbers command the screen at `56px–72px` ExtraBold tabular figures so users read their turn in under a second.
- **Icon + Text Semantic Pairing:** Every queue state combines a recognizable vector icon (`Ionicons` / `MaterialCommunityIcons`), tinted badge surface, and high-contrast label — never relying on color alone.
- **Ergonomic Field Readiness:** Minimum `48dp` hit targets, `minHeight` containers resilient to 130% system font scaling, and `reduce-motion`-aware micro-interactions (`150ms–250ms`).

## Colors

> **STATUS PALET BRAND: LOCKED**
> Palet warna inti AntriYuk di bawah ini **DIKUNCI (LOCKED)** sebagai identitas merek yang permanen. Warna utama (`Deep Cobalt`, `Vivid Cobalt`, `Cobalt Mist`, `Charcoal Ink`, `Cool Slate`, `Muted Steel`, `Ice Canvas`, `Pure White`) **tidak boleh diganti** warna dasarnya pada proses redesign layar mana pun. Redesign hanya diperbolehkan mengatur ulang **proporsi pemakaian** antar-warna terkunci atau menambahkan **sedikit tint/shade turunan** secara selektif bila benar-benar dibutuhkan untuk memenuhi rasio kontras aksesibilitas WCAG AA (`>= 4.5:1`).

A disciplined cool-neutral and dual-cobalt palette anchored in `src/lib/theme.ts`, pairing deep institutional blue authority with crisp slate readability and high-contrast semantic status ink.

### Primary *(LOCKED)*
- **Deep Cobalt** (`#063C92`, token `colors.primary` / `colors.primaryDark`): Primary brand anchor. Reserved for the single highest-priority call-to-action per screen, hero queue numbers (`displayHero`, `display`), the `TicketCard` number banner, active bottom tab icons/labels, and highlighted chart bars.
- **Cobalt Mist** (`#E4ECFB`, token `colors.primarySoft`): Soft cobalt tint derived from the brand hue. Used for category icon tiles (`CategoryTile`), active bottom-tab icon pills, info `Banner` backgrounds, `ListRow` icon badges, `Timeline` pulse halo, and defer-quota pills.

### Secondary *(LOCKED)*
- **Vivid Cobalt** (`#326DDA`, token `colors.accent`): Interactive and progress accent (also used as Android adaptive icon, splash screen background in `app.json`, and notification LED `lightColor`). Applied to selected filter `Chip` fills, active `Input` focus borders (`2px`), `Timeline` completed/active nodes and connectors, metric icons, secondary filled `StatTile` blocks, and active tab top indicators.

### Neutral *(LOCKED)*
- **Charcoal Ink** (`#2B2D42`, token `colors.ink` / `colors.textPrimary`): Primary typographic ink for headings, card titles, body copy, and KPI figures; also serves as the solid dark header surface on the Owner Queue Dashboard (`app/(pemilik)/index.tsx`) and `Card` `dark` variant, and the shadow tint base.
- **Cool Slate** (`#5F6B80`, token `colors.slateText` / `colors.textMuted` / `colors.textSecondary`): Secondary text, field labels, helper captions, inactive tab labels, and subtle metadata. Specifically calibrated to guarantee `>= 4.5:1` WCAG AA contrast on both `Pure White` and `Ice Canvas`.
- **Muted Steel** (`#8D99AE`, token `colors.muted`): Strictly non-text chrome — inactive icons, chevrons, placeholders, upcoming timeline rings, and divider accents. Paired with **Muted Soft** (`rgba(141, 153, 174, 0.45)`, `colors.mutedSoft`) for inactive chip borders.
- **Ice Canvas** (`#EDF2F4`, token `colors.canvas` / `colors.background` / `colors.onInk`): Default full-screen background across all routes, resting `Input` and `OtpInput` field fills, neutral `StatTile` tiles, ticket perforation notch cutouts, and primary text color rendered atop `Charcoal Ink` dark blocks (never pure `#FFFFFF` on dark ink).
- **Pure White** (`#FFFFFF`, token `colors.white` / `colors.surface` / `colors.onPrimary`): Primary card container surface, focused input background, bottom tab bar, sticky footer bar, and foreground text/icons placed exclusively on `Deep Cobalt` or `Vivid Cobalt`.
- **Structural Borders & Overlays**: **Border Default** (`#DCE3EA`, `colors.border`) for hairline list dividers and ticket perforation dashes; **Border Soft** (`#E3E8EF`, `colors.borderSoft`) for top edges on `BottomTabs` and sticky footers; **On Ink Secondary** (`rgba(237, 242, 244, 0.78)`) for secondary copy over `Charcoal Ink`; **On Primary Translucent** (`rgba(255, 255, 255, 0.18)`) for translucent icon containers over cobalt tiles; **Scrim Overlay** (`rgba(43, 45, 66, 0.45)`) for modal backdrops.

### Semantic Status
- **Called / Open / Success**: Accent & icon `#059669` (`status.called.text`), accessible small text `#047857` (`statusInk.called`), tint surface `#ECFDF5` (`status.called.background`), subtle border `rgba(5, 150, 105, 0.2)`. Used for "Buka", "Dipanggil", and positive confirmation banners.
- **Approaching / Warning**: Accent & icon `#D97706` (`status.approaching.text`), accessible small text `#92400E` (`statusInk.approaching`), tint surface `#FEF3C7` (`status.approaching.background`), subtle border `rgba(217, 119, 6, 0.22)`. Used for "Hampir giliran" (`ahead <= 2`) and offline/caution banners.
- **Cancelled / No-Show / Danger**: Accent, icon & outline `#DC2626` (`danger` / `status.cancelled.text`), accessible small text `#B91C1C` (`statusInk.cancelled`), tint surface `#FEE2E2` (`status.cancelled.background`), subtle borders `rgba(220, 38, 38, 0.2)` / `rgba(220, 38, 38, 0.22)`. Used for destructive actions ("Hapus Akun", "Batalkan tiket", "Tidak hadir") and validation errors.
- **Waiting / Closed / Expired**: Neutral icon `#8D99AE` (`status.waiting.text`), accessible small text `#5F6B80` (`slateText`), surface `#EDF2F4` (`canvas`).

### Named Rules
- **The Locked Brand Palette Rule.** Never replace the core hex values of `Deep Cobalt` (`#063C92`), `Vivid Cobalt` (`#326DDA`), `Cobalt Mist` (`#E4ECFB`), `Charcoal Ink` (`#2B2D42`), `Cool Slate` (`#5F6B80`), `Muted Steel` (`#8D99AE`), `Ice Canvas` (`#EDF2F4`), or `Pure White` (`#FFFFFF`). Redesigns may rebalance surface ratios and introduce minor accessibility-driven tints/shades only when contrast requires it.
- **The White-On-Brand-Only Rule.** Pure white (`#FFFFFF`) text is permitted exclusively over `Deep Cobalt` (`#063C92`) or `Vivid Cobalt` (`#326DDA`). Text over `Charcoal Ink` (`#2B2D42`) uses `Ice Canvas` (`#EDF2F4`) and `On Ink Secondary` (`rgba(237, 242, 244, 0.78)`) to avoid harsh halation.
- **The Accessible Slate Rule.** Never render small body, label, or status text (`<= 14px`) in `Muted Steel` (`#8D99AE`) or raw warning amber (`#D97706`). Always pair small text with `Cool Slate` (`#5F6B80`) or the darker `statusInk` tokens (`#047857`, `#92400E`, `#B91C1C`) to hold WCAG AA `>= 4.5:1`.

## Typography

**Display / Editorial Accent Font:** `Instrument Serif` (`InstrumentSerif_400Regular`, `InstrumentSerif_400Regular_Italic`) — used selectively for store names and editorial hero accents on glass surfaces.
**Primary UI & Numeric Font:** `Plus Jakarta Sans` (`PlusJakartaSans_400Regular` .. `PlusJakartaSans_800ExtraBold`) on redesigned surfaces, with platform fallback `Roboto` (Android) / `System` (iOS) on legacy tokens.
**Numeric Treatment:** `fontVariant: ['tabular-nums']` applied to all queue numbers, KPI counters, OTP digits, and chart axis labels.

**Character:** Editorial warmth meets modern Indonesian craft (`Plus Jakarta Sans` by Tokotype paired with `Instrument Serif` Italic). Weight jumps (`800` for numbers, `700` for actions/headers, `500–600` for labels) deliver sharp hierarchy on both light canvas and dark frosted glass; on Android, explicit weighted family names omit redundant `fontWeight`/`fontStyle` props so custom faces render reliably.

### Hierarchy
- **Display Hero** (`800`, `72px`, `line-height: 80px`, `letter-spacing: -1px`, `tabular-nums`): Primary active queue ticket number inside `TicketCard` and Owner Hero Card.
- **Display** (`800`, `56px`, `line-height: 64px`, `letter-spacing: -0.5px`, `tabular-nums`; legacy alias `displayTicket` at `700`, `56px`): Secondary hero counters and large numeric readouts.
- **Stat** (`800`, `32px`, `line-height: 38px`, `tabular-nums`; rendered `28px`/`34px` inside compact `StatTile`): Daily KPI counters on Owner Summary and queue metrics.
- **Title** (`700`, `26px`, `line-height: 34px`, `letter-spacing: -0.2px`): Primary left-aligned screen headers and auth hero headlines.
- **Heading** (`600`, `20px`, `line-height: 28px`; `700` when centered in `ScreenHeader`): Top navigation titles and major card headers.
- **Subtitle** (`600`, `18px`, `line-height: 25px`): Section titles (`SectionTitle`), business names, and key card subheaders.
- **Body Large & Strong** (`400` / `600`, `15px`, `line-height: 21px`): Primary UI body copy, input text, button labels (`16px` on `l`, `17px` bold on `xl`), and `ListRow` titles.
- **Body & Body Bold** (`400` / `600`, `14px`, `line-height: 20px`): Standard card descriptions, banner messages, and compact metadata values.
- **Label** (`600`, `13px`, `line-height: 18px`): Form field labels, `StatTile` labels, `StatusPill` medium text, and `Chip` labels (`14px`).
- **Caption & Caption Strong** (`400` / `600`, `12px`, `line-height: 17px`): Timestamps, helper/error text, uppercase eyebrow tags (`letter-spacing: 0.6px`), and bottom-tab labels (`12px`/`16px`).

### Named Rules
- **The Tabular Counter Rule.** Every live queue number, countdown, KPI figure, OTP digit, and bar chart numeral must enable `tabular-nums` (`font-feature-settings: "tnum"`) so real-time updates never jitter horizontally.
- **The 130% Font-Scale Rule.** Large display numerals must set `adjustsFontSizeToFit` with `numberOfLines={1}`, and interactive rows/cards must use `minHeight` rather than fixed `height` so Android 130% system font scaling never clips text.

## Layout

AntriYuk is a portrait-locked mobile application (`orientation: "portrait"` in `app.json`) built around a strict **4dp spatial grid** (`xxs: 2`, `xs: 4`, `sm: 8`, `md: 12`, `lg: 16`, `screen: 20`, `xl: 24`, `xxl: 32`, `xxxl: 40`, `huge: 56`).

- **Screen Frame (`Screen`):** Every route sits inside a `SafeAreaView` (default edges `top`, `left`, `right`, delegating bottom insets to `BottomTabs` or sticky `footer`) on an `Ice Canvas` (`#EDF2F4`) backdrop with `20px` horizontal padding (`spacing.screen`), `8px` top breathing room, and `32px` bottom scroll clearance.
- **Sticky Action Footer:** Forms and high-commitment confirmation screens anchor primary actions in a docked `Pure White` footer bar (`20px` top corners, `1px` `borderSoft` top stroke, `soft` shadow) that rides above the keyboard via `KeyboardAvoidingView`.
- **Two-Column KPI & Action Grids:** Dense operational metrics (`StatTile`) and quick actions pair in equal-width 2-column flex rows with `12px` (`spacing.md`) gaps; three-column ticket metrics inside `TicketCard` separate equal `flex: 1` columns with `1px` `borderSoft` vertical hairlines.
- **Touch Target Floor:** All tappable controls enforce a minimum `48dp` target (`sizes.touchMin: 48`), either directly (`IconButton` `48x48`, `Button` `50–60px`, `Input` `52px`, `ListRow` `56px`) or via `hitSlop` (e.g., `40px` `Chip` expanded by `4dp` vertically to `48dp`).

## Elevation & Depth

AntriYuk uses a **hybrid tonal-layering + ink-tinted ambient shadow** model. Base separation is established by contrasting `Pure White` (`#FFFFFF`) cards against the cool `Ice Canvas` (`#EDF2F4`) background; elevation adds a whisper-soft shadow tinted with `Charcoal Ink` (`#2B2D42`) rather than harsh black (`#000000`).

### Shadow Vocabulary
- **Flat / None** (`elevation: 0`, `shadowOpacity: 0`): Used for `Card` `tint` variant, `StatTile` `neutral`/`tint`/`filled*` variants, inline `Banner` alerts, and resting `Input` fields.
- **Soft** (`shadowColor: #2B2D42`, `shadowOpacity: 0.06`, `shadowRadius: 12`, `offset: 0 4`, `elevation: 2`; CSS approx `0 4px 12px rgba(43, 45, 66, 0.06)`): Standard resting lift for `Card` `default`/`dark`, `TicketCard`, `Timeline`, `StatTile` `card`, `IconButton`, `BottomTabs`, and sticky footers.
- **Raised** (`shadowColor: #2B2D42`, `shadowOpacity: 0.10`, `shadowRadius: 16`, `offset: 0 6`, `elevation: 4`; CSS approx `0 6px 16px rgba(43, 45, 66, 0.10)`): Reserved for floating overlays, modals (`BusinessQrModal`, `PushPermissionModal`), and elevated foreground callouts.
- **Filled Brand Button Glow** (`shadowColor: #063C92`, `shadowOpacity: 0.16`, `shadowRadius: 10`, `offset: 0 4`, `elevation: 2`; CSS approx `0 4px 10px rgba(6, 60, 146, 0.16)`): Applied exclusively to enabled `primary` and `accent` filled `Button` variants; stripped completely when disabled.

### Named Rules
- **The Ink-Tinted Shadow Rule.** Shadows are always tinted with `Charcoal Ink` (`#2B2D42`) — or `Deep Cobalt` (`#063C92`) on filled brand buttons — and kept below `0.16` opacity so white cards feel crisp and airy on `Ice Canvas`, never muddy.

## Shapes

The form language is **friendly, precision-rounded civic geometry**: large soft corners on outer containers stepping down harmoniously for nested elements to preserve concentric visual rhythm.

- **Cards & Docked Bars (`20px`, `radii.card`):** Applied to all `Card` containers, `TicketCard`, `Timeline`, and the top corners of `BottomTabs` and sticky `Screen` footers.
- **Nested Tiles & Banners (`16px`, `radii.tile`):** Used for inner surfaces nested inside cards (`TicketCard` cobalt banner, `StatTile`, `Banner`, `CategoryTile` at `56px`).
- **Interactive Controls (`14px`, `radii.button` / `radii.input`):** Consistent squircle-adjacent rounding across `Button`, `Input`, `OtpInput` boxes, and `TicketCard` metadata boxes.
- **Bottom Sheets & Modals (`28px`, `radii.sheet`):** Generous curvature for modal sheets (`BusinessQrModal`, `PushPermissionModal`).
- **Capsules & Badges (`999px`, `radii.pill` / `radii.chip`):** Full pill geometry for `Chip`, `StatusPill`, `IconButton`, `BottomTabs` active icon pill, `ListRow` icon badges, and `StatTile` icon badges.
- **Signature Ticket Perforation:** `TicketCard` slices its white surface with opposing `22px` circular notches in `Ice Canvas` (`#EDF2F4`) connected by 18 horizontal `7x2px` dashed segments in `Border Default` (`#DCE3EA`), invoking a physical counter ticket without skeumorphic clutter.

## Components

Every interactive component in `src/components/ui/` follows a **tactile and confident** micro-interaction standard: `150ms` `Easing.out(Easing.quad)` press scale to `0.98` (`motion.pressScale`) paired with subtle opacity feedback, automatically bypassed when OS `reduceMotion` is enabled.

### Buttons
- **Shape:** Generously rounded control (`14px` radius), `1.5px` stroke width, full-width by default (`alignSelf: 'stretch'`) with optional inline mode and left/right `Ionicons`.
- **Sizes:** `m` (`50px` min-height, `20px` horizontal padding), `l` (`56px`, `24px` padding), `xl` (`60px`, `24px` padding, `17px` bold — used for primary counter actions like "Panggil Berikutnya").
- **Primary:** `Deep Cobalt` (`#063C92`) fill + border, `Pure White` (`#FFFFFF`) label & spinner, cobalt glow shadow.
- **Accent:** `Vivid Cobalt` (`#326DDA`) fill + border, `Pure White` label, cobalt glow shadow.
- **Secondary / Danger / Ghost:** `secondary` uses `Pure White` fill + `Deep Cobalt` border/text; `dangerOutline` uses `Pure White` fill + `#DC2626` border/text; `dangerGhost` and `ghost` use transparent fill/border with `#DC2626` or `#063C92` text respectively.
- **Press / Disabled:** Scales to `0.98` with `0.92` opacity on press; disabled drops to `0.45` opacity with shadows removed.

### Chips
- **Style:** Full pill (`999px`), `40px` visual height expanded via `4dp` vertical `hitSlop` to meet the `48dp` touch floor, `16px` horizontal padding, optional `CategoryIcon` (`17px`) or `Ionicons` (`16px`).
- **States:** Active uses `Vivid Cobalt` (`#326DDA`) fill & border with `Pure White` icon/text; inactive uses `Pure White` fill, `Muted Soft` (`rgba(141, 153, 174, 0.45)`) `1px` border, `Vivid Cobalt` icon, and `Charcoal Ink` label.

### Cards / Containers
- **Corner Style:** Soft rounded container (`20px` radius).
- **Variants:** `default` (`Pure White` + `soft` shadow), `tint` (`Ice Canvas`, flat/no shadow), `dark` (`Charcoal Ink` `#2B2D42` + `soft` shadow).
- **Internal Padding:** `lg` (`20px`, default), `md` (`16px`), or `none` (`0px`). Interactive cards (`onPress`) inherit `0.98` scale press feedback.

### Inputs / Fields
- **Style:** `52px` min-height, `14px` radius, `2px` border width, resting fill on `Ice Canvas` (`#EDF2F4`) with transparent border, optional left icon (`20px` `Muted Steel`) and `44x44` secure password visibility toggle.
- **Focus:** Background lifts to `Pure White` (`#FFFFFF`), border shifts to `2px` `Vivid Cobalt` (`#326DDA`), left icon turns `Vivid Cobalt`.
- **Error / Disabled:** Error applies `#DC2626` border plus inline icon + `#B91C1C` (`statusInk.cancelled`) caption with `accessibilityLiveRegion="polite"`; disabled dims to `0.6` opacity.
- **OTP Input (`OtpInput`):** Six `58px`-tall visual boxes (`maxWidth: 52px`, `14px` radius) backed by a single transparent `TextInput` supporting SMS one-time-code paste; digits render at `24px` bold tabular `Deep Cobalt` with a `2x24px` `Vivid Cobalt` caret.

### Navigation
- **Bottom Tab Bar (`BottomTabs`):** `Pure White` docked bar with `20px` top-left/top-right radius, `1px` `borderSoft` top stroke, `soft` shadow, and dynamic safe-area bottom inset. Houses 4 tabs for Customer (`Beranda`, `Antrean`, `Riwayat`, `Profil`) and 4 tabs for Owner (`Antrean`, `Ringkasan`, `Pengaturan`, `Profil`), auto-hiding on detail/onboarding routes (`usaha/[id]`, `onboarding`).
- **Active vs. Inactive Tabs:** Active item displays a `24x3px` `Vivid Cobalt` top indicator bar, a `48x30px` `Cobalt Mist` (`#E4ECFB`) pill behind the `Deep Cobalt` filled icon, and `12px` bold `Deep Cobalt` label. Inactive item uses outline icon in `Muted Steel` and `500` weight `Cool Slate` label.
- **Screen Header (`ScreenHeader`):** Centered (`20px` bold) or left-aligned (`26px` bold) title with optional uppercase eyebrow, `48x48` circular `Pure White` `IconButton` back control (`soft` shadow, `Cobalt Mist` press fill), and right action slot.

### Signature Components
- **TicketCard:** The centerpiece of Customer Queue tracking. Pairs a business header (`44x44` `Cobalt Mist` storefront tile + `StatusPill`), a full-bleed `Deep Cobalt` (`#063C92`) banner displaying the `72px` ExtraBold `Pure White` ticket number, a `22px` notched dashed ticket perforation, a 3-column tabular metrics strip (`Di depan Anda`, `Estimasi`, `Sedang dilayani`), and an `Ice Canvas` update-time + defer-quota pill bar.
- **StatusPill:** Compact capsule (`999px`) pairing a `12–14px` vector icon with accessible `statusInk` text across 9 queue states (`open`, `closed`, `waiting`, `almost`, `called`, `done`, `cancelled`, `no_show`, `expired`).
- **Timeline:** Vertical 4-stage progress card (`Nomor diambil` → `Menunggu` → `Hampir giliran` → `Dipanggil`) with `26px` nodes (`Vivid Cobalt` checkmark for done, pulsing `Cobalt Mist` halo for current, `2px` `Muted Steel` ring for upcoming) and `2px` vertical rail connectors.
- **StatTile & BarChart:** `StatTile` pairs a `40px` circular status-tinted icon badge with a `28px` ExtraBold tabular figure across 5 surface variants (`filledPrimary`, `filledAccent`, `tint`, `neutral`, `card`). `BarChart` renders pure-`View` rounded vertical bars (`6px` top radius) in `Deep Cobalt` (peak/highlight), `Vivid Cobalt` (active), and `Border Default` (zero) with tabular labels.
- **CategoryTile & GeoIllustration:** `CategoryTile` frames 5 verified `MaterialCommunityIcons` business categories inside a `56x56` `Cobalt Mist` (`16px` radius) tile. `GeoIllustration` constructs pure-`View` geometric spot illustrations (`hero`, `empty`, `success`) exclusively from the locked palette with zero external image assets.
- **GlassPanel & GlassTabBar (Owner Glass Counter):** Dark frosted glass surfaces built strictly from translucent tints/shades of the 8 locked colors over a `Charcoal Ink` (`#2B2D42` / `#1E2030`) backdrop with soft `Deep Cobalt` (`#063C92`) & `Vivid Cobalt` (`#326DDA`) ambient orbs. Uses `expo-blur` (`BlurView` + `BlurTargetView`, `dimezisBlurViewSdk31Plus`) on Android 12+/iOS/Web with graceful translucent fallback on older devices and opaque `#353852` fallback when OS Reduce Transparency is active. `GlassTabBar` renders a floating dark-glass capsule with a `Pure White` active indicator circle and `Deep Cobalt` active icon.

## Do's and Don'ts

### Do:
- **Do** preserve all 8 core brand hex values (`#063C92`, `#326DDA`, `#E4ECFB`, `#2B2D42`, `#5F6B80`, `#8D99AE`, `#EDF2F4`, `#FFFFFF`) as LOCKED tokens in every redesign; adjust only proportions or subtle contrast-driven tints/shades when needed.
- **Do** apply `fontVariant: ['tabular-nums']` and `adjustsFontSizeToFit` on every live queue number, counter, and KPI metric.
- **Do** enforce a `>= 48dp` touch target (`minHeight` or `hitSlop`) on all buttons, chips, icon buttons, and list rows.
- **Do** pair every status indicator with both a vector icon (`Ionicons` / `MaterialCommunityIcons`) and high-contrast `statusInk` text (`>= 4.5:1`).
- **Do** honor OS reduced-motion preferences via `useReducedMotion()` on every press-scale, fade-in, pulse, and skeleton animation.
- **Do** use `minHeight` instead of fixed `height` on cards, buttons, and metric strips so 130% system font scaling never clips labels.

### Don't:
- **Don't** substitute or rebrand the primary Cobalt (`#063C92` / `#326DDA`) or Charcoal Ink (`#2B2D42`) brand colors with unrelated hues (such as purple, teal, or warm orange) as primary accents.
- **Don't** place pure `#FFFFFF` text on `Ice Canvas`, `Cobalt Mist`, `Status` tint backgrounds, or `Charcoal Ink` dark headers (use `Ice Canvas` `#EDF2F4` on `Charcoal Ink`).
- **Don't** use `Muted Steel` (`#8D99AE`) or raw warning amber (`#D97706`) for body copy, captions, or small status labels (`<= 14px`).
- **Don't** use raw Unicode emojis in UI chrome, badges, headers, or alerts — always use `Icon` (`Ionicons`) or `CategoryIcon` (`MaterialCommunityIcons`).
- **Don't** invent placeholder data elements absent from the database schema (star ratings, bookmarks, city selectors, cover photos, or fake profile menu items).
- **Don't** hardcode raw hex color literals inside screen components when an equivalent token exists in `src/lib/theme.ts`.
