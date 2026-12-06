import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GlobalErrorBoundary } from '@/components/GlobalErrorBoundary';
import { PushPermissionModal } from '@/components/PushPermissionModal';
import { usePushRegistration } from '@/hooks/usePushRegistration';
import { SessionProvider, useSession } from '@/hooks/useSession';
import { initSentry } from '@/lib/sentry';
import { theme } from '@/lib/theme';

initSentry();

function NavigationGuard({ children }: { children: React.ReactNode }) {
  const {
    session,
    profile,
    ownerBusinessId,
    isLoading,
    isResettingPassword,
    pendingBusinessId,
    setPendingBusinessId,
  } = useSession();
  const {
    showBenefitPrompt,
    isRegistering,
    requestPermissionAndRegister,
    dismissBenefitPrompt,
  } = usePushRegistration();
  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const isNavigationReady = Boolean(rootNavigationState?.key);

  useEffect(() => {
    if (!isNavigationReady || isLoading || isResettingPassword) {
      return;
    }

    const segmentList: readonly string[] = segments;
    const firstSegment = segmentList[0];
    const secondSegment = segmentList[1];
    const inAuthGroup = firstSegment === '(auth)';
    const inCustomerGroup = firstSegment === '(pelanggan)';
    const inOwnerGroup = firstSegment === '(pemilik)';
    const inPrivacyPolicy = firstSegment === 'kebijakan-privasi';
    const inDeepLinkBusiness = firstSegment === 'usaha';

    if (inDeepLinkBusiness) {
      return;
    }

    // 1. Belum login -> arahkan ke /(auth)/login (izinkan tetap di (auth) atau kebijakan-privasi)
    if (!session) {
      if (!inAuthGroup && !inPrivacyPolicy) {
        router.replace('/(auth)/login');
      }
      return;
    }

    // Jika sesi ada namun profil masih dimuat
    if (!profile) {
      return;
    }

    // 2. Pelanggan -> arahkan ke /(pelanggan) atau tujuan deep link yang tertunda
    if (profile.role === 'customer') {
      if (pendingBusinessId) {
        const targetId = pendingBusinessId;
        setPendingBusinessId(null);
        router.replace({
          pathname: '/(pelanggan)/usaha/[id]',
          params: { id: targetId },
        });
        return;
      }
      if (!inCustomerGroup && !inPrivacyPolicy) {
        router.replace('/(pelanggan)');
      }
      return;
    }

    // 3. Pemilik usaha
    if (profile.role === 'owner') {
      if (pendingBusinessId) {
        setPendingBusinessId(null);
      }
      if (!ownerBusinessId) {
        // Pemilik tanpa usaha -> arahkan ke /(pemilik)/onboarding (izinkan akses profil untuk tombol Keluar)
        const onAllowedScreen =
          (inOwnerGroup &&
            (secondSegment === 'onboarding' || secondSegment === 'profil')) ||
          inPrivacyPolicy;
        if (!onAllowedScreen) {
          router.replace('/(pemilik)/onboarding');
        }
      } else {
        // Pemilik dengan usaha -> arahkan ke /(pemilik) (index)
        const onOnboarding = inOwnerGroup && secondSegment === 'onboarding';
        if ((!inOwnerGroup && !inPrivacyPolicy) || onOnboarding) {
          router.replace('/(pemilik)');
        }
      }
    }
  }, [
    session,
    profile,
    ownerBusinessId,
    isLoading,
    isResettingPassword,
    pendingBusinessId,
    setPendingBusinessId,
    isNavigationReady,
    segments,
    router,
  ]);

  const showGateLoader = isLoading || (session !== null && profile === null);

  return (
    <View style={styles.guardRoot}>
      {children}
      {showGateLoader ? (
        <View style={styles.loadingOverlay} accessibilityLabel="Memuat sesi">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Memuat sesi dan peran akun...</Text>
        </View>
      ) : null}
      <PushPermissionModal
        visible={showBenefitPrompt}
        isLoading={isRegistering}
        onConfirm={() => {
          void requestPermissionAndRegister();
        }}
        onDismiss={dismissBenefitPrompt}
      />
    </View>
  );
}

export default function RootLayout() {
  useFonts({
    InstrumentSerif_400Regular_Italic,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  // Pastikan default font Plus Jakarta Sans & font smoothing (antialiased) aktif pada Web dev/prod
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }
    const styleId = 'antriyuk-web-typography';
    if (document.getElementById(styleId)) {
      return;
    }
    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent =
      "html, body, #root { font-family: 'PlusJakartaSans_400Regular', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; } input, textarea, button, select { font-family: inherit; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }";
    document.head.appendChild(styleEl);
  }, []);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Coba ulang terbatas maksimal 2 kali dengan jeda eksponensial
            retry: 2,
            retryDelay: (attemptIndex) =>
              Math.min(1000 * 2 ** attemptIndex, 4000),
            staleTime: 1000 * 30,
          },
          mutations: {
            // Mutasi (ambil nomor, panggil, batal) tidak diulang otomatis untuk mencegah aksi ganda
            retry: 0,
          },
        },
      })
  );

  return (
    <GlobalErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <StatusBar style="dark" />
          <NavigationGuard>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: theme.colors.surface },
                headerTintColor: theme.colors.textPrimary,
                headerTitleStyle: {
                  fontFamily: theme.fonts.sansSemiBold,
                  fontSize: 18,
                },
                contentStyle: { backgroundColor: theme.colors.background },
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="(pelanggan)" options={{ headerShown: false }} />
              <Stack.Screen name="(pemilik)" options={{ headerShown: false }} />
              <Stack.Screen name="usaha/[id]" options={{ headerShown: false }} />
              <Stack.Screen
                name="kebijakan-privasi"
                options={{ title: 'Kebijakan Privasi' }}
              />
            </Stack>
          </NavigationGuard>
        </SessionProvider>
      </QueryClientProvider>
    </GlobalErrorBoundary>
  );
}

const styles = StyleSheet.create({
  guardRoot: {
    flex: 1,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  loadingText: {
    ...theme.typography.body,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.md,
  },
});
