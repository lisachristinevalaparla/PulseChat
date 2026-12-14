import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import MessageBubble from './MessageBubble.jsx';
import MessageComposer from './MessageComposer.jsx';
import GroupInfoDrawer from './GroupInfoDrawer.jsx';
import { useAuthStore } from '../../store/authStore.js';
import { useChatStore } from '../../store/chatStore.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { getWallpaperContainerClass } from '../../utils/wallpaper.js';
import {
  ArrowLeft,
  Users,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Loader2,
  Search,
  X,
} from 'lucide-react';

/**
 * Helper to format date header separators ("Today", "Yesterday", or "MMMM D, YYYY")
 */
function formatDateSeparator(isoDate) {
  if (!isoDate) return '';
  try {
    const d = new Date(isoDate);
    const now = new Date();

    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    if (isToday) return 'Today';

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
      d.getDate() === yesterday.getDate() &&
      d.getMonth() === yesterday.getMonth() &&
      d.getFullYear() === yesterday.getFullYear();

    if (isYesterday) return 'Yesterday';

    return d.toLocaleDateString([], {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  } catch {
    return '';
  }
}

/**
 * Format lastSeen time for offline users
 */
function formatLastSeen(lastSeen) {
  if (!lastSeen) return 'Offline';
  try {
    const d = new Date(lastSeen);
    const now = new Date();
    const diffHours = (now - d) / (1000 * 60 * 60);

    if (diffHours < 24) {
      return `Last seen today at ${d.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    }
    return `Last seen ${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  } catch {
    return 'Offline';
  }
}

export default function ConversationPanel({ onBack }) {
  const { authUser } = useAuthStore();
  const navigate = useNavigate();
  const {
    activeConversation,
    messages,
    typingUsers,
    onlineUsers,
    hasMoreMessages,
    fetchOlderMessages,
    isLoadingMessages,
    isLoadingOlderMessages,
  } = useChatStore();

  const chatWallpaper = useSettingsStore((state) => state.settings?.chatWallpaper) || 'default';
  const wallpaperClass = getWallpaperContainerClass(chatWallpaper);

  const [showGroupDrawer, setShowGroupDrawer] = useState(false);
  const [showScrollBottomPill, setShowScrollBottomPill] = useState(false);
  const [unreadNewCount, setUnreadNewCount] = useState(0);

  // In-conversation message search state
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const searchInputRef = useRef(null);

  const scrollContainerRef = useRef(null);
  const isAtBottomRef = useRef(true);
  const prevMessagesCountRef = useRef(0);

  const convId = activeConversation?._id;
  const convMessages = convId ? messages[convId] || [] : [];

  // Helper for participant in 1-to-1 conversation
  const getOtherParticipant = (conv) => {
    if (!conv) return null;
    if (conv.isGroup) {
      return {
        name: conv.groupName || 'Group Chat',
        avatar: conv.groupAvatar || '',
        isGroup: true,
      };
    }
    return (
      conv.participants?.find(
        (p) => (p._id || p).toString() !== authUser?._id?.toString()
      ) || {}
    );
  };

  const otherUser = getOtherParticipant(activeConversation);
  const isOtherOnline = otherUser?._id ? onlineUsers.includes(otherUser._id) : false;

  // Typing indicators in this conversation
  const activeTypingList = convId ? typingUsers[convId] || [] : [];
  const otherTypingUsers = activeTypingList.filter(
    (u) => u.userId !== authUser?._id?.toString()
  );

  // ── Scroll position handler ───────────────────────────────────────────────
  const handleScroll = async () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 120;
    isAtBottomRef.current = isNearBottom;

    if (isNearBottom) {
      setShowScrollBottomPill(false);
      setUnreadNewCount(0);
    }

    // Infinite scroll upward: when scrolled to top, fetch older messages
    if (scrollTop < 40 && hasMoreMessages[convId] && !isLoadingOlderMessages) {
      const prevScrollHeight = container.scrollHeight;
      const loadedCount = await fetchOlderMessages(convId);
      if (loadedCount > 0) {
        requestAnimationFrame(() => {
          container.scrollTop = container.scrollHeight - prevScrollHeight;
        });
      }
    }
  };

  // ── Auto-scroll to bottom or show "New messages ↓" pill ─────────────────────
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const newMessagesCount = convMessages.length;
    const prevCount = prevMessagesCountRef.current;
    prevMessagesCountRef.current = newMessagesCount;

    if (newMessagesCount === 0) return;

    // First load of conversation: scroll instantly to bottom
    if (prevCount === 0) {
      container.scrollTop = container.scrollHeight;
      isAtBottomRef.current = true;
      return;
    }

    // If new message arrived:
    if (newMessagesCount > prevCount) {
      if (isAtBottomRef.current) {
        // User was at bottom -> smooth scroll to bottom
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      } else {
        // User was scrolled up -> show "New messages ↓" pill
        setShowScrollBottomPill(true);
        setUnreadNewCount((prev) => prev + 1);
      }
    }
  }, [convMessages.length, convId]);

  const scrollToBottom = () => {
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      setShowScrollBottomPill(false);
      setUnreadNewCount(0);
      isAtBottomRef.current = true;
    }
  };

  const handleScrollToMessage = (targetMessageId) => {
    if (!targetMessageId) return;
    const el = document.getElementById(`msg-${targetMessageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-pulse-400', 'rounded-2xl');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-pulse-400', 'rounded-2xl');
      }, 1500);
    }
  };

  // ── In-conversation Message Search ───────────────────────────────────────
  const trimmedSearchQuery = searchQuery.trim().toLowerCase();
  const matchingMessages = React.useMemo(() => {
    if (!trimmedSearchQuery) return [];
    return convMessages.filter((m) => {
      if (m.deletedForEveryone) return false;
      const textMatch = m.text?.toLowerCase().includes(trimmedSearchQuery);
      const fileMatch = m.fileName?.toLowerCase().includes(trimmedSearchQuery);
      return Boolean(textMatch || fileMatch);
    });
  }, [convMessages, trimmedSearchQuery]);

  const handleNextMatch = () => {
    if (matchingMessages.length === 0) return;
    const nextIdx = (currentMatchIndex + 1) % matchingMessages.length;
    setCurrentMatchIndex(nextIdx);
    handleScrollToMessage(matchingMessages[nextIdx]._id);
  };

  const handlePrevMatch = () => {
    if (matchingMessages.length === 0) return;
    const prevIdx =
      (currentMatchIndex - 1 + matchingMessages.length) % matchingMessages.length;
    setCurrentMatchIndex(prevIdx);
    handleScrollToMessage(matchingMessages[prevIdx]._id);
  };

  const handleCloseSearch = () => {
    setIsSearching(false);
    setSearchQuery('');
    setCurrentMatchIndex(0);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) {
        handlePrevMatch();
      } else {
        handleNextMatch();
      }
    } else if (e.key === 'Escape') {
      handleCloseSearch();
    }
  };

  // When search query changes and finds results, scroll to first match
  useEffect(() => {
    if (trimmedSearchQuery && matchingMessages.length > 0) {
      setCurrentMatchIndex(0);
      handleScrollToMessage(matchingMessages[0]._id);
    }
  }, [trimmedSearchQuery]);

  // Reset search when active conversation changes
  useEffect(() => {
    handleCloseSearch();
  }, [convId]);

  // ── Compute Messages with Date Separators ─────────────────────────────────
  const itemsWithDividers = [];
  let lastDateKey = null;

  convMessages.forEach((msg) => {
    if (msg.createdAt) {
      const dateKey = new Date(msg.createdAt).toDateString();
      if (dateKey !== lastDateKey) {
        itemsWithDividers.push({
          type: 'date_divider',
          date: msg.createdAt,
          id: `divider-${dateKey}`,
        });
        lastDateKey = dateKey;
      }
    }
    itemsWithDividers.push({
      type: 'message',
      message: msg,
      id: msg._id,
    });
  });

  return (
    <div className="flex-1 flex flex-col h-full bg-app relative overflow-hidden select-none">
      {/* ── Conversation Header ─────────────────────────────────────────── */}
      <header className="p-3.5 border-b border-border bg-sidebar/90 backdrop-blur-md flex items-center justify-between z-10 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          {/* Mobile Back Button */}
          <button
            onClick={onBack}
            className="md:hidden p-1.5 -ml-1 text-secondary hover:text-primary rounded-lg transition"
            title="Back to chats"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* Avatar with online dot */}
          <div
            onClick={() => {
              if (activeConversation.isGroup) {
                setShowGroupDrawer(true);
              } else if (otherUser?.username) {
                navigate(`/u/${otherUser.username}`);
              }
            }}
            className={`relative flex-shrink-0 ${
              activeConversation.isGroup || otherUser?.username
                ? 'cursor-pointer'
                : ''
            }`}
          >
            {activeConversation.isGroup ? (
              <div className="w-10 h-10 rounded-full bg-pulse-600/30 border border-pulse-500/40 flex items-center justify-center font-bold text-pulse-300">
                {activeConversation.groupName?.charAt(0)?.toUpperCase() || 'G'}
              </div>
            ) : (
              <img
                src={
                  otherUser?.avatar ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    otherUser?.name || 'User'
                  )}&background=6366f1&color=fff`
                }
                alt={otherUser?.name}
                className="w-10 h-10 rounded-full object-cover border border-border"
              />
            )}

            {isOtherOnline && !activeConversation.isGroup && (
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-app animate-pulse" />
            )}
          </div>

          {/* Name & Live Status Subtitle */}
          <div
            onClick={() => {
              if (activeConversation.isGroup) {
                setShowGroupDrawer(true);
              } else if (otherUser?.username) {
                navigate(`/u/${otherUser.username}`);
              }
            }}
            className={`truncate ${
              activeConversation.isGroup || otherUser?.username ? 'cursor-pointer' : ''
            }`}
          >
            <h3 className="text-sm font-bold text-primary truncate flex items-center gap-1.5">
              <span>{otherUser?.name}</span>
            </h3>

            {otherTypingUsers.length > 0 ? (
              <p className="text-xs text-pulse-400 font-medium flex items-center gap-1.5">
                <span className="inline-flex items-center gap-0.5">
                  <span className="w-1 h-1 rounded-full bg-pulse-400 animate-bounce" />
                  <span className="w-1 h-1 rounded-full bg-pulse-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1 h-1 rounded-full bg-pulse-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                </span>
                <span>
                  {otherTypingUsers.map((u) => u.username).join(', ')} is typing…
                </span>
              </p>
            ) : activeConversation.isGroup ? (
              <p className="text-xs text-muted truncate">
                {activeConversation.participants?.length || 0} members • Tap for info
              </p>
            ) : isOtherOnline ? (
              <p className="text-xs text-emerald-400 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>Online</span>
              </p>
            ) : (
              <p className="text-xs text-muted truncate">
                {formatLastSeen(otherUser?.lastSeen)}
              </p>
            )}
          </div>
        </div>

        {/* ── Header Actions: Search & Group Info ────────────────────── */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {isSearching ? (
            <div className="flex items-center gap-1.5 bg-input border border-border rounded-xl px-2.5 py-1 animate-fade-in shadow-inner">
              <Search className="w-3.5 h-3.5 text-muted flex-shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentMatchIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search chat…"
                className="w-24 sm:w-44 bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
              />

              {/* Match Counter */}
              {trimmedSearchQuery && (
                <span className="text-[10px] text-secondary font-medium whitespace-nowrap px-1 border-l border-border">
                  {matchingMessages.length > 0
                    ? `${currentMatchIndex + 1}/${matchingMessages.length}`
                    : '0 found'}
                </span>
              )}

              {/* Match Navigation (Up = Previous, Down = Next) */}
              <button
                type="button"
                disabled={matchingMessages.length === 0}
                onClick={handlePrevMatch}
                className="p-0.5 rounded text-muted hover:text-primary disabled:opacity-20 disabled:cursor-not-allowed transition"
                title="Previous match (Shift+Enter)"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                disabled={matchingMessages.length === 0}
                onClick={handleNextMatch}
                className="p-0.5 rounded text-muted hover:text-primary disabled:opacity-20 disabled:cursor-not-allowed transition"
                title="Next match (Enter)"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {/* Close Search */}
              <button
                type="button"
                onClick={handleCloseSearch}
                className="p-0.5 rounded text-muted hover:text-primary transition ml-0.5"
                title="Close search (Esc)"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsSearching(true);
                setTimeout(() => searchInputRef.current?.focus(), 50);
              }}
              className="p-2 text-muted hover:text-primary hover:bg-hover rounded-xl transition"
              title="Search in conversation"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {activeConversation.isGroup && (
            <button
              onClick={() => setShowGroupDrawer(true)}
              className="p-2 text-muted hover:text-primary hover:bg-hover rounded-xl transition flex items-center gap-1 text-xs"
              title="Group Info"
            >
              <Users className="w-4 h-4 text-pulse-400" />
              <span className="hidden sm:inline">Info</span>
            </button>
          )}
        </div>
      </header>

      {/* ── Messages Viewport ───────────────────────────────────────────── */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className={`flex-1 overflow-y-auto p-4 space-y-1 relative transition-all duration-300 ${wallpaperClass}`}
      >
        {/* Loading older messages spinner */}
        {isLoadingOlderMessages && (
          <div className="flex justify-center py-2 text-xs text-muted">
            <Loader2 className="w-4 h-4 animate-spin text-pulse-400" />
          </div>
        )}

        {isLoadingMessages && convMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-pulse-500" />
            <span className="text-xs">Loading messages…</span>
          </div>
        ) : convMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-3 animate-fade-in">
            <div className="w-12 h-12 rounded-full bg-pulse-500/10 border border-pulse-500/20 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-pulse-400" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-primary">No messages here yet</p>
              <p className="text-xs text-muted max-w-xs">
                Send a message or wave to start the conversation!
              </p>
            </div>
          </div>
        ) : (
          itemsWithDividers.map((item) => {
            if (item.type === 'date_divider') {
              return (
                <div
                  key={item.id}
                  className="sticky top-2 z-10 flex justify-center my-3 select-none pointer-events-none"
                >
                  <span className="px-3 py-1 rounded-full text-[11px] font-semibold text-secondary bg-sidebar/80 backdrop-blur-md border border-border shadow-sm pointer-events-auto">
                    {formatDateSeparator(item.date)}
                  </span>
                </div>
              );
            }

            const isMatch = isSearching && matchingMessages.some((m) => m._id === item.message._id);
            const isCurrentMatch =
              isSearching && matchingMessages[currentMatchIndex]?._id === item.message._id;

            return (
              <MessageBubble
                key={item.id}
                message={item.message}
                isGroup={activeConversation.isGroup}
                onScrollToMessage={handleScrollToMessage}
                searchQuery={isSearching ? trimmedSearchQuery : ''}
                isSearchMatch={isMatch}
                isCurrentSearchMatch={isCurrentMatch}
              />
            );
          })
        )}
      </div>

      {/* ── Floating "New messages ↓" Pill Button ──────────────────────── */}
      {showScrollBottomPill && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-20 right-6 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-pulse-600 text-white text-xs font-semibold shadow-xl border border-pulse-400/30 hover:bg-pulse-500 transition-all duration-200 animate-slide-up"
        >
          <span>New messages</span>
          {unreadNewCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-white text-pulse-700 text-[10px] font-bold">
              {unreadNewCount}
            </span>
          )}
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      )}

      {/* ── Message Composer ────────────────────────────────────────────── */}
      <MessageComposer />

      {/* ── Group Info Drawer (Slide-over) ───────────────────────────────── */}
      <GroupInfoDrawer
        isOpen={showGroupDrawer}
        onClose={() => setShowGroupDrawer(false)}
      />
    </div>
  );
}
