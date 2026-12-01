import React from 'react';
import { useRouter } from 'expo-router';
import { ProfileScreenContent } from '@/components/ProfileScreenContent';
import { useSession } from '@/hooks/useSession';

export default function ProfilPemilikScreen() {
  const router = useRouter();
  const { ownerBusinessId } = useSession();

  const handleBackFromOnboarding = !ownerBusinessId
    ? () => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(pemilik)/onboarding');
        }
      }
    : undefined;

  return (
    <ProfileScreenContent
      roleLabel="Pemilik Usaha"
      roleIcon="storefront-outline"
      fallbackInitials="PU"
      dangerTitle="Penghapusan Akun & Usaha"
      dangerDescription="Menghapus akun akan menghapus profil pemilik, data usaha Anda, seluruh sesi antrean, serta tiket terkait secara permanen."
      dangerButtonA11y="Hapus akun dan data usaha secara permanen"
      deleteTriggerLabel="Hapus Akun & Data Usaha"
      deleteImpactPoints={[
        'Profil pemilik & akses login',
        'Data usaha Anda',
        'Seluruh sesi antrean & riwayat tiket terkait',
      ]}
      modalDeleteTitle="Hapus Akun & Usaha Permanen?"
      modalDeleteDescription="Tindakan ini tidak dapat dibatalkan."
      onBack={handleBackFromOnboarding}
      backAccessibilityLabel="Kembali ke pendaftaran usaha"
      variant="glass"
      hasFloatingTabBar={Boolean(ownerBusinessId)}
    />
  );
}
