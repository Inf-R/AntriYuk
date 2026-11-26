import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSession } from '@/hooks/useSession';
import { theme } from '@/lib/theme';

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
      <Stack.Screen options={{ headerShown: false }} />
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={styles.text}>Membuka halaman antrean...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  text: {
    ...theme.typography.bodyLg,
    color: theme.colors.slateText,
  },
});
