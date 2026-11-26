export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const HARI_INDONESIA = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const BULAN_INDONESIA = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

/**
 * Menghasilkan tanggal hari ini dalam zona waktu WIB (Asia/Jakarta, UTC+7)
 * dengan format YYYY-MM-DD agar selaras dengan `(now() at time zone 'Asia/Jakarta')::date` di Postgres.
 */
export function getTodayWibDateString(now: Date = new Date()): string {
  const wibTime = new Date(now.getTime() + WIB_OFFSET_MS);
  return wibTime.toISOString().slice(0, 10);
}

/**
 * Menggeser tanggal YYYY-MM-DD sebanyak `deltaDays` hari (mis. -1 untuk kemarin, +1 untuk besok).
 */
export function shiftWibDateString(dateStr: string, deltaDays: number): string {
  const baseUtc = new Date(`${dateStr}T00:00:00.000Z`);
  const shifted = new Date(baseUtc.getTime() + deltaDays * 24 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

/**
 * Memformat tanggal YYYY-MM-DD menjadi label ramah bahasa Indonesia (mis. "Selasa, 10 Nov 2026").
 */
export function formatWibDateLabel(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return dateStr;
  }
  const dayName = HARI_INDONESIA[parsed.getUTCDay()] ?? '';
  const dayNum = String(parsed.getUTCDate()).padStart(2, '0');
  const monthName = BULAN_INDONESIA[parsed.getUTCMonth()] ?? '';
  const year = parsed.getUTCFullYear();
  return `${dayName}, ${dayNum} ${monthName} ${year}`;
}

/**
 * Memformat timestamp ISO menjadi jam WIB singkat (mis. "14:05 WIB").
 */
export function formatWibTimeOnly(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  const hours = String(wib.getUTCHours()).padStart(2, '0');
  const minutes = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes} WIB`;
}

/**
 * Memformat timestamp ISO menjadi tanggal dan jam dalam zona waktu WIB (UTC+7).
 */
export function formatWibDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);

  const day = String(wib.getUTCDate()).padStart(2, '0');
  const month = BULAN_INDONESIA[wib.getUTCMonth()] ?? '';
  const year = wib.getUTCFullYear();
  const hours = String(wib.getUTCHours()).padStart(2, '0');
  const minutes = String(wib.getUTCMinutes()).padStart(2, '0');

  return `${day} ${month} ${year}, ${hours}:${minutes} WIB`;
}

/**
 * Memformat ISO timestamp menjadi "HH:mm" dalam zona waktu WIB (UTC+7).
 */
export function formatWibHourMinute(isoString: string | null | undefined): string {
  if (!isoString) {
    return '--:--';
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return '--:--';
  }
  const wib = new Date(parsed.getTime() + WIB_OFFSET_MS);
  const hours = String(wib.getUTCHours()).padStart(2, '0');
  const minutes = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Meng-escape karakter wildcard Postgres LIKE/ILIKE (%, _, dan \)
 * agar input pencarian pengguna diperlakukan sebagai teks biasa.
 */
export function escapeIlikePattern(raw: string): string {
  return raw.replace(/([\\%_])/g, '\\$1');
}

/**
 * Membentuk kalimat pengumuman suara (TTS) untuk nomor antrean yang dipanggil.
 */
export function formatQueueCallAnnouncement(
  ticketNumber: number,
  displayName: string
): string {
  const safeName = displayName.trim() || 'Pelanggan';
  return `Nomor antrean ${ticketNumber}, atas nama ${safeName}, silakan menuju loket.`;
}
