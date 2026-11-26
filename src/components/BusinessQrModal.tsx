import React, { useState } from 'react';
import { Modal, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { theme } from '@/lib/theme';
import type { BusinessCategory } from '@/types/database';
import {
  Banner,
  Button,
  Card,
  CategoryTile,
  Icon,
  QrCodeView,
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
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <ScrollView
          contentContainerStyle={styles.scrollCenter}
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.modalCard}>
            <View style={styles.headerRow}>
              <CategoryTile category={category} size={48} iconSize={24} />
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
            </View>

            <View style={styles.qrSection}>
              <QrCodeView
                value={deepLinkUrl}
                size={204}
                accessibilityLabel={`Kode QR untuk membuka antrean ${businessName}`}
              />
              <Text style={styles.scanHint}>
                Pelanggan dapat memindai QR ini atau membuka tautan berikut untuk
                langsung masuk ke halaman pengambilan nomor:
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
              <Banner
                tone="danger"
                message={shareError}
                style={styles.errorBanner}
              />
            ) : null}

            <View style={styles.actionsStack}>
              <Button
                label="Bagikan Tautan Antrean"
                variant="primary"
                iconLeft="share-social-outline"
                onPress={() => {
                  void handleShareLink();
                }}
                accessibilityLabel="Bagikan tautan antrean usaha"
              />
              <Button
                label="Tutup"
                variant="ghost"
                onPress={onClose}
                accessibilityLabel="Tutup jendela QR Code"
              />
            </View>
          </Card>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.screen,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    gap: theme.spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  headerTexts: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    ...theme.typography.captionStrong,
    color: theme.colors.accent,
  },
  title: {
    ...theme.typography.subtitle,
    fontSize: 18,
  },
  address: {
    ...theme.typography.caption,
    color: theme.colors.slateText,
  },
  qrSection: {
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.canvas,
    borderRadius: theme.radii.tile,
    padding: theme.spacing.lg,
  },
  scanHint: {
    ...theme.typography.caption,
    color: theme.colors.slateText,
    textAlign: 'center',
  },
  linkBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs + 2,
    backgroundColor: theme.colors.white,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  linkText: {
    ...theme.typography.captionStrong,
    color: theme.colors.primary,
    flex: 1,
  },
  errorBanner: {
    marginTop: -theme.spacing.xs,
  },
  actionsStack: {
    gap: theme.spacing.xs,
  },
});
