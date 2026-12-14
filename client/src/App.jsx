import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { Zap } from 'lucide-react';
import LoginPage     from './pages/LoginPage.jsx';
import RegisterPage  from './pages/RegisterPage.jsx';
import ChatPage      from './pages/ChatPage.jsx';
import SettingsPage  from './pages/SettingsPage.jsx';
import ProfilePage   from './pages/ProfilePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LandingPage   from './pages/LandingPage.jsx';
import NotFoundPage  from './pages/NotFoundPage.jsx';
import AppShell      from './components/layout/AppShell.jsx';
import CommandPalette from './components/common/CommandPalette.jsx';
import { useAuthStore } from './store/authStore.js';
import { useCheckAuth } from './hooks/useCheckAuth.js';
import { useMotionSettings } from './hooks/useMotionSettings.js';
import { SocketProvider } from './context/SocketContext.jsx';
import OfflineBanner from './components/common/OfflineBanner.jsx';
import { useSettingsStore, applySettingsToDocument } from './store/settingsStore.js';
import { initCapacitorNative, syncNativeStatusBar } from './utils/capacitor.js';

/** Branded animated splash loader shown while /me rehydrates auth */
function AuthLoader({ reducedMotion }) {
  return (
    <div className="min-h-screen bg-app flex items-center justify-center">
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center gap-4"
      >
        <div className="relative flex items-center justify-center">
          {!reducedMotion && (
            <motion.div
              animate={{ scale: [1, 1.25, 1], opacity: [0.45, 0.15, 0.45] }}
              transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
              className="absolute w-16 h-16 rounded-2xl bg-pulse-500/30"
            />
          )}
          <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-pulse-500 to-indigo-600 flex items-center justify-center shadow-xl shadow-pulse-600/30">
            <Zap className="w-7 h-7 text-white" />
          </div>
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-base font-bold tracking-tight text-primary">Pulse</span>
          <span className="text-muted text-xs">Loading workspace…</span>
        </div>
      </motion.div>
    </div>
  );
}

/** Thin top progress bar triggered on route changes */
function RouteProgressBar({ pathname, reducedMotion }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 320);
    return () => clearTimeout(t);
  }, [pathname]);

  if (!visible) return null;

  return (
    <motion.div
      key={pathname}
      initial={reducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration: reducedMotion ? 0 : 0.28, ease: 'easeOut' }}
      style={{ transformOrigin: 'left', backgroundColor: 'var(--accent-500)' }}
      className="fixed top-0 left-0 right-0 h-[2.5px] z-[60] pointer-events-none"
    />
  );
}

export default function App() {
  const { authUser } = useAuthStore();
  const isCheckingAuth = useCheckAuth();
  const { reducedMotion } = useMotionSettings();
  const location = useLocation();

  useEffect(() => {
    useSettingsStore.getState().fetchSettings();
    const cleanupCapacitor = initCapacitorNative();
    syncNativeStatusBar(document.documentElement.classList.contains('dark'));

    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mediaQuery) return cleanupCapacitor;

    const handleSystemThemeChange = () => {
      const current = useSettingsStore.getState().settings;
      if (current.theme === 'system') {
        applySettingsToDocument(current);
        syncNativeStatusBar(document.documentElement.classList.contains('dark'));
      }
    };

    mediaQuery.addEventListener('change', handleSystemThemeChange);
    return () => {
      mediaQuery.removeEventListener('change', handleSystemThemeChange);
      cleanupCapacitor();
    };
  }, []);

  if (isCheckingAuth) return <AuthLoader reducedMotion={reducedMotion} />;

  const pageTransition = reducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 6 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -4 },
        transition: { duration: 0.18, ease: 'easeOut' },
      };

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
      <SocketProvider>
        <RouteProgressBar pathname={location.pathname} reducedMotion={reducedMotion} />
        <OfflineBanner />
        <CommandPalette />

        <AnimatePresence mode="wait">
          <motion.div key={location.pathname} {...pageTransition} className="min-h-screen">
            <Routes location={location}>
              {/* Public routes */}
              <Route
                path="/"
                element={authUser ? <Navigate to="/chat" replace /> : <LandingPage />}
              />
              <Route
                path="/login"
                element={!authUser ? <LoginPage /> : <Navigate to="/chat" replace />}
              />
              <Route
                path="/register"
                element={!authUser ? <RegisterPage /> : <Navigate to="/chat" replace />}
              />

              {/* Protected routes wrapped in AppShell (icon rail + mobile bottom bar) */}
              <Route
                path="/chat"
                element={
                  authUser ? (
                    <AppShell>
                      <ChatPage />
                    </AppShell>
                  ) : (
                    <Navigate to="/login" replace />
                  )
                }
              />
              <Route
                path="/dashboard"
                element={
                  authUser ? (
                    <AppShell>
                      <DashboardPage />
                    </AppShell>
                  ) : (
                    <Navigate to="/login" replace />
                  )
                }
              />
              <Route
                path="/settings"
                element={
                  authUser ? (
                    <AppShell>
                      <SettingsPage />
                    </AppShell>
                  ) : (
                    <Navigate to="/login" replace />
                  )
                }
              />
              <Route
                path="/profile"
                element={
                  authUser ? (
                    <AppShell>
                      <ProfilePage />
                    </AppShell>
                  ) : (
                    <Navigate to="/login" replace />
                  )
                }
              />
              <Route
                path="/u/:username"
                element={
                  authUser ? (
                    <AppShell>
                      <ProfilePage />
                    </AppShell>
                  ) : (
                    <Navigate to="/login" replace />
                  )
                }
              />

              {/* Playful 404 page */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </SocketProvider>
    </MotionConfig>
  );
}
