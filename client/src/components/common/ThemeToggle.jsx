import React from 'react';
import { motion } from 'framer-motion';
import { Sun, Moon } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore.js';

export default function ThemeToggle({ className = '' }) {
  const { settings, toggleTheme } = useSettingsStore();

  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      (typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches)));

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      className={`p-2 rounded-xl text-muted hover:text-primary hover:bg-hover transition flex items-center justify-center relative overflow-hidden ${className}`}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label="Toggle theme"
    >
      <motion.div
        key={isDark ? 'dark' : 'light'}
        initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        exit={{ rotate: 90, scale: 0.5, opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="flex items-center justify-center"
      >
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-300" />
        ) : (
          <Moon className="w-4 h-4 text-pulse-400" />
        )}
      </motion.div>
    </button>
  );
}
