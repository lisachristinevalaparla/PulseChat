import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  MessageSquare,
  LayoutDashboard,
  User,
  Settings,
  Zap,
} from 'lucide-react';
import { useMotionSettings } from '../../hooks/useMotionSettings.js';

const NAV_ITEMS = [
  { label: 'Chats', path: '/chat', icon: MessageSquare },
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Profile', path: '/profile', icon: User },
  { label: 'Settings', path: '/settings', icon: Settings },
];

export default function AppShell({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { reducedMotion } = useMotionSettings();

  const isActive = (path) => {
    if (path === '/profile') {
      return location.pathname === '/profile' || location.pathname.startsWith('/u/');
    }
    return location.pathname === path;
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-app text-primary">
      {/* ── Desktop Icon Rail ─────────────────────────────────────────────── */}
      <aside
        id="tour-nav-rail"
        aria-label="Primary navigation"
        className="hidden md:flex flex-col items-center justify-between w-16 py-4 bg-rail border-r border-border flex-shrink-0 z-30"
      >
        <div className="flex flex-col items-center gap-5 w-full">
          <button
            type="button"
            onClick={() => navigate('/chat')}
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-pulse-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-pulse-600/25"
            title="Pulse"
          >
            <Zap className="w-5 h-5 text-primary" />
          </button>

          <nav className="flex flex-col items-center gap-2 w-full px-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  title={item.label}
                  aria-label={item.label}
                  className={`relative w-full h-11 rounded-xl flex items-center justify-center transition ${
                    active ? 'text-primary' : 'text-muted hover:text-primary hover:bg-hover'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={reducedMotion ? undefined : 'rail-active-indicator'}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-pulse-600/25 border border-pulse-500/40"
                    />
                  )}
                  <Icon className="w-5 h-5 relative z-10" />
                </button>
              );
            })}
          </nav>
        </div>

        <div className="text-[10px] text-muted font-mono">⌘K</div>
      </aside>

      {/* ── Main Route Content ────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 h-full overflow-y-auto pb-16 md:pb-0">
        {children}
      </div>

      {/* ── Mobile Bottom Tab Bar ─────────────────────────────────────────── */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-sidebar/95 backdrop-blur-xl border-t border-border flex items-center justify-around px-2"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl transition ${
                active ? 'text-pulse-400' : 'text-muted hover:text-primary'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={reducedMotion ? undefined : 'mobile-active-indicator'}
                  className="absolute -top-1.5 w-6 h-1 rounded-full bg-pulse-500"
                />
              )}
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
