/**
 * useReducedMotion — utilitas presentasi: true bila pengguna mengaktifkan
 * "Kurangi gerakan" di OS perangkat atau `prefers-reduced-motion: reduce` di browser Web.
 *
 * Contoh:
 *   const reduce = useReducedMotion();
 *   if (!reduce) Animated.timing(v, {...}).start();
 */
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

function getInitialWebReducedMotion(): boolean {
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(getInitialWebReducedMotion);

  useEffect(() => {
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReduced(mql.matches);
      const handleChange = (event: MediaQueryListEvent) => {
        setReduced(event.matches);
      };
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', handleChange);
        return () => mql.removeEventListener('change', handleChange);
      }
      return undefined;
    }

    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (mounted) setReduced(value);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (value) => {
        setReduced(value);
      }
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return reduced;
}
