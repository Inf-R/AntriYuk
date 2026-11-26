# Proposal Proyek Akhir: AntriYuk
**Aplikasi Antrean Digital Waktu-Nyata untuk Pelanggan dan Pemilik UMKM**

- **Nama**: `[Isi Nama Lengkap]`
- **NIM**: `[Isi NIM]`
- **Kelas / Mata Kuliah**: Pemrograman Berbasis Platform / Pengembangan Aplikasi Mobile (`INF2528`)

---

## Ringkasan

**AntriYuk** adalah aplikasi mobile Android (React Native + Expo Router) untuk mengelola antrean digital secara waktu-nyata (*realtime*) bagi usaha mikro, kecil, dan menengah (UMKM) seperti klinik pratama, barbershop, bengkel, dan warung makan. Pelanggan dapat mencari usaha, mengambil nomor antrean dari mana saja, memantau posisi serta estimasi waktu tunggu secara langsung, mengundur giliran bila belum sempat datang, dan menerima *push notification* saat giliran hampir tiba maupun saat dipanggil. Pemilik usaha dapat membuka/menutup sesi antrean harian, memanggil pelanggan berikutnya dalam satu ketukan, memantau batas waktu kedatangan (*grace period*), serta melihat ringkasan statistik harian. Data utama dikelola di Supabase (Auth OTP 6 angka, PostgreSQL dengan 14 fungsi RPC atomik, Row Level Security, Realtime, Edge Functions, dan `pg_cron`), sedangkan tiket aktif pelanggan disimpan juga di SQLite lokal agar tetap dapat dilihat saat perangkat berada dalam kondisi offline.

---

## 01. Masalah dan Pengguna

### 1.1 Latar belakang

Banyak UMKM layanan harian di Indonesia—seperti klinik pratama, barbershop, bengkel motor, dan warung makan—masih mengelola antrean secara konvensional menggunakan kupon kertas, buku catatan, papan tulis, atau panggilan lisan. Pelanggan harus datang ke lokasi terlebih dahulu hanya untuk mengetahui panjang antrean, lalu menunggu tanpa kepastian berapa lama lagi gilirannya tiba. Bila pelanggan keluar sebentar untuk keperluan lain, ada risiko nomor terlewat tanpa pemberitahuan.

Di sisi lain, pemilik atau petugas loket UMKM sering kewalahan saat jam ramai: nomor antrean rawan ganda atau melompat, sulit menandai pelanggan yang tidak hadir (*no-show*), dan tidak memiliki catatan operasional harian (jumlah pelanggan selesai, batal, tidak hadir, serta rata-rata lama layanan) untuk mengevaluasi kecepatan layanan.

### 1.2 Pain points

| ID | Pain point | Dampak |
| :--- | :--- | :--- |
| **PP-1** | Pelanggan harus datang dan menunggu fisik di lokasi tanpa tahu panjang antrean maupun estimasi waktu tunggu | Waktu produktif terbuang, ruang tunggu penuh, dan pelanggan sering membatalkan kunjungan |
| **PP-2** | Tidak ada pemberitahuan otomatis saat giliran hampir tiba atau sedang dipanggil | Pelanggan takut meninggalkan ruang tunggu atau terlewat panggilannya saat keluar sebentar |
| **PP-3** | Pengelolaan antrean oleh pemilik masih manual (kertas/lisan/chat) | Rawan nomor ganda, urutan tidak adil, dan sulit menangani pelanggan yang terlambat datang |
| **PP-4** | Tidak ada rekap operasional antrean harian secara otomatis | Pemilik tidak mengetahui total kunjungan, tingkat *no-show*, maupun rata-rata durasi layanan |

### 1.3 Mengapa solusi konvensional gagal

- **Kupon kertas atau buku tulis**: mengharuskan pelanggan hadir secara fisik sejak awal, tidak memberi estimasi waktu tunggu, dan rawan kesalahan catat saat ramai.
- **Pendaftaran lewat chat WhatsApp**: admin harus membalas dan memperbarui nomor satu per satu secara manual, pesan cepat tertimbun, dan tidak ada pengurutan otomatis.
- **Mesin kios antrean perangkat keras (printer termal & layar TV)**: biaya pengadaan dan perawatan mahal sehingga tidak terjangkau bagi UMKM skala kecil.
- **Formulir daring umum (Google Form)**: hanya mencatat pendaftaran tanpa status antrean waktu-nyata, tanpa pemanggilan berurutan, dan tanpa notifikasi otomatis.

**Celah yang diisi AntriYuk**: sistem antrean digital berbasis ponsel Android tanpa perangkat keras tambahan, melayani dua peran (Pelanggan dan Pemilik Usaha) dalam satu aplikasi ringan, aman dari nomor ganda, mendukung pembaruan waktu-nyata, *push notification*, serta ketahanan mode offline.

### 1.4 Persona pengguna

#### Persona A — Pelanggan

| Atribut | Isi |
| :--- | :--- |
| **Nama (hipotetis)** | Raka, 22 tahun |
| **Status** | Mahasiswa / pekerja muda yang rutin ke barbershop, bengkel, dan klinik pratama |
| **Perilaku** | Sering memesan layanan lewat ponsel, tidak suka menunggu lama tanpa kepastian |
| **Kebutuhan** | Bisa mengambil nomor antrean dari rumah, tahu sisa antrean serta estimasi menit, dan mendapat notifikasi saat giliran hampir tiba |
| **Hambatan** | Ponsel Android kelas menengah, kadang sinyal seluler tidak stabil di sekitar lokasi usaha, khawatir nomor hangus jika terjebak macet |
| **Tujuan** | Datang ke lokasi tepat saat gilirannya hampir tiba tanpa antre berjam-jam |

#### Persona B — Pemilik Usaha UMKM

| Atribut | Isi |
| :--- | :--- |
| **Nama (hipotetis)** | Pak Hendra, 38 tahun |
| **Status** | Pemilik barbershop / klinik pratama dengan 1–3 petugas |
| **Perilaku** | Mengelola usaha langsung dari ponsel Android pribadi sambil melayani pelanggan |
| **Kebutuhan** | Membuka/menutup antrean harian dengan cepat, memanggil nomor berikutnya dalam satu tangan, serta melihat ringkasan jumlah pelanggan harian |
| **Hambatan** | Tidak punya anggaran untuk mesin kios antrean, butuh antarmuka sederhana dengan tombol besar yang tidak membingungkan saat ramai |
| **Tujuan** | Antrean tertib, adil, minim konflik, dan tercatat rapi setiap hari |

**Rencana validasi persona**: kuesioner singkat atau wawancara terhadap 5–10 pelanggan layanan harian dan 2–3 pemilik UMKM (apakah antrean sering menumpuk, kendala pencatatan saat ini, serta minat memakai antrean digital). **Hasil**: `[isi ringkasan temuan setelah survei]`.

---

## 02. User Story dan Acceptance Criteria

Prioritas memakai metode MoSCoW: **Must** wajib masuk MVP, **Should** dikerjakan bila waktu mencukupi.

### US-01 (Must) Autentikasi dan Pemisahan Peran Tetap
*Sebagai pengguna (pelanggan atau pemilik usaha), saya ingin mendaftar, memverifikasi email dengan kode OTP 6 angka, dan masuk dengan aman sesuai peran agar data saya terlindungi.*

- Registrasi, verifikasi OTP 6 angka, login, dan lupa kata sandi berhasil melalui Supabase Auth.
- Kata sandi kurang dari 8 karakter dan format email tidak valid ditolak oleh validasi Zod sebelum dikirim ke server.
- Login gagal menampilkan pesan ramah generik tanpa membocorkan apakah email terdaftar.
- Peran (`customer` atau `owner`) disimpan di `public.profiles` melalui trigger database dan bersifat tetap; percobaan `UPDATE profiles SET role = 'owner'` dari klien ditolak oleh database (`42501 permission denied`).
- Sesi JWT tersimpan terenkripsi (`LargeSecureStore`: AES-256 + `expo-secure-store`) dan tetap aktif setelah aplikasi ditutup paksa lalu dibuka kembali.

### US-02 (Must) Pencarian dan Filter Daftar Usaha
*Sebagai pelanggan, saya ingin mencari dan memfilter daftar usaha berdasarkan nama dan kategori agar cepat menemukan tempat tujuan.*

- Daftar usaha tampil di tab Beranda dengan indikator status `Buka` atau `Tutup`, diurutkan usaha yang sedang buka terlebih dahulu.
- Pencarian nama menggunakan *debounce* 300 ms, sanitasi karakter wildcard (`%`, `_`, `\`), batas maksimal 50 hasil, dan filter 5 kategori (`Klinik Pratama`, `Barbershop`, `Bengkel`, `Warung Makan`, `Lainnya`).
- Mengetuk kartu usaha membuka layar Detail Usaha yang menampilkan jumlah menunggu, nomor sedang dilayani, rata-rata layanan, dan masa tunggu (*grace period*).

### US-03 (Must, fitur unggulan) Pengambilan Nomor Antrean Atomik Anti-Ganda
*Sebagai pelanggan, saya ingin mengambil nomor antrean dari rumah tanpa khawatir mendapat nomor ganda atau disalahgunakan.*

- Pada pengujian konkurensi 20 pelanggan memanggil `take_ticket` secara bersamaan (`Promise.all`), seluruh 20 tiket berhasil dibuat dengan nomor unik berurutan `1..20` tanpa celah maupun duplikat berkat penguncian `SELECT ... FOR UPDATE` pada `queue_sessions`.
- Pelanggan yang sama hanya boleh memiliki maksimal 1 tiket aktif (`waiting`/`called`) per usaha; percobaan kedua ditolak dengan `ALREADY_HAS_TICKET`.
- Proteksi anti-penyalahgunaan aktif di database: maksimal 10 pengambilan tiket per jam (`RATE_LIMITED`) dan pemblokiran sementara setelah 3 kali `no_show` dalam 24 jam (`TOO_MANY_NO_SHOWS`).
- Nomor antrean otomatis direset mulai dari `#1` pada hari baru (zona waktu WIB / `Asia/Jakarta`).

### US-04 (Must, fitur unggulan) Pemantauan Posisi Waktu-Nyata, Batal, dan Tunda Giliran
*Sebagai pelanggan, saya ingin memantau posisi antrean serta estimasi waktu secara langsung, dan dapat membatalkan atau mengundur giliran jika belum sempat datang.*

- Layar **Antrean Saya** memperbarui nomor sedang dilayani, jumlah orang di depan (`ahead`), dan estimasi menit (`est_minutes`) secara otomatis melalui Supabase Realtime (dengan *fallback* polling 15 detik dan *pull-to-refresh*).
- Saat `ahead <= 2`, tampilan berubah menjadi status peringatan **Hampir Giliran**; saat `est_minutes = 0`, ditampilkan label **Sebentar lagi**; saat dipanggil (`called`), tampil kartu hijau **Giliran Anda! Datang dalam X menit**.
- Pembatalan (`cancel_ticket`) langsung memajukan posisi `ahead` tiket di belakangnya.
- Fitur **Saya butuh waktu** (`defer_ticket`) menggeser tiket mundur 3 posisi menggunakan fractional `sort_key`, maksimal 2 kali per tiket (`DEFER_LIMIT`), dan ditolak bila tidak ada tiket di belakang (`NOTHING_BEHIND`).

### US-05 (Must) Notifikasi Push Hampir Giliran dan Panggilan
*Sebagai pelanggan, saya ingin menerima notifikasi di ponsel meskipun aplikasi di latar belakang agar tidak melewatkan giliran.*

- Sebelum meminta izin sistem Android, aplikasi menampilkan modal penjelasan manfaat notifikasi (`PushPermissionModal`).
- Notifikasi dikirim pada channel Android prioritas tinggi (`antrean`, `AndroidImportance.MAX`) melalui Supabase Database Webhook → Edge Function `notify-queue` → Expo Push API / FCM.
- Notifikasi **hampir tiba** (`ahead <= 2`) dan **dipanggil** (`status = 'called'`) masing-masing hanya terkirim sekali per transisi (idempoten via `near_notified_at` dan `called_notified_at`).
- Mengetuk notifikasi langsung mengarahkan aplikasi ke tab **Antrean Saya** (`/(pelanggan)/tiket`).

### US-06 (Must) Pengelolaan Antrean oleh Pemilik Usaha
*Sebagai pemilik usaha, saya ingin membuka antrean, memanggil nomor berikutnya, serta menandai selesai atau tidak hadir dengan cepat dalam satu tangan.*

- Pemilik baru tanpa usaha otomatis diarahkan ke layar **Onboarding Usaha** (1 pemilik = 1 usaha).
- Dasbor pemilik menampilkan nomor sedang dilayani, nomor terakhir, jumlah menunggu, kartu **Sedang dipanggil** lengkap dengan hitung mundur `grace_minutes` (berubah merah saat waktu habis), dan daftar antrean aktif secara waktu-nyata.
- Pemilik dapat menjalankan `open_queue`, `call_next` (`done`/`no_show`), `finish_ticket`, `mark_no_show`, dan `close_queue` (otomatis mengubah sisa tiket aktif menjadi `expired`).
- Isolasi kepemilikan terverifikasi: pelanggan atau pemilik usaha lain yang memanggil `call_next` atau `owner_queue` pada usaha orang lain ditolak dengan `NOT_OWNER`.

### US-07 (Must) Ringkasan Statistik Harian Pemilik dan Riwayat Pelanggan
*Sebagai pemilik usaha saya ingin melihat statistik harian usaha, dan sebagai pelanggan saya ingin melihat riwayat tiket saya.*

- Tab **Ringkasan** pemilik memanggil RPC `owner_summary(business_id, date)` untuk menampilkan `total`, `done`, `no_show`, `cancelled`, `expired`, dan `avg_service_minutes` sesuai tanggal WIB terpilih; hasil cocok 100% dengan hitungan manual.
- Tab **Riwayat** pelanggan menampilkan daftar tiket yang dikelompokkan berdasarkan tanggal WIB (`Hari Ini`, `Kemarin`, dst.) dengan paginasi 20 item per halaman.

### US-08 (Should) Ketahanan Mode Offline, Cache SQLite, dan Hapus Akun Mandiri (UU PDP)
*Sebagai pengguna, saya tetap dapat melihat tiket aktif terakhir saat offline dan memiliki kendali penuh untuk menghapus akun beserta seluruh data pribadi saya.*

- Setiap kali `my_position` berhasil untuk tiket aktif (`waiting`/`called`), data disimpan ke tabel SQLite `active_ticket`.
- Saat mode pesawat / offline, layar Antrean Saya tetap menampilkan tiket terakhir dari SQLite disertai banner `Offline. Terakhir diperbarui pukul HH:mm WIB`, sementara tombol aksi mutasi otomatis dinonaktifkan; saat kembali online, data disinkronkan ulang otomatis.
- Fitur **Hapus Akun Saya** dengan konfirmasi 2 tahap (mengetik kata `HAPUS`) memanggil RPC `delete_my_account()` yang menghapus akun secara *cascade* di database, membersihkan token push, serta menghapus cache SQLite lokal.

---

## 03. Scope MVP

### 3.1 Prinsip scope

Inti MVP AntriYuk adalah alur antrean end-to-end yang konsisten dan aman antara Pelanggan dan Pemilik Usaha (US-01, US-02, US-03, US-04, US-06, US-07). Fitur penguat berupa *push notification* otomatis (US-05) dan cache offline SQLite + penghapusan akun mandiri (US-08) dibangun di atas inti tersebut. Apabila layanan *push* terhambat oleh penghemat daya perangkat, pengguna tetap dapat memantau status tiket secara langsung melalui Realtime, polling cadangan 15 detik, dan *pull-to-refresh*.

### 3.2 Termasuk dalam MVP

| Area | Isi |
| :--- | :--- |
| **Platform** | Android (`com.antriyuk.app`), dibangun sebagai Development Build & Preview APK via EAS Build, bukan Expo Go |
| **Peran & Relasi** | 2 peran tetap (`customer` & `owner`), 1 pemilik mengelola 1 usaha, 5 kategori UMKM |
| **Data lokal** | `expo-sqlite` (`antriyuk_cache.db`, tabel `active_ticket`) untuk cache offline tiket aktif; `LargeSecureStore` (`expo-secure-store` + `AsyncStorage` AES-256) untuk sesi JWT |
| **Backend** | Supabase: Auth (OTP 6 angka), PostgreSQL (5 tabel, 14 RPC `SECURITY DEFINER`, RLS), Realtime, Database Webhooks, Edge Function `notify-queue` (Deno), `pg_cron` (00:00 WIB) |
| **Fitur Pelanggan** | Login/Daftar/OTP/Lupa sandi, cari & filter usaha, detail usaha, ambil nomor, pantau antrean realtime, tunda giliran (maks 2x), batalkan tiket, riwayat berpaginasi, push notification, profil & hapus akun |
| **Fitur Pemilik** | Onboarding usaha, dasbor kelola antrean satu tangan, buka/tutup sesi, panggil berikutnya/selesai/tidak hadir, timer `grace_minutes`, ringkasan harian per tanggal WIB, pengaturan usaha, profil & hapus akun |
| **Keamanan & Observabilitas** | RLS 5/5 tabel, 14/14 RPC tertutup bagi `anon`, validasi Zod v4, timeout fetch 10 detik, logger penyensor PII, `@sentry/react-native` (`sendDefaultPii: false`), `GlobalErrorBoundary`, `allowBackup: false`, `blockedPermissions` |

### 3.3 Di luar MVP (nice-to-have)

- Versi iOS dan rilis publik Google Play Store (MVP didistribusikan sebagai APK internal perkuliahan).
- Dukungan multi-cabang atau multi-loket/multi-kasir dalam satu akun pemilik usaha.
- Pengambilan nomor *walk-in* (input manual oleh pemilik untuk pelanggan tanpa ponsel) dan pemindaian QR Code loket.
- Pemesanan jadwal kunjungan spesifik (*appointment booking*) dan integrasi pembayaran.
- Unggah foto usaha/profil (Supabase Storage), jam operasional terjadwal, serta grafik distribusi antrean per jam.
- Pencatatan rekam medis atau keluhan kesehatan pada kategori klinik (sengaja dikecualikan demi prinsip minimisasi data UU PDP).

### 3.4 Rencana kerja

Rencana kerja diselaraskan dengan jadwal Fase 2 perkuliahan (P09–P16):

| Pertemuan | Target |
| :--- | :--- |
| **P09** | Proposal selesai, penyiapan proyek Supabase & Expo Dev Client, migrasi skema awal (`0001_init_antriyuk.sql`), dan *feasibility gate* RLS (`npm run gate:rls`) |
| **P10–P11** | Alur autentikasi (login, daftar, OTP 6 angka, lupa sandi, `NavigationGuard`), onboarding & pengaturan usaha pemilik, serta pencarian & detail usaha pelanggan |
| **P12** | Alur antrean inti (`open_queue`, `take_ticket`, `call_next`, `finish_ticket`, `mark_no_show`, `cancel_ticket`, `defer_ticket`, `owner_summary`), Realtime, dan *feature freeze* |
| **P13** | Push notification (`0002_push.sql`, Edge Function `notify-queue`, Database Webhook, channel Android `antrean`) dan `pg_cron` penutup sesi basi (`0002_schedule_close_stale_sessions.sql`) |
| **P14** | Ketahanan offline (SQLite `active_ticket`, `NetInfo`, `OfflineBanner`), riwayat berpaginasi, kebijakan privasi, dan fitur hapus akun 2 tahap |
| **P15** | Hardening OWASP Mobile (`npm run audit:security`, Sentry, `GlobalErrorBoundary`, logger PII), revisi UI/aksesibilitas, dan pengujian penuh T1–T8 (`npm run test:full`) |
| **P16** | Build Android Release Candidate / Preview APK via EAS Build dan demonstrasi di perangkat Android nyata |

### 3.5 Definisi selesai

MVP dinyatakan selesai apabila seluruh user story **Must** lulus *acceptance criteria* pada skrip uji otomatis (`npm run test:full`, `npm run gate:rls`, `npm run audit:security`) dan demonstrasi langsung di perangkat Android nyata, APK dapat dipasang dan dijalankan stabil, serta tidak ada kebocoran data lintas akun maupun akses `anon` pada pengujian RLS.

---

## 04. API / Data Due Diligence

AntriYuk tidak bergantung pada API pihak ketiga berbayar untuk data bisnis; seluruh data antrean dikelola mandiri di Supabase, dibantu layanan pengiriman *push notification* (Expo Push Service & Firebase FCM) serta pemantauan crash (Sentry). Target skala uji coba/demo adalah **~50 pengguna aktif** dan **~200 tiket antrean per hari**.

### 4.1 Daftar sumber data dan layanan pihak ketiga

| Layanan / Sumber | Fungsi di AntriYuk | Dokumentasi | Batas Free Tier & Catatan Teknis |
| :--- | :--- | :--- | :--- |
| **Supabase Auth** | Registrasi, login, OTP 6 angka, reset sandi, sesi JWT | [Supabase Auth Docs](https://supabase.com/docs/guides/auth) | 50.000 MAU. Email bawaan terbatas 2–30 email/jam; gunakan Custom SMTP (Resend: 3.000/bulan, 100/hari) untuk uji publik |
| **Supabase Postgres** | Penyimpanan 5 tabel utama, 14 RPC atomik (`FOR UPDATE`), RLS | [Supabase Pricing](https://supabase.com/pricing) | 500 MB database, 5 GB egress. Proyek gratis otomatis dijeda (*paused*) bila tidak aktif 7 hari |
| **Supabase Realtime** | Siaran perubahan `queue_sessions` & `tickets` ke klien | [Supabase Realtime Quotas](https://supabase.com/docs/guides/realtime/quotas) | 200 koneksi konkuren puncak, 2 juta pesan/bulan. WebSocket dapat putus saat background → mitigasi polling 15 detik |
| **Supabase Edge Functions & DB Webhooks** | Menjalankan `notify-queue` (Deno) saat `tickets`/`queue_sessions` diperbarui | [Supabase Functions Limits](https://supabase.com/docs/guides/functions/limits) | 500.000 pemanggilan/bulan; timeout webhook `pg_net` 5 detik. Wajib dilindungi `WEBHOOK_SECRET` |
| **Supabase `pg_cron`** | Menutup sesi basi kemarin (`private.close_stale_sessions()`) tiap 00:00 WIB | [Supabase Cron](https://supabase.com/docs/guides/cron) | Tersedia di Free Plan; fallback otomatis juga ada di dalam RPC `open_queue` |
| **Expo EAS Build** | Membangun APK Android (Development & Preview Build) | [Expo Pricing](https://expo.dev/pricing) | 15 build Android/bulan pada antrean bersama (maks 45 menit/build) |
| **Expo Push Service & Firebase FCM** | Menghantarkan notifikasi dorong ke perangkat Android | [Expo Push FAQ](https://docs.expo.dev/push-notifications/faq/) & [FCM](https://firebase.google.com/pricing) | Expo: 600 notif/detik, maks 100/batch; FCM Spark Plan gratis tanpa batas kuota, payload maks 4 KB |
| **Sentry** | Pelaporan crash & error produksi tanpa PII | [Sentry Pricing](https://sentry.io/pricing/) | 5.000 error/bulan, sampling rendah `tracesSampleRate: 0.1`, hanya aktif saat `!__DEV__` |

### 4.2 Evaluasi legalitas dan kepatuhan

| Aspek | Evaluasi | Langkah Mitigasi |
| :--- | :--- | :--- |
| **Pelindungan Data Pribadi (UU No. 27 Tahun 2022)** | Nama tampilan, email, riwayat tiket, dan token perangkat adalah data pribadi | Prinsip minimisasi data: tidak mengumpulkan NIK, GPS, nomor HP, maupun data medis klinik. Tersedia layar **Kebijakan Privasi** dan fitur **Hapus Akun Saya** secara mandiri (`delete_my_account`) |
| **Persetujuan notifikasi** | Izin `POST_NOTIFICATIONS` di Android 13+ memerlukan persetujuan eksplisit pengguna | Menampilkan modal penjelasan manfaat (`PushPermissionModal`) sebelum memunculkan dialog izin sistem |
| **Kerahasiaan data antar pengguna** | Pelanggan tidak boleh melihat tiket pelanggan lain; pemilik lain tidak boleh mengakses antrean usaha lain | RLS aktif pada 5/5 tabel `public`, `REVOKE ALL`, seluruh mutasi melewati RPC `SECURITY DEFINER` yang memverifikasi `auth.uid()` |
| **Izin perangkat Android** | Izin berlebihan meningkatkan risiko privasi dan penolakan pengguna | `app.json` hanya meminta izin minimal (`INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`, `VIBRATE`, `RECEIVE_BOOT_COMPLETED`), memblokir izin sensitif (`blockedPermissions`: kamera, lokasi, mikrofon, kontak, penyimpanan), dan menonaktifkan backup (`allowBackup: false`) |
| **Kerahasiaan kredensial** | `SUPABASE_SERVICE_ROLE_KEY` dan `google-services.json` tidak boleh bocor ke klien atau Git | `service_role` hanya ada di environment Edge Function & `.env.scripts` lokal (di-ignore Git & `.easignore`); `google-services.json` di-ignore Git dengan template `google-services.json.example` |

*Catatan: bagian ini merupakan analisis teknis untuk proposal akademik, bukan nasihat hukum.*

### 4.3 Feasibility gate: uji prototipe sebelum koding lanjutan

Sebelum membangun seluruh layar fitur, dilakukan *feasibility gate* otomatis (`scripts/gate-rls.ts` & uji perangkat awal) dengan kriteria berikut:

| Uji | Kriteria lulus | Jika gagal / Rencana cadangan |
| :--- | :--- | :--- |
| **Isolasi RLS & hak akses (`npm run gate:rls`)** | Pelanggan B membaca tiket A mendapat `0 baris`; update langsung ke `tickets` ditolak (`42501`); ubah `profiles.role` ditolak (`42501`); `anon` memanggil RPC ditolak (`42501`) | Perbaiki policy RLS dan `GRANT`/`REVOKE` sebelum membuat layar klien |
| **Konkurensi ambil nomor (`take_ticket`)** | 20 permintaan bersamaan menghasilkan nomor unik `1..20` tanpa duplikat | Evaluasi ulang penguncian `FOR UPDATE` pada baris `queue_sessions` |
| **Realtime di perangkat Android** | Perubahan status dari dasbor pemilik langsung memperbarui layar Antrean Saya tanpa *refresh* manual | Aktifkan *fallback* polling 15 detik + sinkronisasi saat `AppState` aktif / `NetInfo` pulih |
| **Push notification end-to-end** | Webhook `tickets`/`queue_sessions` memicu `notify-queue` dan notifikasi muncul di channel `antrean` saat app di latar belakang | Periksa kredensial FCM di EAS & `WEBHOOK_SECRET`; status tetap tampil akurat di UI saat app dibuka |

### 4.4 Model data utama

Struktur entitas inti di PostgreSQL (`public`) dan cache lokal SQLite (`active_ticket`):

```text
profiles       { id (UUID), display_name, role ('customer'|'owner'), created_at }
businesses     { id, owner_id (UNIQUE), name, category, address, avg_service_minutes, grace_minutes, is_queue_open }
queue_sessions { id, business_id, queue_date (WIB), last_number, current_number, waiting_count, status ('open'|'closed') }
tickets        { id, session_id, business_id, customer_id, number, sort_key (numeric), defer_count (0..2),
                 status ('waiting'|'called'|'done'|'cancelled'|'no_show'|'expired'),
                 created_at, called_at, done_at, cancelled_at, near_notified_at, called_notified_at }
push_tokens    { id, user_id, token (UNIQUE), platform, updated_at }

SQLite active_ticket (offline cache):
{ ticket_id, business_name, ticket_number, ticket_status, current_number, ahead, est_minutes, grace_minutes, called_at, updated_at }
```

---

## 05. Wireframe dan Risiko

### 5.1 Route map (Expo Router)

```text
app/
├── _layout.tsx                 Root Stack + QueryClient + SessionProvider + NavigationGuard + GlobalErrorBoundary
├── index.tsx                   Layar pemuatan awal & pengalihan berdasarkan sesi/peran
├── kebijakan-privasi.tsx       Dokumen Kebijakan Privasi (UU PDP No. 27/2022)
├── (auth)/
│   ├── _layout.tsx             Stack autentikasi
│   ├── login.tsx               Masuk dengan email & kata sandi
│   ├── daftar.tsx              Daftar akun + pilih peran (Pelanggan / Pemilik Usaha)
│   ├── verifikasi.tsx          Verifikasi kode OTP 6 angka + kirim ulang (cooldown 60 dtk)
│   └── lupa-password.tsx       Pemulihan kata sandi 3 langkah (Email -> Kode OTP -> Sandi baru)
├── (pelanggan)/
│   ├── _layout.tsx             BottomTabs: Beranda, Antrean, Riwayat, Profil
│   ├── index.tsx               Beranda: cari usaha (debounce 300ms) + filter 5 kategori
│   ├── usaha/[id].tsx          Detail usaha: metrik antrean & tombol Ambil Nomor
│   ├── tiket.tsx               Antrean Saya: kartu tiket, timeline 4 tahap, tunda/batal, cache offline
│   ├── riwayat.tsx             Riwayat tiket berpaginasi (20 item/halaman, grup tanggal WIB)
│   └── profil.tsx              Identitas, Kebijakan Privasi, Keluar, Hapus Akun (ketik HAPUS)
└── (pemilik)/
    ├── _layout.tsx             BottomTabs: Antrean, Ringkasan, Pengaturan, Profil
    ├── onboarding.tsx          Pendaftaran usaha pertama kali untuk pemilik baru
    ├── index.tsx               Dasbor kelola antrean: nomor hero, kartu Sedang Dipanggil + timer, daftar aktif, Tutup Antrean
    ├── ringkasan.tsx           Ringkasan harian per tanggal WIB (6 metrik KPI)
    ├── pengaturan.tsx          Ubah profil usaha, rata-rata layanan, dan masa tunggu panggilan
    └── profil.tsx              Identitas pemilik, Kebijakan Privasi, Keluar, Hapus Akun & Usaha
```

### 5.2 Alur utama

**Alur Pelanggan:**
1. Daftar sebagai **Pelanggan** → Verifikasi OTP 6 angka → masuk ke **Beranda**.
2. Setujui izin notifikasi melalui modal manfaat → token perangkat terdaftar otomatis.
3. Cari/filter usaha → buka **Detail Usaha** → ketuk **Ambil Nomor** → otomatis diarahkan ke **Antrean Saya**.
4. Pantau posisi dan estimasi waktu secara realtime (atau ketuk **Saya butuh waktu** / **Batalkan tiket** jika perlu).
5. Terima *push notification* saat giliran hampir tiba dan saat dipanggil → datang ke loket dalam batas `grace_minutes`.

**Alur Pemilik Usaha:**
1. Daftar sebagai **Pemilik Usaha** → Verifikasi OTP 6 angka → lengkapi **Onboarding Usaha** → masuk ke **Dasbor Antrean**.
2. Ketuk **Buka antrean** untuk memulai sesi hari ini (nomor mulai dari `#1`).
3. Saat pelanggan masuk, ketuk **Panggil Berikutnya** → kartu **Sedang dipanggil** menampilkan nama pelanggan dan hitung mundur `grace_minutes`.
4. Ketuk **Selesai, panggil berikutnya** atau **Tidak hadir, panggil berikutnya** (atau **Selesai** / **Tidak hadir** untuk pelanggan terakhir).
5. Di akhir hari, ketuk **Tutup antrean** dan pantau performa layanan di tab **Ringkasan**.

### 5.3 Prototype Desain

Desain antarmuka AntriYuk menggunakan palet konsisten dengan kontras aksesibilitas WCAG AA (`>= 4.5:1`): **Primary `#063C92`**, **Accent `#326DDA`**, **Ink `#2B2D42`**, **Canvas `#EDF2F4`**, dan **White `#FFFFFF`**, dengan angka bertipografi `tabular-nums` dan target sentuh minimal `48x48 dp`.

> **Catatan**: Sisipkan tangkapan layar aplikasi nyata atau ekspor desain pada masing-masing slot di bawah sebelum mengumpulkan laporan.

1. **Layar Masuk (`/(auth)/login`) & Daftar (`/(auth)/daftar`)** — `[Sisipkan gambar tangkapan layar Login & Daftar]`
   Menampilkan identitas merek AntriYuk, ilustrasi geometris, kartu input dengan validasi, serta pemilihan kartu peran tetap (*Pelanggan* vs *Pemilik Usaha*).
2. **Beranda Pelanggan (`/(pelanggan)/index`)** — `[Sisipkan gambar tangkapan layar Beranda Pelanggan]`
   Menampilkan sapaan pengguna, kolom pencarian putih, chip filter 5 kategori berikon, dan daftar kartu usaha dengan pil status `Buka`/`Tutup`.
3. **Detail Usaha (`/(pelanggan)/usaha/[id]`)** — `[Sisipkan gambar tangkapan layar Detail Usaha]`
   Blok hero gelap `#2B2D42`, kartu 4 metrik sejajar (*Menunggu*, *Sedang dilayani*, *Rata-rata layanan*, *Masa tunggu*), ketentuan antrean, dan tombol tetap **Ambil Nomor**.
4. **Antrean Saya (`/(pelanggan)/tiket`)** — `[Sisipkan gambar tangkapan layar Antrean Saya — Menunggu / Hampir Giliran / Dipanggil]`
   Kartu tiket berkepala biru `#063C92` dengan nomor hero besar, garis sobekan putus-putus, estimasi waktu, tombol **Saya butuh waktu** & **Batalkan tiket**, serta timeline vertikal 4 tahap.
5. **Riwayat & Profil (`/(pelanggan)/riwayat` & `profil`)** — `[Sisipkan gambar tangkapan layar Riwayat & Profil]`
   Daftar riwayat berkelompok per tanggal WIB dan layar profil dengan avatar inisial, Kebijakan Privasi, serta Zona Berbahaya Hapus Akun.
6. **Dasbor Pemilik Usaha (`/(pemilik)/index`)** — `[Sisipkan gambar tangkapan layar Dasbor Pemilik]`
   Header gelap nama usaha, kartu hero **Nomor Antrean Saat Ini**, 2 `StatTile` (*Nomor Terakhir* & *Jumlah Menunggu*), kartu **Sedang dipanggil** dengan timer hitung mundur, daftar antrean aktif realtime, dan tombol **Tutup antrean**.
7. **Ringkasan Harian & Pengaturan (`/(pemilik)/ringkasan` & `pengaturan`)** — `[Sisipkan gambar tangkapan layar Ringkasan & Pengaturan]`
   Pemilih tanggal WIB berbentuk pil dengan 6 kartu KPI harian (*Total Tiket*, *Selesai*, *Tidak Hadir*, *Dibatalkan*, *Kedaluwarsa*, *Rata-rata layanan*) serta form stepper pengaturan usaha.

### 5.4 Rancangan data singkat

- **SQLite (perangkat)**: tabel `active_ticket` untuk menyimpan salinan terakhir tiket aktif (`waiting`/`called`) agar tetap tampil saat offline; dibersihkan otomatis saat status tiket menjadi terminal, saat logout, atau saat hapus akun.
- **Supabase (PostgreSQL)**: 5 tabel utama (`profiles`, `businesses`, `queue_sessions`, `tickets`, `push_tokens`) dengan skema internal `private` (tidak dapat diakses klien) dan 14 fungsi RPC `SECURITY DEFINER` (`SET search_path = ''`) untuk seluruh perubahan status antrean.
- **Kebijakan RLS & Hak Akses**: seluruh tabel `public` mengaktifkan RLS dan `REVOKE ALL` bagi `anon`/`authenticated`. Pembacaan `tickets` dibatasi hanya untuk pemilik tiket (`customer_id = auth.uid()`) atau pemilik usaha terkait. Pembaruan `profiles` hanya diizinkan pada kolom `display_name`, dan pembaruan `businesses` tidak mencakup `is_queue_open` (hanya bisa diubah lewat RPC `open_queue`/`close_queue`).

### 5.5 Keamanan (pemetaan OWASP Mobile)

| Kategori OWASP Mobile | Penanganan di AntriYuk |
| :--- | :--- |
| **M1: Improper Credential Usage** | Sesi JWT disimpan terenkripsi di `LargeSecureStore` (AES-256 + `expo-secure-store`); `SUPABASE_SERVICE_ROLE_KEY` tidak pernah masuk kode klien maupun Git; `google-services.json` dikeluarkan dari Git |
| **M3: Insecure Authentication / Authorization** | RLS aktif di 5/5 tabel `public`; 14/14 RPC menolak akses `anon` (`42501`); peran `profiles.role` terkunci column-level `GRANT`; seluruh RPC memverifikasi `auth.uid()` dan kepemilikan usaha |
| **M4: Insufficient Input/Output Validation** | Seluruh input form dan pencarian divalidasi dengan skema Zod v4 (`src/lib/validation.ts`), sanitasi wildcard `ILIKE`, serta constraint `CHECK` dan `UNIQUE` di PostgreSQL |
| **M5: Insecure Communication** | Seluruh komunikasi ke Supabase dan Expo Push API melalui HTTPS; *fetch* dibungkus timeout 10 detik (`AbortController`); `mutations.retry: 0` untuk mencegah pengiriman ganda |
| **M6: Inadequate Privacy Controls** | Minimisasi data sesuai UU PDP; logger terpusat (`src/lib/logger.ts`) menyensor PII (email, JWT, push token, nama) dan mati saat `!__DEV__`; Sentry memakai `sendDefaultPii: false` + sanitasi `beforeSend`; fitur hapus akun mandiri |
| **M8 & M9: Security Misconfiguration & Insecure Data Storage** | `allowBackup: false`, `configureAndroidBackup: false`, pembatasan `permissions` minimal + `blockedPermissions` di `app.json`, serta `GlobalErrorBoundary` untuk mencegah layar putih saat crash |

### 5.6 Analisis risiko dan mitigasi

| ID | Risiko | Kemungkinan | Dampak | Mitigasi | Rencana cadangan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **R-1** | Nomor antrean ganda saat banyak pelanggan menekan *Ambil Nomor* bersamaan | Sedang | Tinggi | Penguncian baris `SELECT ... FOR UPDATE` pada `queue_sessions` di RPC `take_ticket` + unique constraint `(session_id, number)` | Teruji otomatis dengan 20 pemanggilan konkuren (`T1`) |
| **R-2** | Koneksi Supabase Realtime terputus saat aplikasi di latar belakang atau sinyal lemah | Tinggi | Sedang | Refetch otomatis saat `AppState` aktif, sinkronisasi saat `NetInfo` pulih, serta polling cadangan 15 detik | Tombol tarik-untuk-segarkan (*pull-to-refresh*) dan cache SQLite untuk mode offline |
| **R-3** | Notifikasi push tertunda penghemat daya Android atau terkirim ganda saat webhook diulang | Sedang | Sedang | Channel Android `AndroidImportance.MAX`, kolom idempoten `called_notified_at` & `near_notified_at`, pembersihan token `DeviceNotRegistered` | Status panggilan tetap tampil mencolok di layar Antrean Saya saat aplikasi dibuka |
| **R-4** | Penyalahgunaan spam ambil nomor atau pelanggan sering tidak hadir (*no-show*) | Sedang | Sedang | Pembatasan di RPC `take_ticket`: 1 tiket aktif per usaha, maks 10 tiket/jam (`RATE_LIMITED`), blokir setelah 3 `no_show`/24 jam (`TOO_MANY_NO_SHOWS`) | Pemilik dapat menandai `no_show` dan memanggil nomor berikutnya dalam satu ketukan |
| **R-5** | Pemilik lupa menutup antrean di akhir hari sehingga nomor tidak reset besoknya | Sedang | Rendah | Jadwal `pg_cron` (`private.close_stale_sessions()`) setiap 00:00 WIB | RPC `open_queue` juga otomatis menutup sesi hari sebelumnya sebelum membuka sesi baru |
| **R-6** | Kebocoran data lintas akun atau eskalasi peran `customer` menjadi `owner` | Rendah | Tinggi | RLS ketat, `REVOKE ALL`, column-level `GRANT`, dan audit otomatis `gate:rls` & `audit:security` | Verifikasi ulang skrip audit setiap kali ada perubahan migrasi SQL |
| **R-7** | Batas email OTP bawaan Supabase tercapai saat pengujian/demo | Sedang | Sedang | Gunakan Custom SMTP (Resend) dan terapkan *cooldown* kirim ulang 60 detik di UI | Siapkan akun uji pra-verifikasi melalui `npm run seed:dev` untuk demo |
| **R-8** | Proyek Supabase Free Tier dijeda (*paused*) setelah 7 hari tidak aktif | Rendah | Sedang | Jalankan aktivitas/pengujian berkala minimal 3 hari sebelum demo | *Restore* manual proyek melalui dashboard Supabase (1–2 menit) |
| **R-9** | Kuota EAS Build gratis (15 build Android/bulan) habis | Sedang | Rendah | Jangan build ulang APK untuk perubahan kode JS/TS; gunakan Development Client yang sudah terpasang | Gunakan `eas build --local` bila kuota cloud habis |
| **R-10** | Pembengkakan scope fitur (multi-loket, foto, QR, dsb.) | Tinggi | Tinggi | Prioritas MoSCoW ketat dan *feature freeze* di P12 | Tunda fitur non-inti ke daftar pengembangan pasca-MVP |

---

## Pemetaan ke Indikator Kelulusan UAS Tahap 1

| Indikator | Bukti dalam proposal |
| :--- | :--- |
| **Masalah dirumuskan jelas dan spesifik** | Bagian 01: latar belakang UMKM, pain points PP-1 sampai PP-4, dua persona (Pelanggan & Pemilik Usaha), serta analisis kegagalan solusi konvensional |
| **Sumber data atau API legal dan layak secara teknis** | Bagian 04: due diligence seluruh layanan (Supabase, Expo Push, FCM, Sentry), evaluasi kepatuhan UU PDP No. 27/2022, dan *feasibility gate* dengan kriteria lulus serta rencana cadangan |
| **Cakupan MVP realistis dan terukur** | Bagian 03: pemisahan inti MVP dan fitur penguat, daftar eksplisit *in-scope* vs *out-of-scope*, definisi selesai, dan rencana kerja P09–P16 |
| **Acceptance criteria dapat diuji saat demonstrasi** | Bagian 02: kriteria numerik dan skenario uji terukur per user story US-01 sampai US-08 (konkurensi 20 tiket, RLS 0 baris, batas defer 2x, rate limit, mode pesawat/SQLite) |

---

## Bagian yang perlu dilengkapi

1. **Nama lengkap dan NIM** pada bagian kepala proposal.
2. **Hasil survei atau wawancara validasi persona** pada Bagian 1.4.
3. **Tangkapan layar / mockup layar aplikasi AntriYuk** pada Bagian 5.3 (Login, Beranda Pelanggan, Detail Usaha, Antrean Saya, Riwayat/Profil, Dasbor Pemilik, Ringkasan/Pengaturan).
4. **Identitas kontak pengelola** pada layar `app/kebijakan-privasi.tsx` (mengganti placeholder `[ISI NAMA PENGELOLA / TIM]`, `[ISI ALAMAT EMAIL KONTAK]`, dan `[ISI ALAMAT / PROGRAM STUDI]`) sebelum finalisasi APK.
