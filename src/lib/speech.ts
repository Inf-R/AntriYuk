import { Platform, Vibration } from 'react-native';

interface ExpoSpeechModule {
  speak?: (text: string, options?: Record<string, unknown>) => void;
  stop?: () => void;
}

export interface SpeakQueueResult {
  spoken: boolean;
  usedFallbackVibration: boolean;
}

function getExpoSpeechModule(): ExpoSpeechModule | null {
  if (Platform.OS === 'web') {
    return null;
  }
  try {
    // Lazy require agar APK Development Build lama tidak crash bila modul native belum di-rebuild
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-speech') as ExpoSpeechModule | undefined;
    if (mod && typeof mod.speak === 'function') {
      return mod;
    }
    return null;
  } catch {
    return null;
  }
}

export function formatQueueCallAnnouncement(
  ticketNumber: number,
  displayName: string
): string {
  const safeName = displayName.trim() || 'Pelanggan';
  return `Nomor antrean ${ticketNumber}, atas nama ${safeName}, silakan menuju loket.`;
}

export function isVoiceCallSupported(): boolean {
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }
  return getExpoSpeechModule() !== null;
}

export function speakQueueCall(
  ticketNumber: number,
  displayName: string
): SpeakQueueResult {
  const announcement = formatQueueCallAnnouncement(ticketNumber, displayName);

  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(announcement);
        utterance.lang = 'id-ID';
        utterance.rate = 0.95;
        window.speechSynthesis.speak(utterance);
        return { spoken: true, usedFallbackVibration: false };
      }
    } catch {
      // Lanjut ke fallback getaran
    }
  } else {
    const speech = getExpoSpeechModule();
    if (speech?.speak) {
      try {
        speech.stop?.();
        speech.speak(announcement, {
          language: 'id-ID',
          rate: 0.92,
          pitch: 1.0,
        });
        return { spoken: true, usedFallbackVibration: false };
      } catch {
        // Lanjut ke fallback getaran
      }
    }
  }

  try {
    Vibration.vibrate([0, 120, 60, 120]);
    return { spoken: false, usedFallbackVibration: true };
  } catch {
    return { spoken: false, usedFallbackVibration: false };
  }
}

export function stopQueueAnnouncement(): void {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Abaikan
    }
    return;
  }

  const speech = getExpoSpeechModule();
  try {
    speech?.stop?.();
  } catch {
    // Abaikan
  }
}
