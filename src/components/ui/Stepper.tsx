/**
 * Stepper — kontrol angka dengan tombol minus (-), tampilan nilai + satuan,
 * dan tombol plus (+) yang menulis langsung ke state string layar
 * (sehingga logika parseInt & validasi Zod yang ada tidak berubah).
 *
 * Contoh:
 *   <Stepper
 *     label="Rata-rata layanan"
 *     valueText={avgServiceMinutesText}
 *     onChangeText={setAvgServiceMinutesText}
 *     min={1}
 *     max={240}
 *     unit="menit"
 *     helper="Rentang 1–240 menit per pelanggan"
 *   />
 */
import React from 'react';
import { StyleProp, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import { colors, fonts, radii, sizes, spacing } from '@/lib/theme';
import { AnimatedPopIn, PressableScale } from './GlassMotion';
import { Icon } from './Icon';

export interface StepperProps {
  label: string;
  valueText: string;
  onChangeText: (nextText: string) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  helper?: string;
  disabled?: boolean;
  variant?: 'light' | 'glass';
  style?: StyleProp<ViewStyle>;
}

export function Stepper({
  label,
  valueText,
  onChangeText,
  min,
  max,
  step = 1,
  unit = 'menit',
  helper,
  disabled = false,
  variant = 'light',
  style,
}: StepperProps) {
  const isGlass = variant === 'glass';
  const parsed = Number.parseInt(valueText.trim(), 10);
  const current = Number.isNaN(parsed) ? min : parsed;
  const canDecrement = !disabled && current > min;
  const canIncrement = !disabled && current < max;

  const handleDecrement = () => {
    if (!canDecrement) return;
    const next = Math.max(min, Math.min(max, current - step));
    onChangeText(String(next));
  };

  const handleIncrement = () => {
    if (!canIncrement) return;
    const next = Math.max(min, Math.min(max, current + step));
    onChangeText(String(next));
  };

  const decrementIconColor = isGlass
    ? canDecrement
      ? colors.glass.textPrimary
      : colors.glass.textMuted
    : canDecrement
      ? colors.primary
      : colors.muted;

  const incrementIconColor = isGlass
    ? canIncrement
      ? colors.glass.ctaText
      : colors.glass.textMuted
    : canIncrement
      ? colors.white
      : colors.muted;

  return (
    <View style={[styles.container, style]}>
      <View style={styles.headerRow}>
        <Text style={[styles.label, isGlass ? styles.labelGlass : null]}>
          {label}
        </Text>
        {helper ? (
          <Text style={[styles.helper, isGlass ? styles.helperGlass : null]}>
            {helper}
          </Text>
        ) : null}
      </View>

      <View
        style={[styles.controlBar, isGlass ? styles.controlBarGlass : null]}
      >
        <PressableScale
          onPress={handleDecrement}
          disabled={!canDecrement}
          scaleTo={0.91}
          accessibilityRole="button"
          accessibilityLabel={`Kurangi ${label}`}
          accessibilityState={{ disabled: !canDecrement }}
          style={({ pressed }) => [
            styles.stepBtn,
            isGlass ? styles.stepBtnGlass : null,
            pressed && canDecrement
              ? isGlass
                ? styles.stepBtnGlassPressed
                : styles.stepBtnPressed
              : null,
            !canDecrement
              ? isGlass
                ? styles.stepBtnGlassDisabled
                : styles.stepBtnDisabled
              : null,
          ]}
        >
          <Icon name="remove" size={20} color={decrementIconColor} />
        </PressableScale>

        <AnimatedPopIn
          triggerKey={valueText}
          offsetY={0}
          fromScale={1.07}
          duration={150}
          style={styles.centerBox}
        >
          <TextInput
            value={valueText}
            onChangeText={(val) => onChangeText(val.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={String(max).length}
            editable={!disabled}
            selectionColor={colors.accent}
            cursorColor={isGlass ? colors.glass.textPrimary : colors.accent}
            accessibilityLabel={`${label} dalam ${unit}`}
            style={[styles.valueInput, isGlass ? styles.valueInputGlass : null]}
          />
          {unit ? (
            <Text style={[styles.unit, isGlass ? styles.unitGlass : null]}>
              {unit}
            </Text>
          ) : null}
        </AnimatedPopIn>

        <PressableScale
          onPress={handleIncrement}
          disabled={!canIncrement}
          scaleTo={0.91}
          accessibilityRole="button"
          accessibilityLabel={`Tambah ${label}`}
          accessibilityState={{ disabled: !canIncrement }}
          style={({ pressed }) => [
            styles.stepBtn,
            isGlass ? styles.stepBtnGlassPrimary : styles.stepBtnPrimary,
            pressed && canIncrement ? styles.stepBtnPrimaryPressed : null,
            !canIncrement
              ? isGlass
                ? styles.stepBtnGlassDisabled
                : styles.stepBtnDisabled
              : null,
          ]}
        >
          <Icon name="add" size={20} color={incrementIconColor} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  label: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.slateText,
    marginLeft: 4,
  },
  helper: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.slateText,
  },
  controlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.canvas,
    borderRadius: radii.pill,
    padding: 6,
    gap: spacing.sm,
  },
  stepBtn: {
    width: sizes.touchMin,
    height: sizes.touchMin,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  stepBtnPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stepBtnPressed: {
    backgroundColor: colors.primarySoft,
  },
  stepBtnPrimaryPressed: {
    opacity: 0.88,
  },
  stepBtnDisabled: {
    backgroundColor: colors.canvas,
    borderColor: colors.borderSoft,
    opacity: 0.5,
  },
  centerBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  valueInput: {
    fontFamily: fonts.sansExtraBold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.ink,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    minWidth: 44,
    paddingVertical: 0,
  },
  unit: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.slateText,
  },
  labelGlass: {
    fontFamily: fonts.sansSemiBold,
    fontWeight: undefined,
    color: colors.glass.textPrimary,
  },
  helperGlass: {
    fontFamily: fonts.sansRegular,
    fontWeight: undefined,
    color: colors.glass.textMuted,
  },
  controlBarGlass: {
    backgroundColor: colors.glass.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.glass.border,
  },
  stepBtnGlass: {
    backgroundColor: colors.glass.surfaceElevated,
    borderColor: colors.glass.border,
  },
  stepBtnGlassPrimary: {
    backgroundColor: colors.glass.ctaSurface,
    borderColor: colors.glass.ctaSurface,
  },
  stepBtnGlassPressed: {
    backgroundColor: colors.glass.surfacePressed,
  },
  stepBtnGlassDisabled: {
    backgroundColor: colors.glass.surfaceMuted,
    borderColor: colors.glass.divider,
    opacity: 0.45,
  },
  valueInputGlass: {
    fontFamily: fonts.sansExtraBold,
    fontWeight: undefined,
    color: colors.glass.textPrimary,
  },
  unitGlass: {
    fontFamily: fonts.sansMedium,
    fontWeight: undefined,
    color: colors.glass.textSecondary,
  },
});
