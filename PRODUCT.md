# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

1. **Pelanggan (`customer`)** — Pengguna di Indonesia yang ingin mengantre di layanan harian lokal (klinik pratama, barbershop, bengkel, warung makan, dan usaha sejenis) dari rumah atau perjalanan tanpa harus berdiri memenuhi ruang tunggu, dan butuh kepastian kapan harus berangkat ke lokasi.
2. **Pemilik Usaha / Petugas Loket UMKM (`owner`)** — Pengelola usaha skala mikro–kecil–menengah (1 pemilik = 1 usaha) yang menjalankan layanan tatap muka sambil mengoperasikan antrean lewat satu ponsel di meja kasir/loket, termasuk melayani tamu *walk-in* tanpa aplikasi, memanggil nomor dengan suara, dan memantau kinerja harian.

## Product Purpose

AntriYuk adalah aplikasi antrean digital waktu-nyata (*realtime*) lintas peran berbasis **React Native (Expo Router)** dan **Supabase** yang menggantikan nomor antrean kertas, ruang tunggu padat, dan pencatatan manual pada UMKM Indonesia tanpa memerlukan perangkat keras kios atau layar TV tambahan.

Keberhasilan produk berarti:
- Pelanggan dapat menemukan usaha, melihat kepadatan antrean langsung, mengambil nomor atomik anti-ganda, dan datang tepat waktu saat gilirannya tiba.
- Pemilik usaha dapat membuka sesi harian, memanggil antrean berikutnya, menandai selesai/tidak hadir, memanggil ulang dengan suara, dan mencatat tamu *walk-in* dalam hitungan satu-dua ketukan di tengah kesibukan melayani pelanggan.

## Positioning

Antrean digital mobile-first tanpa perangkat keras kios untuk UMKM Indonesia yang menggabungkan:
- Penomoran antrean atomik anti-duplikat di sisi database (`SELECT ... FOR UPDATE`), termasuk penggabungan tamu aplikasi dan tamu *walk-in* dalam satu urutan resmi.
- Kendali giliran fleksibel bagi pelanggan (**Tunda Giliran** mundur 3 posisi hingga 2x tanpa kehilangan nomor asli) dan bagi loket (**Panggil Ulang** hingga 3x dengan suara TTS otomatis serta QR Loket *deep link*).
- Ketahanan operasional lapangan: sinkronisasi *realtime* + fallback polling + cache offline SQLite untuk tiket aktif pelanggan, dengan reset sesi otomatis tiap pergantian hari WIB.

## Operating Context

- **Lingkungan penggunaan:** Loket/kasir UMKM yang ramai, sering dioperasikan satu tangan di ponsel Android di sela melayani tamu fisik; pelanggan memantau ponsel dari rumah, kendaraan, atau sekitar lokasi dengan kualitas jaringan seluler yang tidak selalu stabil.
- **Alur kerja harian pemilik:** Buka sesi antrean → tampilkan/bagikan QR Loket → catat tamu *walk-in* bila ada → panggil nomor berikutnya (otomatis bunyikan suara TTS jika aktif) → pantau masa tunggu kedatangan (*grace period*) → panggil ulang bila tamu belum muncul → tandai selesai atau tidak hadir (atau langsung lanjut panggil berikutnya) → tutup sesi di akhir hari & cek Ringkasan Harian.
- **Alur kerja pelanggan:** Cari & filter usaha (5 kategori) → lihat *Live Queue Preview* (jumlah menunggu & estimasi menit) → ambil 1 tiket aktif → pantau posisi & timeline 4 tahap → terima notifikasi saat hampir giliran (`ahead <= 2`) dan saat dipanggil → tunda giliran bila perlu → menuju loket.
- **Zona waktu & bahasa:** Bahasa Indonesia (WIB / Asia/Jakarta) di seluruh antarmuka, notifikasi, dan suara panggilan.

## Capabilities and Constraints

- **Peran terkunci:** Setiap akun memiliki peran permanen di database (`customer` atau `owner`); 1 akun pemilik mengelola tepat 1 usaha.
- **Kategori usaha tetap (5 kategori):** `Klinik Pratama`, `Barbershop`, `Bengkel`, `Warung Makan`, dan `Lainnya`.
- **Skema data nyata (jangan mengada-ada):** Tidak ada rating bintang, bookmark, pemilih kota, foto sampul usaha, foto profil unggahan, atau jam operasional terstruktur di skema database saat ini.
- **Kontrak backend tidak boleh rusak:** Seluruh logika bisnis mengandalkan 19 RPC `SECURITY DEFINER` Supabase, RLS pada 5 tabel, validasi Zod v4, cache SQLite (`active_ticket`), serta `NavigationGuard` di `app/_layout.tsx`.
- **Aturan operasional antrean:** Nomor tiket berupa bilangan bulat (`1, 2, 3...`), reset harian `00:00 WIB`; batas tunda pelanggan maks 2x; batas panggil ulang (*recall*) maks 3x per tiket; masa tunggu kedatangan (*grace_minutes*) dikonfigurasi per usaha (`1–30` menit); satu tiket aktif per pelanggan pada satu waktu.
- **Keamanan & Kepatuhan (UU PDP):** Enkripsi sesi AES-256 (`LargeSecureStore`), hapus akun permanen, layar Kebijakan Privasi, zero raw `console.*` di produksi, dan izin Android minimal (tanpa kamera/lokasi/kontak).

## Brand Commitments

- **Nama produk:** `AntriYuk` (bahasa Indonesia yang ringkas, lugas, dan akrab bagi pelaku UMKM serta pelanggan harian).
- **Kunci palet warna brand:** Seluruh 8 warna inti merek yang didokumentasikan di `DESIGN.md` berstatus **LOCKED** (warna dasar tidak boleh diganti; perubahan hanya pada proporsi pemakaian atau sedikit tint/shade demi kontras aksesibilitas).
- **Tanpa emoji mentah:** Seluruh ikonografi UI menggunakan ikon vektor konsisten (`Ionicons` & `MaterialCommunityIcons`).

## Evidence on Hand

- Dokumentasi teknis & arsitektur lengkap di `README.md`.
- Bukti revisi antarmuka & penyesuaian fitur nyata di `docs/bukti/revisi-ui.md`.
- Skema database & 19 RPC produksi di `supabase/migrations/0001_init_antriyuk.sql` s.d. `0005_walkin_recall_and_analytics.sql` dan tipe di `src/types/database.ts`.
- Belum tersedia testimoni pelanggan, foto usaha asli, atau data studi kasus publik — jangan mengarang konten fiktif.

## Product Principles

1. **Kecepatan satu ketukan di loket:** Aksi paling sering saat loket sibuk (memanggil, menyelesaikan, menandai tidak hadir, menambah *walk-in*) harus langsung terjangkau tanpa menelusuri menu berlapis.
2. **Kejelasan nomor & status dalam satu lirikan:** Angka antrean, status buka/tutup, dan batas waktu kedatangan harus terbaca instan dari jarak lengan tanpa kebingungan mana yang sedang aktif.
3. **Jujur terhadap data nyata:** Tampilkan hanya status, angka, dan kontrol yang benar-benar didukung backend dan berguna bagi keputusan saat itu — hilangkan elemen dekoratif atau informasi berulang.
4. **Tangguh di lapangan nyata:** Tetap informatif dan aman dari aksi ganda saat jaringan lambat/offline, saat ponsel dipakai satu tangan, atau saat terjadi pergantian status mendadak.

## Accessibility & Inclusion

- Target sentuh minimum `48x48 dp` pada seluruh kontrol interaktif (standar aksesibilitas Android).
- Kontras teks minimal WCAG AA (`>= 4.5:1`) termasuk untuk teks kecil dan label status, dengan pasangan ikon + teks (tidak pernah mengandalkan warna saja).
- Tahan terhadap pembesaran ukuran huruf sistem Android hingga `130%` (`minHeight`, `adjustsFontSizeToFit`, tanpa potongan teks).
- Menghormati preferensi *Reduce Motion* sistem (`AccessibilityInfo.isReduceMotionEnabled`) serta pelabelan pembaca layar (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`).

