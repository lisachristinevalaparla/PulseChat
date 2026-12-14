import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command } from 'cmdk';
import {
  Search,
  MessageSquare,
  User,
  Settings,
  LayoutDashboard,
  SunMoon,
  LogOut,
  Users,
  Keyboard,
  Clock,
  X,
} from 'lucide-react';
import { axiosInstance } from '../../lib/axios.js';
import { useAuthStore } from '../../store/authStore.js';
import { useChatStore } from '../../store/chatStore.js';
import { useSettingsStore } from '../../store/settingsStore.js';

const RECENT_KEY = 'pulse_cmdk_recent';

function loadRecents() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRecent(item) {
  try {
    const prev = loadRecents().filter((r) => r.id !== item.id);
    localStorage.setItem(RECENT_KEY, JSON.stringify([item, ...prev].slice(0, 5)));
  } catch {
    // ignore
  }
}

const SHORTCUTS = [
  { keys: 'Ctrl / Cmd + K', desc: 'Open command palette' },
  { keys: 'Ctrl / Cmd + /', desc: 'Show keyboard shortcuts' },
  { keys: 'Alt + ↑ / ↓', desc: 'Switch between conversations' },
  { keys: 'Esc', desc: 'Close active panel or modal' },
];

export default function CommandPalette() {
  const navigate = useNavigate();
  const { authUser, logout } = useAuthStore();
  const { conversations, activeConversation, setActiveConversation } = useChatStore();
  const { settings, updateSetting } = useSettingsStore();

  const [open, setOpen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [users, setUsers] = useState([]);
  const [recents, setRecents] = useState(loadRecents);

  // Fetch users when palette opens
  useEffect(() => {
    if (!open || !authUser) return;
    axiosInstance
      .get('/users')
      .then(({ data }) => setUsers(data.users || []))
      .catch(() => {});
  }, [open, authUser]);

  // Global keyboard shortcuts
  useEffect(() => {
    if (!authUser) return;

    const handleKeyDown = (e) => {
      const mod = e.ctrlKey || e.metaKey;

      // Ctrl/Cmd + K -> toggle Command Palette
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowShortcuts(false);
        setOpen((v) => !v);
        return;
      }

      // Ctrl/Cmd + / -> toggle Shortcut Cheat-Sheet
      if (mod && e.key === '/') {
        e.preventDefault();
        setOpen(false);
        setShowShortcuts((v) => !v);
        return;
      }

      // Esc -> close panels
      if (e.key === 'Escape') {
        if (open) setOpen(false);
        if (showShortcuts) setShowShortcuts(false);
        return;
      }

      // Alt+Up / Alt+Down -> switch between chats
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        if (!conversations || conversations.length === 0) return;
        e.preventDefault();
        const currentIdx = conversations.findIndex(
          (c) => c._id === activeConversation?._id
        );
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          currentIdx === -1
            ? 0
            : (currentIdx + delta + conversations.length) % conversations.length;
        setActiveConversation(conversations[nextIdx]);
        navigate('/chat');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authUser, open, showShortcuts, conversations, activeConversation, setActiveConversation, navigate]);

  const runAndRecord = useCallback((recentItem, fn) => {
    if (recentItem) {
      saveRecent(recentItem);
      setRecents(loadRecents());
    }
    setOpen(false);
    fn();
  }, []);

  if (!authUser) return null;

  const getChatLabel = (conv) => {
    if (conv.isGroup) return conv.groupName || 'Group Chat';
    const other = conv.participants?.find(
      (p) => (p._id || p).toString() !== authUser._id?.toString()
    );
    return other?.name || 'Direct Chat';
  };

  return (
    <>
      {/* ── Command Palette Glass Modal ──────────────────────────────────── */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl glass border border-border bg-sidebar/95 shadow-2xl overflow-hidden"
          >
            <Command label="Command Palette" className="w-full">
              <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border">
                <Search className="w-4 h-4 text-muted flex-shrink-0" />
                <Command.Input
                  autoFocus
                  placeholder="Search chats, users, or actions…"
                  className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                />
                <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-input text-muted">
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-80 overflow-y-auto p-2 space-y-2">
                <Command.Empty className="py-8 text-center text-xs text-muted">
                  No matching results.
                </Command.Empty>

                {recents.length > 0 && (
                  <Command.Group
                    heading="Recent"
                    className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:text-muted"
                  >
                    {recents.map((r) => (
                      <Command.Item
                        key={r.id}
                        value={`recent ${r.label}`}
                        onSelect={() => {
                          setOpen(false);
                          if (r.path) navigate(r.path);
                        }}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-secondary cursor-pointer aria-selected:bg-pulse-600/30 aria-selected:text-white"
                      >
                        <Clock className="w-3.5 h-3.5 text-muted" />
                        <span>{r.label}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                <Command.Group
                  heading="Actions"
                  className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:text-muted"
                >
                  <Command.Item
                    value="toggle theme dark light"
                    onSelect={() =>
                      runAndRecord(
                        { id: 'act-theme', label: 'Toggle theme' },
                        () =>
                          updateSetting(
                            'theme',
                            settings.theme === 'dark' ? 'light' : 'dark'
                          )
                      )
                    }
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-secondary cursor-pointer aria-selected:bg-pulse-600/30 aria-selected:text-white"
                  >
                    <SunMoon className="w-4 h-4 text-pulse-400" />
                    <span>Toggle theme</span>
                  </Command.Item>

                  <Command.Item
                    value="go to dashboard analytics"
                    onSelect={() =>
                      runAndRecord(
                        { id: 'act-dash', label: 'Go to Dashboard', path: '/dashboard' },
                        () => navigate('/dashboard')
                      )
                    }
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-secondary cursor-pointer aria-selected:bg-pulse-600/30 aria-selected:text-white"
                  >
                    <LayoutDashboard className="w-4 h-4 text-pulse-400" />
                    <span>Go to dashboard</span>
                  </Command.Item>

                  <Command.Item
                    value="open settings preferences"
                    onSelect={() =>
                      runAndRecord(
                        { id: 'act-settings', label: 'Open Settings', path: '/settings' },
                        () => navigate('/settings')
                      )
                    }
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-secondary cursor-pointer aria-selected:bg-pulse-600/30 aria-selected:text-white"
                  >
                    <Settings className="w-4 h-4 text-pulse-400" />
                    <span>Open settings</span>
                  </Command.Item>

                  <Command.Item
                    value="new group chat"
                    onSelect={() =>
                      runAndRecord(
                        { id: 'act-chat', label: 'New group / Chats', path: '/chat' },
                        () => navigate('/chat')
                      )
                    }
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-secondary cursor-pointer aria-selected:bg-pulse-600/30 aria-selected:text-white"
                  >
                    <Users className="w-4 h-4 text-pulse-400" />
                    <span>New group</span>
                  </Command.Item>

                  <Command.Item
                    value="keyboard shortcuts cheat sheet"
                    onSelect={() => {
                      setOpen(false);
                      setShowShortcuts(true);
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-secondary cursor-pointer aria-selected:bg-pulse-600/30 aria-selected:text-white"
                  >
                    <Keyboard className="w-4 h-4 text-pulse-400" />
                    <span>Keyboard shortcuts</span>
                  </Command.Item>

                  <Command.Item
                    value="logout sign out"
                    onSelect={() => {
                      setOpen(false);
                      logout();
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-rose-300 cursor-pointer aria-selected:bg-rose-500/20 aria-selected:text-rose-200"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </Command.Item>
                </Command.Group>

                {conversations.length > 0 && (
                  <Command.Group
                    heading="Chats"
                    className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:text-muted"
                  >
                    {conversations.slice(0, 8).map((conv) => {
                      const label = getChatLabel(conv);
                      return (
                        <Command.Item
                          key={conv._id}
                          value={`chat ${label}`}
                          onSelect={() =>
                            runAndRecord(
                              { id: `chat-${conv._id}`, label, path: '/chat' },
                              () => {
                                setActiveConversation(conv);
                                navigate('/chat');
                              }
                            )
                          }
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-secondary cursor-pointer aria-selected:bg-pulse-600/30 aria-selected:text-white"
                        >
                          <MessageSquare className="w-4 h-4 text-emerald-400" />
                          <span>{label}</span>
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                )}

                {users.length > 0 && (
                  <Command.Group
                    heading="Users"
                    className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:text-muted"
                  >
                    {users.slice(0, 8).map((u) => (
                      <Command.Item
                        key={u._id}
                        value={`user ${u.name} ${u.username}`}
                        onSelect={() =>
                          runAndRecord(
                            {
                              id: `user-${u._id}`,
                              label: `${u.name} (@${u.username})`,
                              path: `/u/${u.username}`,
                            },
                            () => navigate(`/u/${u.username}`)
                          )
                        }
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-secondary cursor-pointer aria-selected:bg-pulse-600/30 aria-selected:text-white"
                      >
                        <User className="w-4 h-4 text-sky-400" />
                        <span>
                          {u.name}{' '}
                          <span className="text-muted">@{u.username}</span>
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
              </Command.List>
            </Command>
          </div>
        </div>
      )}

      {/* ── Keyboard Shortcut Cheat-Sheet Modal ──────────────────────────── */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl glass border border-border bg-sidebar/95 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-primary flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-pulse-400" />
                Keyboard Shortcuts
              </h3>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="p-1 rounded-lg text-muted hover:text-primary hover:bg-hover"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {SHORTCUTS.map((s) => (
                <div
                  key={s.keys}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-border last:border-0"
                >
                  <span className="text-secondary">{s.desc}</span>
                  <kbd className="px-2 py-1 rounded-lg bg-input border border-border text-secondary font-mono text-[11px]">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
