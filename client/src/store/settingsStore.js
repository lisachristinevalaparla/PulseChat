import { create } from 'zustand';
import { axiosInstance } from '../lib/axios.js';
import toast from 'react-hot-toast';

export const DEFAULT_SETTINGS = {
  theme: 'dark', // 'dark' | 'light' | 'system'
  accentColor: 'violet', // 'violet' | 'emerald' | 'rose' | 'amber' | 'sky'
  enterToSend: true,
  readReceipts: true,
  lastSeenVisibility: 'everyone',
  onlineStatusVisible: true,
  notificationsEnabled: true,
  notificationSound: true,
  chatWallpaper: 'default',
  fontSize: 'md', // 'sm' | 'md' | 'lg'
  reducedMotion: false,
  enable3DEffects: true,
  compactMode: false,
};

export const ACCENT_PALETTES = {
  violet: {
    name: 'Violet',
    primary: '99 102 241',       // #6366f1
    hover: '79 70 229',          // #4f46e5
    light: '129 140 248',        // #818cf8
    dark: '67 56 202',           // #4338ca
    hex: '#6366f1',
  },
  emerald: {
    name: 'Emerald',
    primary: '16 185 129',       // #10b981
    hover: '5 150 105',          // #059669
    light: '52 211 153',         // #34d399
    dark: '4 120 87',            // #047857
    hex: '#10b981',
  },
  rose: {
    name: 'Rose',
    primary: '244 63 94',        // #f43f5e
    hover: '225 29 72',          // #e11d48
    light: '251 113 133',        // #fb7185
    dark: '190 18 60',           // #be123c
    hex: '#f43f5e',
  },
  amber: {
    name: 'Amber',
    primary: '245 158 11',       // #f59e0b
    hover: '217 119 6',          // #d97706
    light: '251 191 36',         // #fbbf24
    dark: '180 83 9',            // #b45309
    hex: '#f59e0b',
  },
  sky: {
    name: 'Sky',
    primary: '14 165 233',       // #0ea5e9
    hover: '2 132 199',          // #0284c7
    light: '56 189 248',         // #38bdf8
    dark: '3 105 161',           // #0369a1
    hex: '#0ea5e9',
  },
};

/**
 * Applies all user settings directly to document.documentElement:
 * - Theme: adds or removes 'dark' class (supports 'system' via prefers-color-scheme).
 * - Accent Color: sets CSS variables (--color-primary, --accent-500, etc.).
 * - Font Size: alters root font-size ('sm': 14px, 'md': 16px, 'lg': 18px).
 * - Compact Mode: adds or removes 'compact' class.
 */
export function applySettingsToDocument(settings = DEFAULT_SETTINGS) {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;

  // 1. Theme application (dark / light / system)
  const theme = settings.theme || 'dark';
  const isDark =
    theme === 'system'
      ? (window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? true)
      : theme === 'dark';

  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  // 2. Accent color CSS variables
  const accentKey = settings.accentColor || 'violet';
  const palette = ACCENT_PALETTES[accentKey] || ACCENT_PALETTES.violet;

  root.style.setProperty('--color-primary', palette.primary);
  root.style.setProperty('--color-primary-hover', palette.hover);
  root.style.setProperty('--color-primary-light', palette.light);
  root.style.setProperty('--color-primary-dark', palette.dark);
  root.style.setProperty('--accent-400', `rgb(${palette.light})`);
  root.style.setProperty('--accent-500', `rgb(${palette.primary})`);
  root.style.setProperty('--accent-600', `rgb(${palette.hover})`);
  root.style.setProperty('--accent-700', `rgb(${palette.dark})`);

  // 3. Root font size
  const fontSize = settings.fontSize || 'md';
  if (fontSize === 'sm') {
    root.style.fontSize = '14px';
  } else if (fontSize === 'lg') {
    root.style.fontSize = '18px';
  } else {
    root.style.fontSize = '16px';
  }

  // 4. Compact mode class
  if (settings.compactMode) {
    root.classList.add('compact');
  } else {
    root.classList.remove('compact');
  }

  // 5. Reduced motion class (honors setting or OS preference)
  const isReducedMotion =
    Boolean(settings.reducedMotion) ||
    (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);
  if (isReducedMotion) {
    root.classList.add('reduced-motion');
  } else {
    root.classList.remove('reduced-motion');
  }

  // 6. 3D effects class
  if (settings.enable3DEffects === false) {
    root.classList.add('no-3d');
  } else {
    root.classList.remove('no-3d');
  }
}

const getInitialSettings = () => {
  try {
    const savedTheme = typeof localStorage !== 'undefined' ? localStorage.getItem('pulse_theme_pref') : null;
    if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
      return { ...DEFAULT_SETTINGS, theme: savedTheme };
    }
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS;
};

const initialSettings = getInitialSettings();
applySettingsToDocument(initialSettings);

/**
 * Global Settings Store (Zustand)
 */
export const useSettingsStore = create((set, get) => ({
  settings: initialSettings,
  isLoading: false,

  // ── 1. Fetch settings from backend ─────────────────────────────────────────
  fetchSettings: async () => {
    set({ isLoading: true });
    try {
      const { data } = await axiosInstance.get('/settings');
      if (data?.success && data?.settings) {
        const merged = { ...DEFAULT_SETTINGS, ...data.settings };
        set({ settings: merged });
        applySettingsToDocument(merged);
        return merged;
      }
    } catch {
      // If unauthenticated or offline, apply current defaults
      applySettingsToDocument(get().settings);
    } finally {
      set({ isLoading: false });
    }
  },

  // ── 2. Reset settings on logout ───────────────────────────────────────────
  resetSettings: () => {
    set({ settings: DEFAULT_SETTINGS });
    applySettingsToDocument(DEFAULT_SETTINGS);
  },

  // ── 3. Optimistic setting update with rollback ─────────────────────────────
  updateSetting: async (key, value) => {
    const prevSettings = get().settings;
    const updatedSettings = { ...prevSettings, [key]: value };

    // Update UI immediately (optimistic) and persist theme locally so it survives refresh even when logged out
    if (key === 'theme' && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('pulse_theme_pref', value);
      } catch {
        // ignore
      }
    }
    set({ settings: updatedSettings });
    applySettingsToDocument(updatedSettings);

    try {
      const { data } = await axiosInstance.patch('/settings', { [key]: value });
      if (data?.settings) {
        const confirmed = { ...DEFAULT_SETTINGS, ...data.settings };
        set({ settings: confirmed });
        applySettingsToDocument(confirmed);
      }
    } catch (err) {
      // If unauthenticated (401), keep local theme without rolling back
      if (err?.response?.status === 401) return;
      // Rollback on failure
      console.error(`Failed to update setting "${key}":`, err);
      set({ settings: prevSettings });
      applySettingsToDocument(prevSettings);
      toast.error('Failed to save setting');
      throw err;
    }
  },

  // ── 4. Theme Toggle with View Transitions circular reveal ──────────────────
  toggleTheme: async (event) => {
    const currentTheme = get().settings.theme;
    const isCurrentlyDark =
      currentTheme === 'dark' ||
      (currentTheme === 'system' &&
        (window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? true));

    const nextTheme = isCurrentlyDark ? 'light' : 'dark';

    // Plain fallback if View Transitions API is not supported
    if (!document.startViewTransition) {
      await get().updateSetting('theme', nextTheme);
      return;
    }

    // Coordinates of click event (defaults to center of screen if invoked without mouse event)
    const x = event?.clientX ?? window.innerWidth / 2;
    const y = event?.clientY ?? window.innerHeight / 2;

    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    try {
      const transition = document.startViewTransition(() => {
        get().updateSetting('theme', nextTheme);
      });

      await transition.ready;
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 450,
          easing: 'ease-in-out',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    } catch {
      // Ensure theme still applies if View Transition throws or is cancelled
      await get().updateSetting('theme', nextTheme);
    }
  },
}));
