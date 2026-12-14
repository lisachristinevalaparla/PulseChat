import { useState, useEffect } from 'react';
import { useSettingsStore } from '../store/settingsStore.js';

/**
 * Custom hook to consume app-wide motion and 3D visual performance settings.
 *
 * Honors both user settings from useSettingsStore and OS prefers-reduced-motion:
 * - enable3DEffects: boolean (false = 3D canvases, tilt physics, and heavy spatial effects disabled)
 * - reducedMotion: boolean (true = transitions & animations simplified or disabled)
 * - shouldAnimate: boolean (!reducedMotion)
 * - getTransition: helper function returning zero-duration transition when reducedMotion is active
 */
export function useMotionSettings() {
  const settings = useSettingsStore((state) => state.settings);

  const [osPrefersReducedMotion, setOsPrefersReducedMotion] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const handleChange = (e) => {
      setOsPrefersReducedMotion(e.matches);
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    } else if (mediaQuery.addListener) {
      mediaQuery.addListener(handleChange);
      return () => mediaQuery.removeListener(handleChange);
    }
  }, []);

  const reducedMotion = Boolean(settings?.reducedMotion) || osPrefersReducedMotion;
  const enable3DEffects = Boolean(settings?.enable3DEffects ?? true);

  const getTransition = (fallback = { type: 'spring', stiffness: 300, damping: 25 }) => {
    if (reducedMotion) {
      return { duration: 0 };
    }
    return fallback;
  };

  return {
    enable3DEffects,
    reducedMotion,
    shouldAnimate: !reducedMotion,
    getTransition,
  };
}

export default useMotionSettings;
