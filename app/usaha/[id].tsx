import React, { useEffect } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSession } from '@/hooks/useSession';
import { theme } from '@/lib/theme';

const SPLASH_3D_IMAGE = require('../../assets/images/auth-queue-3d.png');

export default function DeepLinkBusinessScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const {
    session,
    profile,
    ownerBusinessId,
    isLoading,
    setPendingBusinessId,
  } = useSession();

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const businessId = typeof id === 'string' ? id.trim() : '';

    if (!businessId) {
      if (!session) {
        router.replace('/(auth)/login');
      } else if (profile?.role === 'owner') {
        router.replace(ownerBusinessId ? '/(pemilik)' : '/(pemilik)/onboarding');
      } else {
        router.replace('/(pelanggan)');
      }
      return;
    }

    if (!session) {
      setPendingBusinessId(businessId);
      router.replace('/(auth)/login');
      return;
    }

    if (!profile) {
      return;
    }

    if (profile.role === 'customer') {
      setPendingBusinessId(null);
      router.replace({
        pathname: '/(pelanggan)/usaha/[id]',
        params: { id: businessId },
      });
      return;
    }

    if (profile.role === 'owner') {
      setPendingBusinessId(null);
      router.replace(ownerBusinessId ? '/(pemilik)' : '/(pemilik)/onboarding');
    }
  }, [
    id,
    isLoading,
    session,
    profile,
    ownerBusinessId,
    router,
    setPendingBusinessId,
  ]);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.artCircle}>
        <Image
          source={SPLASH_3D_IMAGE}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
          style={styles.artImage}
        />
      </View>

      <View style={styles.wordmarkRow}>
        <Text style={styles.wordmarkSans}>Antri</Text>
        <Text style={styles.wordmarkSerif}>Yuk.</Text>
      </View>

      <View style={styles.loaderWrap}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
        <Text style={styles.text}>Membuka halaman antrean...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  artCircle: {
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
    overflow: 'hidden',
  },
  artImage: {
    width: 132,
    height: 112,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  wordmarkSans: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 28,
    lineHeight: 34,
    color: theme.colors.ink,
    letterSpacing: -0.5,
  },
  wordmarkSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 34,
    lineHeight: 38,
    color: theme.colors.primary,
    paddingRight: 2,
  },
  loaderWrap: {
    marginTop: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  text: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13.5,
    color: theme.colors.slateText,
  },
});
