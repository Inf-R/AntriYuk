/**
 * GlassPanel & GlassBackdropTarget — permukaan frosted glass berbasis expo-blur
 * dengan fallback aman untuk Android < 12, Development Build lama (sebelum rebuild),
 * serta pengaturan aksesibilitas Reduce Transparency.
 *
 * Seluruh warna diturunkan ketat dari 8 warna LOCKED di theme.ts.
 */
import React, {
  ComponentRef,
  ReactNode,
  RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  AccessibilityRole,
  AccessibilityState,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  UIManager,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import type { BlurTargetViewProps, BlurViewProps } from 'expo-blur';
import { colors, radii } from '@/lib/theme';
import { useReducedMotion } from './useReducedMotion';

interface ExpoBlurModuleShape {
  BlurView?: React.ComponentType<BlurViewProps>;
  BlurTargetView?: React.ComponentType<BlurTargetViewProps>;
}

let cachedBlurModule: ExpoBlurModuleShape | null | undefined;

function getExpoBlurModule(): ExpoBlurModuleShape | null {
  if (cachedBlurModule !== undefined) {
    return cachedBlurModule;
  }

  if (Platform.OS !== 'web') {
    const globalExpo = (
      globalThis as { expo?: { modules?: Record<string, unknown> } }
    ).expo;
    const hasNativeModule = Boolean(globalExpo?.modules?.ExpoBlur);
    const hasViewManager =
      typeof UIManager.getViewManagerConfig === 'function'
        ? Boolean(UIManager.getViewManagerConfig('ExpoBlurView'))
        : false;
    if (!hasNativeModule && !hasViewManager) {
      cachedBlurModule = null;
      return null;
    }
  }

  try {
    // Lazy require agar APK Development Build lama tidak crash sebelum rebuild native
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-blur') as ExpoBlurModuleShape | undefined;
    if (mod && typeof mod.BlurView !== 'undefined') {
      cachedBlurModule = mod;
      return mod;
    }
    cachedBlurModule = null;
    return null;
  } catch {
    cachedBlurModule = null;
    return null;
  }
}

/** Membaca preferensi OS Reduce Transparency (default false bila tidak didukung). */
export function useReduceTransparency(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    const checker = AccessibilityInfo.isReduceTransparencyEnabled;
    if (typeof checker === 'function') {
      checker()
        .then((val) => {
          if (active) {
            setReduced(Boolean(val));
          }
        })
        .catch(() => {
          // Abaikan pada platform yang tidak mendukung
        });
    }

    const sub = AccessibilityInfo.addEventListener?.(
      'reduceTransparencyChanged',
      (val) => setReduced(Boolean(val))
    );

    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}

export interface GlassBackdropTargetProps extends ViewProps {
  ref?: React.Ref<ComponentRef<typeof View>>;
}

/**
 * Pembungkus konten latar belakang yang akan di-blur oleh GlassPanel di Android 12+.
 * Jatuh aman ke View standar bila modul native expo-blur belum tersedia.
 */
export function GlassBackdropTarget({
  ref,
  children,
  ...rest
}: GlassBackdropTargetProps) {
  const mod = getExpoBlurModule();
  if (mod?.BlurTargetView) {
    const NativeTarget = mod.BlurTargetView;
    return (
      <NativeTarget ref={ref} {...rest}>
        {children}
      </NativeTarget>
    );
  }
  return (
    <View ref={ref} {...rest}>
      {children}
    </View>
  );
}

export interface GlassAmbientBackdropProps {
  backdropRef?: RefObject<ComponentRef<typeof View> | null>;
}

/**
 * Latar gelap Charcoal Ink (#1E2030) dengan pendar cahaya lembut Deep/Vivid Cobalt
 * sebagai sumber blur bersama untuk seluruh layar bergaya Dark Glass.
 */
export function GlassAmbientBackdrop({
  backdropRef,
}: GlassAmbientBackdropProps) {
  const webSoftFilter =
    Platform.OS === 'web'
      ? ({ filter: 'blur(52px)' } as unknown as ViewStyle)
      : undefined;

  return (
    <GlassBackdropTarget
      ref={backdropRef}
      style={styles.ambientLayer}
      pointerEvents="none"
    >
      <View style={[styles.ambientOrbContainer, webSoftFilter]}>
        <View style={styles.orbTopRightHalo} />
        <View style={styles.orbTopRightOuter} />
        <View style={styles.orbTopRightInner} />
        <View style={styles.orbMidLeftHalo} />
        <View style={styles.orbMidLeft} />
        <View style={styles.orbBottomRightOuter} />
        <View style={styles.orbBottomRightInner} />
      </View>
    </GlassBackdropTarget>
  );
}

export type GlassVariant = 'default' | 'elevated' | 'cobalt' | 'danger';

export interface GlassPanelProps {
  children: ReactNode;
  /** Ref dari GlassBackdropTarget untuk blur native di Android 12+. */
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
  /** Intensitas blur (1-100). Default 38. */
  intensity?: number;
  variant?: GlassVariant;
  radius?: number;
  padding?: number;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

const variantSurfaceMap: Record<
  GlassVariant,
  { overlay: string; fallback: string; border: string }
> = {
  default: {
    overlay: colors.glass.surface,
    fallback: colors.glass.surfaceFallback,
    border: colors.glass.border,
  },
  elevated: {
    overlay: colors.glass.surfaceElevated,
    fallback: colors.glass.surfaceFallback,
    border: colors.glass.borderHighlight,
  },
  cobalt: {
    overlay: colors.glass.statusCobaltBg,
    fallback: colors.glass.statusCobaltBg,
    border: colors.glass.statusCobaltBorder,
  },
  danger: {
    overlay: colors.glass.statusDangerBg,
    fallback: colors.glass.statusDangerBg,
    border: colors.glass.statusDangerBorder,
  },
};

export function GlassPanel({
  children,
  blurTarget,
  intensity = 38,
  variant = 'default',
  radius = radii.card + 4,
  padding = 0,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole,
  accessibilityState,
  style,
  contentStyle,
  testID,
}: GlassPanelProps) {
  const reduceTransparency = useReduceTransparency();
  const reduceMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const blurMod = getExpoBlurModule();
  const canUseRealBlur =
    !reduceTransparency &&
    Boolean(blurMod?.BlurView) &&
    (Platform.OS !== 'android' || Boolean(blurTarget));

  const tokens = variantSurfaceMap[variant];
  const surfaceBg = reduceTransparency
    ? colors.glass.surfaceSolid
    : canUseRealBlur
      ? tokens.overlay
      : tokens.fallback;

  const animatePressIn = () => {
    if (reduceMotion || disabled) return;
    scale.stopAnimation();
    Animated.timing(scale, {
      toValue: 0.968,
      duration: 95,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const animatePressOut = () => {
    if (reduceMotion) return;
    scale.stopAnimation();
    Animated.spring(scale, {
      toValue: 1,
      speed: 28,
      bounciness: 5,
      useNativeDriver: true,
    }).start();
  };

  const BlurComponent = canUseRealBlur ? blurMod?.BlurView : undefined;
  const specularInset = Math.min(24, Math.max(12, Math.round(radius * 0.7)));

  const innerContent = (
    <>
      {BlurComponent ? (
        <BlurComponent
          tint="dark"
          intensity={intensity}
          blurMethod={
            Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined
          }
          blurTarget={Platform.OS === 'android' ? blurTarget : undefined}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          pointerEvents="none"
        />
      ) : null}

      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: surfaceBg, borderRadius: radius },
        ]}
      />

      {/* Garis pantulan cahaya tipis di tepi atas panel kaca */}
      {!reduceTransparency ? (
        <View
          pointerEvents="none"
          style={[
            styles.topSpecularLine,
            { left: specularInset, right: specularInset },
          ]}
        />
      ) : null}

      <View style={[styles.content, { padding }, contentStyle]}>
        {children}
      </View>
    </>
  );

  const shellStyle: StyleProp<ViewStyle> = [
    styles.shell,
    {
      borderRadius: radius,
      borderColor: tokens.border,
    },
  ];

  if (onPress) {
    return (
      <Animated.View style={[{ transform: [{ scale }] }, style]}>
        <Pressable
          onPress={onPress}
          onPressIn={animatePressIn}
          onPressOut={animatePressOut}
          disabled={disabled}
          accessibilityRole={accessibilityRole ?? 'button'}
          accessibilityLabel={accessibilityLabel}
          accessibilityHint={accessibilityHint}
          accessibilityState={{ disabled, ...accessibilityState }}
          testID={testID}
          style={({ pressed }) => [
            shellStyle,
            pressed ? styles.pressed : null,
            disabled ? styles.disabled : null,
          ]}
        >
          {({ pressed }) => (
            <>
              {innerContent}
              {pressed && !disabled ? (
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    styles.pressSheen,
                    { borderRadius: radius },
                  ]}
                />
              ) : null}
            </>
          )}
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <View
      style={[shellStyle, style]}
      accessibilityLabel={accessibilityLabel}
      accessible={accessibilityLabel ? true : undefined}
      testID={testID}
    >
      {innerContent}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  topSpecularLine: {
    position: 'absolute',
    top: 0,
    height: 1,
    backgroundColor: colors.glass.borderHighlight,
  },
  content: {
    position: 'relative',
  },
  pressed: {
    opacity: 0.94,
  },
  pressSheen: {
    backgroundColor: colors.glass.surfacePressed,
  },
  disabled: {
    opacity: 0.45,
  },
  ambientLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.glass.backdropDeep,
    overflow: 'hidden',
  },
  ambientOrbContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  orbTopRightHalo: {
    position: 'absolute',
    top: -120,
    right: -130,
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: colors.glass.glowMist,
  },
  orbTopRightOuter: {
    position: 'absolute',
    top: -70,
    right: -80,
    width: 310,
    height: 310,
    borderRadius: 155,
    backgroundColor: colors.glass.glowPrimary,
  },
  orbTopRightInner: {
    position: 'absolute',
    top: 10,
    right: -30,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: colors.glass.glowAccent,
  },
  orbMidLeftHalo: {
    position: 'absolute',
    top: 240,
    left: -155,
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: colors.glass.glowMist,
  },
  orbMidLeft: {
    position: 'absolute',
    top: 290,
    left: -105,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: colors.glass.glowAccent,
  },
  orbBottomRightOuter: {
    position: 'absolute',
    bottom: 60,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: colors.glass.glowPrimary,
  },
  orbBottomRightInner: {
    position: 'absolute',
    bottom: 120,
    right: 10,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.glass.glowMist,
  },
});
