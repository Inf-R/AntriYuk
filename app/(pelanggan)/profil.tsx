import React from 'react';
import { ProfileScreenContent } from '@/components/ProfileScreenContent';

export default function ProfilPelangganScreen() {
  return (
    <ProfileScreenContent
      roleLabel="Pelanggan"
      roleIcon="person-outline"
      fallbackInitials="PL"
      dangerTitle="Zona Berbahaya"
      dangerDescription="Menghapus akun akan menghapus profil, seluruh riwayat tiket antrean, serta token notifikasi Anda secara permanen."
      dangerButtonA11y="Hapus akun secara permanen"
      deleteTriggerLabel="Hapus Akun Saya"
      deleteImpactPoints={[
        'Profil pelanggan & akses login',
        'Seluruh riwayat tiket antrean Anda',
        'Token notifikasi & cache perangkat',
      ]}
      modalDeleteTitle="Hapus Akun Permanen?"
      modalDeleteDescription="Tindakan ini tidak dapat dibatalkan. Seluruh data profil, tiket antrean, dan cache di perangkat ini akan dihapus selamanya."
    />
  );
}
