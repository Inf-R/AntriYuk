/**
 * Pengelola status sesi & preload aset untuk animasi entrance 2 fase AntriYuk
 * (Fase 1: Splash "Cetak Tiket" -> Fase 2: Staggered Entrance Login).
 *
 * - Fase 1 hanya diputar sekali per cold start sesi (memori modul + sessionStorage di Web).
 * - Saat pengguna kembali dari Daftar / Lupa Sandi ke Login, Fase 1 dilewati dan langsung Fase 2.
 * - Untuk memutar ulang Fase 1 saat testing di Web:
 *   1) Jalankan `sessionStorage.removeItem('antriyuk_splash_shown_v1')` lalu refresh, atau
 *   2) Panggil `window.__resetAntriYukSplash()` lalu refresh, atau
 *   3) Tambahkan `?replaySplash=1` pada URL halaman Login.
 */
import { Image, ImageSourcePropType, Platform } from 'react-native';

export const SPLASH_SESSION_STORAGE_KEY = 'antriyuk_splash_shown_v1';

export const AUTH_CHARACTER_3D_IMAGE = require('../../assets/images/auth-character-3d.png');
export const AUTH_LAYER_CHARACTER_IMAGE = require('../../assets/images/auth-layer-character.png');
export const AUTH_LAYER_TICKET_IMAGE = require('../../assets/images/auth-layer-ticket.png');
export const AUTH_QUEUE_3D_IMAGE = require('../../assets/images/auth-queue-3d.png');

const PRELOAD_SOURCES: readonly ImageSourcePropType[] = [
  AUTH_CHARACTER_3D_IMAGE,
  AUTH_LAYER_CHARACTER_IMAGE,
  AUTH_LAYER_TICKET_IMAGE,
  AUTH_QUEUE_3D_IMAGE,
];

let hasPlayedInMemory = false;
let preloadPromise: Promise<void> | null = null;
let assetsPreloadedSync = false;

function hasReplayQueryParam(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return false;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('replaySplash') === '1';
  } catch {
    return false;
  }
}

/**
 * Menentukan apakah Fase 1 Splash harus diputar pada mount Login saat ini.
 */
export function shouldPlaySplashIntro(): boolean {
  if (hasReplayQueryParam()) {
    return !hasPlayedInMemory;
  }
  if (hasPlayedInMemory) {
    return false;
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      if (window.sessionStorage.getItem(SPLASH_SESSION_STORAGE_KEY) === '1') {
        hasPlayedInMemory = true;
        return false;
      }
    } catch {
      // Abaikan bila sessionStorage dibatasi browser
    }
  }
  return true;
}

/**
 * Menandai Fase 1 Splash sudah selesai/dilewati dalam sesi aktif.
 */
export function markSplashIntroPlayed(): void {
  hasPlayedInMemory = true;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(SPLASH_SESSION_STORAGE_KEY, '1');
    } catch {
      // Abaikan bila sessionStorage dibatasi browser
    }
  }
}

/**
 * Mereset status sesi Splash agar Fase 1 dapat diputar ulang saat testing.
 */
export function resetSplashSession(): void {
  hasPlayedInMemory = false;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(SPLASH_SESSION_STORAGE_KEY);
    } catch {
      // Abaikan bila sessionStorage dibatasi browser
    }
  }
}

// Daftarkan helper testing ringan di global Web bila tersedia
if (Platform.OS === 'web' && typeof globalThis !== 'undefined') {
  const win = globalThis as typeof globalThis & {
    __resetAntriYukSplash?: () => void;
  };
  win.__resetAntriYukSplash = resetSplashSession;
}

function resolveAssetUri(source: ImageSourcePropType): string | null {
  if (typeof source === 'string') {
    return source;
  }
  if (
    typeof source === 'object' &&
    source !== null &&
    !Array.isArray(source) &&
    'uri' in source &&
    typeof source.uri === 'string'
  ) {
    return source.uri;
  }
  if (typeof Image.resolveAssetSource === 'function') {
    const resolved = Image.resolveAssetSource(source);
    if (resolved?.uri) {
      return resolved.uri;
    }
  }
  return null;
}

function preloadSingleUri(uri: string): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.Image === 'function') {
    return new Promise<void>((resolve) => {
      const img = new window.Image();
      const finish = () => resolve();
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(finish).catch(finish);
        } else {
          finish();
        }
      };
      img.onerror = finish;
      img.src = uri;
      if (img.complete) {
        finish();
      }
    });
  }

  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    return Image.prefetch(uri)
      .then(() => undefined)
      .catch(() => undefined);
  }

  return Promise.resolve();
}

export function areSplashAssetsPreloaded(): boolean {
  return assetsPreloadedSync;
}

/**
 * Mem-preload seluruh aset ilustrasi 3D sebelum Fase 1 dimulai untuk mencegah kedipan gambar.
 * Dilengkapi batas tunggu aman (1200ms) agar tidak pernah memblokir layar bila jaringan lambat.
 */
export function preloadSplashAssets(): Promise<void> {
  if (assetsPreloadedSync) {
    return Promise.resolve();
  }
  if (preloadPromise) {
    return preloadPromise;
  }

  const uris = PRELOAD_SOURCES.map(resolveAssetUri).filter(
    (uri): uri is string => Boolean(uri)
  );

  if (uris.length === 0) {
    assetsPreloadedSync = true;
    return Promise.resolve();
  }

  const loadAll = Promise.all(uris.map(preloadSingleUri)).then(() => undefined);
  const timeoutGuard = new Promise<void>((resolve) => {
    setTimeout(resolve, 1200);
  });

  preloadPromise = Promise.race([loadAll, timeoutGuard]).then(() => {
    assetsPreloadedSync = true;
  });

  return preloadPromise;
}
