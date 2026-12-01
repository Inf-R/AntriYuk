import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { theme } from '@/lib/theme';
import type { BusinessCategory } from '@/types/database';
import {
  AnimatedSheetContent,
  CategoryIcon,
  Icon,
  PressableScale,
  QrCodeView,
  useReducedMotion,
  useReduceTransparency,
} from '@/components/ui';

export interface BusinessQrModalProps {
  visible: boolean;
  onClose: () => void;
  businessId: string;
  businessName: string;
  category: BusinessCategory;
  address: string | null;
}

export function BusinessQrModal({
  visible,
  onClose,
  businessId,
  businessName,
  category,
  address,
}: BusinessQrModalProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const reduceTransparency = useReduceTransparency();
  const [shareError, setShareError] = useState<string | null>(null);
  const deepLinkUrl = Linking.createURL(`usaha/${businessId}`, {
    scheme: 'antriyuk',
  });

  async function handleShareLink(): Promise<void> {
    setShareError(null);
    try {
      await Share.share({
        title: `Antrean ${businessName}`,
        message: `Ambil nomor antrean di ${businessName} lewat aplikasi AntriYuk:\n${deepLinkUrl}`,
        url: deepLinkUrl,
      });
    } catch {
      setShareError('Gagal membuka menu bagikan tautan di perangkat ini.');
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={styles.dismissArea}
          onPress={onClose}
          accessibilityLabel="Tutup jendela QR Code"
        />
        <AnimatedSheetContent
          visible={visible}
          style={[
            styles.glassSheet,
            reduceTransparency ? styles.glassSheetSolid : null,
            { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
          ]}
        >
          <View style={styles.sheetHandle} />

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.sheetScrollContent}
          >
            <View style={styles.headerRow}>
              <View style={styles.categoryCircle}>
                <CategoryIcon
                  category={category}
                  size={22}
                  color={theme.colors.glass.textPrimary}
                />
              </View>
              <View style={styles.headerTexts}>
                <Text style={styles.eyebrow}>QR Code Loket Antrean</Text>
                <Text style={styles.titleSerif} numberOfLines={2}>
                  {businessName}
                </Text>
                {address ? (
                  <Text style={styles.address} numberOfLines={1}>
                    {address}
                  </Text>
                ) : null}
              </View>
              <PressableScale
                onPress={onClose}
                hitSlop={8}
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="Tutup jendela QR Code"
                style={styles.closeBtn}
              >
                <Icon
                  name="close"
                  size={20}
                  color={theme.colors.glass.textPrimary}
                />
              </PressableScale>
            </View>

            {/* Bingkai putih solid khusus QR agar kamera ponsel mudah memindai */}
            <View style={styles.qrSection}>
              <View style={styles.qrWhiteFrame}>
                <QrCodeView
                  value={deepLinkUrl}
                  size={196}
                  accessibilityLabel={`Kode QR untuk membuka antrean ${businessName}`}
                />
              </View>

              <Text style={styles.scanHint}>
                Pelanggan dapat memindai QR ini atau membuka tautan berikut
                untuk langsung masuk ke halaman pengambilan nomor:
              </Text>

              <View style={styles.linkBox}>
                <Icon
                  name="link-outline"
                  size={16}
                  color={theme.colors.glass.textSecondary}
                />
                <Text style={styles.linkText} selectable>
                  {deepLinkUrl}
                </Text>
              </View>
            </View>

            {shareError ? (
              <View style={styles.errorBox} accessibilityLiveRegion="polite">
                <Icon
                  name="alert-circle"
                  size={16}
                  color={theme.colors.glass.statusDangerAccent}
                />
                <Text style={styles.errorText}>{shareError}</Text>
              </View>
            ) : null}

            <View style={styles.actionsStack}>
              <PressableScale
                onPress={() => {
                  void handleShareLink();
                }}
                scaleTo={0.965}
                pressedOpacity={0.92}
                accessibilityRole="button"
                accessibilityLabel="Bagikan tautan antrean usaha"
                style={styles.sharePillBtn}
              >
                <Icon
                  name="share-social-outline"
                  size={18}
                  color={theme.colors.glass.ctaText}
                />
                <Text style={styles.sharePillText}>Bagikan Tautan Antrean</Text>
              </PressableScale>

              <PressableScale
                onPress={onClose}
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel="Tutup jendela QR Code"
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelText}>Tutup</Text>
              </PressableScale>
            </View>
          </ScrollView>
        </AnimatedSheetContent>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  glassSheet: {
    maxHeight: '88%',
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
  glassSheetSolid: {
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
  sheetScrollContent: {
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  categoryCircle: {
    width: 46,
    height: 46,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.statusCobaltBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusCobaltBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTexts: {
    flex: 1,
    gap: 1,
  },
  eyebrow: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11,
    color: theme.colors.glass.textSecondary,
  },
  titleSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 26,
    lineHeight: 30,
    color: theme.colors.glass.textPrimary,
  },
  address: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    color: theme.colors.glass.textMuted,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrSection: {
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.glass.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    borderRadius: theme.radii.card,
    padding: theme.spacing.lg,
  },
  qrWhiteFrame: {
    backgroundColor: theme.colors.white,
    padding: theme.spacing.md,
    borderRadius: theme.radii.tile,
    ...theme.shadows.soft,
  },
  scanHint: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 12,
    lineHeight: 18,
    color: theme.colors.glass.textSecondary,
    textAlign: 'center',
  },
  linkBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs + 2,
    backgroundColor: theme.colors.glass.surface,
    borderRadius: theme.radii.sm + 2,
    borderWidth: 1,
    borderColor: theme.colors.glass.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
  },
  linkText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.glass.textPrimary,
    flex: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.glass.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.glass.statusDangerBorder,
    borderRadius: theme.radii.input,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
  },
  errorText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    color: theme.colors.glass.statusDangerText,
  },
  actionsStack: {
    gap: theme.spacing.xs,
  },
  sharePillBtn: {
    minHeight: 54,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.glass.ctaSurface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
  },
  sharePillText: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 15,
    color: theme.colors.glass.ctaText,
  },
  cancelBtn: {
    minHeight: theme.sizes.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.pill,
  },
  cancelText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 14,
    color: theme.colors.glass.textSecondary,
  },
  pressedOpacity: {
    opacity: 0.82,
  },
});
