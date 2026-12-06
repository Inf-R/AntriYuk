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
  CobaltGradientButton,
  Icon,
  PressableScale,
  QrCodeView,
  useReducedMotion,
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
            styles.sheet,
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
                  color={theme.colors.primary}
                />
              </View>
              <View style={styles.headerTexts}>
                <Text style={styles.eyebrow}>QR Code Loket Antrean</Text>
                <Text style={styles.title} numberOfLines={2}>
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
                <Icon name="close" size={20} color={theme.colors.ink} />
              </PressableScale>
            </View>

            {/* Area QR dengan latar Ice Canvas + bingkai putih solid agar mudah dipindai */}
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
                  color={theme.colors.accent}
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
                  color={theme.colors.danger}
                />
                <Text style={styles.errorText}>{shareError}</Text>
              </View>
            ) : null}

            <View style={styles.actionsStack}>
              <CobaltGradientButton
                label="Bagikan Tautan Antrean"
                iconLeft="share-social-outline"
                onPress={() => {
                  void handleShareLink();
                }}
                accessibilityLabel="Bagikan tautan antrean usaha"
              />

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
  sheet: {
    maxHeight: '88%',
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: theme.radii.sheet,
    borderTopRightRadius: theme.radii.sheet,
    paddingHorizontal: theme.spacing.screen,
    paddingTop: theme.spacing.md,
    ...theme.shadows.raised,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.border,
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
    width: 48,
    height: 48,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTexts: {
    flex: 1,
    gap: 1,
  },
  eyebrow: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11.5,
    color: theme.colors.accent,
  },
  title: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: theme.colors.ink,
  },
  address: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19.5,
    color: theme.colors.slateText,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrSection: {
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.canvas,
    borderRadius: 22,
    padding: theme.spacing.lg,
  },
  qrWhiteFrame: {
    backgroundColor: theme.colors.white,
    padding: theme.spacing.md,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    ...theme.shadows.soft,
  },
  scanHint: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: theme.colors.slateText,
    textAlign: 'center',
  },
  linkBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.white,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    paddingHorizontal: theme.spacing.md + 2,
    paddingVertical: theme.spacing.sm + 2,
  },
  linkText: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
    color: theme.colors.primary,
    flex: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.status.cancelled.background,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorderSoft,
    borderRadius: theme.radii.input,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
  },
  errorText: {
    flex: 1,
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    color: theme.colors.statusInk.cancelled,
  },
  actionsStack: {
    gap: theme.spacing.xs,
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
    color: theme.colors.slateText,
  },
});
