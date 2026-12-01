/**
 * GlassMotion — primitif animasi ringan berbasis React Native Animated
 * (100% useNativeDriver: true, tanpa ketergantungan modul native tambahan)
 * dan sepenuhnya menghormati preferensi aksesibilitas Reduce Motion:
 * - PressableScale: efek tekan taktil cepat (95 ms) + lepas spring terkendali
 * - AnimatedSheetContent: transisi bottom sheet meluncur halus dari bawah
 * - AnimatedSnackbar: notifikasi mengambang naik lembut
 * - AnimatedPopIn: transisi mikro saat konten/angka/panel berpindah state
 */
import React, { ReactNode, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  GestureResponderEvent,
  Pressable,
  PressableProps,
  PressableStateCallbackType,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useReducedMotion } from './useReducedMotion';

const EXP_OUT = Easing.bezier(0.16, 1, 0.3, 1);

export interface PressableScaleProps
  extends Omit<PressableProps, 'style' | 'children'> {
  children:
    | ReactNode
    | ((state: PressableStateCallbackType) => ReactNode);
  /** Style pada elemen Pressable (padding, warna latar, radius, border). */
  style?:
    | StyleProp<ViewStyle>
    | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>);
  /** Style pada pembungkus Animated.View luar (mis. flex: 1 atau alignSelf). */
  containerStyle?: StyleProp<ViewStyle>;
  /** Skala saat ditekan. Default 0.965 (tombol/pil); gunakan 0.92 untuk tombol ikon kecil. */
  scaleTo?: number;
  /** Opasitas saat ditekan. Default 0.88. */
  pressedOpacity?: number;
}

export function PressableScale({
  children,
  style,
  containerStyle,
  scaleTo = 0.965,
  pressedOpacity = 0.88,
  disabled = false,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (disabled) {
      scale.setValue(1);
    }
  }, [disabled, scale]);

  const handlePressIn = (e: GestureResponderEvent) => {
    if (!reduceMotion && !disabled) {
      scale.stopAnimation();
      Animated.timing(scale, {
        toValue: scaleTo,
        duration: 95,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
    onPressIn?.(e);
  };

  const handlePressOut = (e: GestureResponderEvent) => {
    if (!reduceMotion) {
      scale.stopAnimation();
      Animated.spring(scale, {
        toValue: 1,
        speed: 28,
        bounciness: 5,
        useNativeDriver: true,
      }).start();
    }
    onPressOut?.(e);
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, containerStyle]}>
      <Pressable
        {...rest}
        disabled={disabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={(state) => [
          typeof style === 'function' ? style(state) : style,
          state.pressed && !disabled ? { opacity: pressedOpacity } : null,
        ]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export interface AnimatedSheetContentProps {
  children: ReactNode;
  visible?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Kontainer bottom sheet kaca yang meluncur halus naik (translateY + opacity)
 * saat modal muncul; langsung tampil stabil bila Reduce Motion aktif.
 */
export function AnimatedSheetContent({
  children,
  visible = true,
  style,
}: AnimatedSheetContentProps) {
  const reduceMotion = useReducedMotion();
  const translateY = useRef(new Animated.Value(reduceMotion ? 0 : 42)).current;
  const opacity = useRef(new Animated.Value(reduceMotion ? 1 : 0.3)).current;

  useEffect(() => {
    if (!visible) {
      return;
    }
    if (reduceMotion) {
      translateY.setValue(0);
      opacity.setValue(1);
      return;
    }
    translateY.setValue(42);
    opacity.setValue(0.3);
    const anim = Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 260,
        easing: EXP_OUT,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [opacity, reduceMotion, translateY, visible]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export interface AnimatedSnackbarProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Pembungkus snackbar mengambang yang naik lembut saat tampil.
 */
export function AnimatedSnackbar({ children, style }: AnimatedSnackbarProps) {
  const reduceMotion = useReducedMotion();
  const translateY = useRef(new Animated.Value(reduceMotion ? 0 : 18)).current;
  const scale = useRef(new Animated.Value(reduceMotion ? 1 : 0.96)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      translateY.setValue(0);
      scale.setValue(1);
      const anim = Animated.timing(opacity, {
        toValue: 1,
        duration: 130,
        useNativeDriver: true,
      });
      anim.start();
      return () => anim.stop();
    }

    const anim = Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 230,
        easing: EXP_OUT,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 230,
        easing: EXP_OUT,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [opacity, reduceMotion, scale, translateY]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export interface AnimatedPopInProps {
  children: ReactNode;
  /** Setiap perubahan nilai ini memicu transisi mikro masuk ulang. */
  triggerKey: string | number;
  offsetY?: number;
  fromScale?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Transisi mikro untuk angka hero antrean, tooltip grafik, atau pergantian
 * panel mode agar perpindahan state terasa mulus namun tetap instan.
 */
export function AnimatedPopIn({
  children,
  triggerKey,
  offsetY = 8,
  fromScale = 0.96,
  duration = 200,
  style,
}: AnimatedPopInProps) {
  const reduceMotion = useReducedMotion();
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const isFirstMount = useRef(true);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    if (reduceMotion) {
      translateY.setValue(0);
      scale.setValue(1);
      opacity.setValue(1);
      return;
    }

    translateY.setValue(offsetY);
    scale.setValue(fromScale);
    opacity.setValue(0.35);

    const anim = Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        easing: EXP_OUT,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration,
        easing: EXP_OUT,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: Math.round(duration * 0.8),
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [duration, fromScale, offsetY, opacity, reduceMotion, scale, translateY, triggerKey]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
