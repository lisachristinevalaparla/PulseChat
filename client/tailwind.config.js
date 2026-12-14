/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class', // toggle via adding/removing 'dark' class on <html>
  theme: {
    extend: {
      colors: {
        // Semantic theme tokens
        app: 'rgb(var(--bg-app) / <alpha-value>)',
        sidebar: 'rgb(var(--bg-sidebar) / <alpha-value>)',
        rail: 'rgb(var(--bg-rail) / <alpha-value>)',
        panel: 'rgb(var(--bg-panel) / <alpha-value>)',
        card: 'rgb(var(--bg-card) / <alpha-value>)',
        input: 'rgb(var(--bg-input) / <alpha-value>)',
        'bubble-received': 'rgb(var(--bg-bubble-received) / <alpha-value>)',
        primary: 'rgb(var(--text-primary) / <alpha-value>)',
        secondary: 'rgb(var(--text-secondary) / <alpha-value>)',
        muted: 'rgb(var(--text-muted) / <alpha-value>)',
        border: 'rgb(var(--border) / <alpha-value>)',
        hover: 'rgb(var(--hover) / <alpha-value>)',

        // Brand palette with dynamic CSS variable fallback tokens
        pulse: {
          50: '#f0f4ff',
          100: '#e0eaff',
          200: '#c7d7fe',
          300: '#a5b8fc',
          400: 'rgb(var(--color-primary-light, 129 140 248) / <alpha-value>)',
          500: 'rgb(var(--color-primary, 99 102 241) / <alpha-value>)',
          600: 'rgb(var(--color-primary-hover, 79 70 229) / <alpha-value>)',
          700: 'rgb(var(--color-primary-dark, 67 56 202) / <alpha-value>)',
          800: '#3730a3',
          900: '#312e81',
          DEFAULT: 'rgb(var(--color-primary, 99 102 241) / <alpha-value>)',
        },
        accent: {
          400: 'rgb(var(--color-primary-light, 129 140 248) / <alpha-value>)',
          500: 'rgb(var(--color-primary, 99 102 241) / <alpha-value>)',
          600: 'rgb(var(--color-primary-hover, 79 70 229) / <alpha-value>)',
          700: 'rgb(var(--color-primary-dark, 67 56 202) / <alpha-value>)',
          DEFAULT: 'rgb(var(--color-primary, 99 102 241) / <alpha-value>)',
        },
        surface: {
          DEFAULT: 'rgb(var(--bg-app) / <alpha-value>)',
          card: 'rgb(var(--bg-card) / <alpha-value>)',
          border: 'rgb(var(--border) / <alpha-value>)',
          light: '#f8fafc',
          dark: 'rgb(var(--bg-sidebar) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      backdropBlur: {
        xs: '2px',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in': 'slideIn 0.25s ease-out',
        'pulse-dot': 'pulseDot 2s infinite',
      },
      keyframes: {
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: {
          from: { opacity: 0, transform: 'translateY(16px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        slideIn: {
          from: { opacity: 0, transform: 'translateX(-16px)' },
          to: { opacity: 1, transform: 'translateX(0)' },
        },
        pulseDot: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.4 } },
      },
    },
  },
  plugins: [],
};
