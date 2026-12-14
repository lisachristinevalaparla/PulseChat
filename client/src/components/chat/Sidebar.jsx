import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '../../store/authStore.js';
import { useChatStore } from '../../store/chatStore.js';
import { useSocket } from '../../context/SocketContext.jsx';
import ThemeToggle from '../common/ThemeToggle.jsx';
import ConversationSkeleton from './ConversationSkeleton.jsx';
import WhatsAppTick from './WhatsAppTick.jsx';
import {
  MessageSquare,
  Users,
  UserPlus,
  Plus,
  Search,
  Settings,
  LogOut,
  X,
  Sparkles,
  LayoutDashboard,
} from 'lucide-react';

/**
 * Smart timestamp formatter:
 * - Today: "2:45 PM"
 * - Yesterday: "Yesterday"
 * - Within 7 days: "Wednesday"
 * - Older: "11/24/26"
 */
function formatSmartTime(isoDate) {
  if (!isoDate) return '';
  try {
    const date = new Date(isoDate);
    const now = new Date();

    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    if (isToday) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear();

    if (isYesterday) return 'Yesterday';

    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    if (diffDays < 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    }

    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export default function Sidebar({ onOpenNewChat, onOpenNewGroup }) {
  const navigate = useNavigate();
  const { authUser, logout, isLoggingOut } = useAuthStore();
  const {
    conversations,
    activeConversation,
    setActiveConversation,
    onlineUsers,
    unreadCounts,
    isLoadingConversations,
  } = useChatStore();

  const { isConnected } = useSocket();
  const [filterQuery, setFilterQuery] = useState('');

  // Helper to extract the counterpart user in 1-to-1 conversation
  const getOtherParticipant = (conv) => {
    if (!conv) return null;
    if (conv.isGroup) {
      return {
        name: conv.groupName || 'Group Chat',
        avatar: conv.groupAvatar || '',
        isGroup: true,
      };
    }
    return conv.participants?.find(
      (p) => (p._id || p).toString() !== authUser?._id?.toString()
    ) || {};
  };

  const isUserOnline = (userId) => {
    if (!userId) return false;
    return onlineUsers.includes(userId.toString());
  };

  // Filter conversations in real time by query
  const filteredConversations = conversations.filter((conv) => {
    if (!filterQuery.trim()) return true;
    const q = filterQuery.toLowerCase();
    const other = getOtherParticipant(conv);
    const nameMatch = other?.name?.toLowerCase().includes(q);
    const lastMsgMatch = conv.lastMessage?.text?.toLowerCase().includes(q);
    return nameMatch || lastMsgMatch;
  });

  return (
    <aside className="w-full md:w-[360px] flex-shrink-0 flex flex-col h-full bg-sidebar border-r border-border select-none">
      {/* ── Profile Header ─────────────────────────────────────────────── */}
      <div className="p-3.5 border-b border-border flex items-center justify-between bg-sidebar/80 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex-shrink-0">
            <img
              src={
                authUser?.avatar ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(
                  authUser?.name || 'User'
                )}&background=6366f1&color=fff`
              }
              alt={authUser?.name}
              className="w-10 h-10 rounded-full object-cover border border-pulse-500/30"
            />
            <span
              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-app ${
                isConnected ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              title={isConnected ? 'Connected' : 'Connecting…'}
            />
          </div>
          <div className="truncate">
            <h2 className="text-sm font-bold text-primary truncate">{authUser?.name}</h2>
            <p className="text-xs text-muted truncate">@{authUser?.username}</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-0.5">
          <ThemeToggle />
          <button
            onClick={() => navigate('/dashboard')}
            className="p-2 text-secondary hover:text-primary hover:bg-hover rounded-xl transition"
            title="Dashboard"
          >
            <LayoutDashboard className="w-4 h-4 text-pulse-400" />
          </button>
          <button
            onClick={onOpenNewChat}
            className="p-2 text-secondary hover:text-primary hover:bg-hover rounded-xl transition"
            title="New Chat"
          >
            <UserPlus className="w-4 h-4 text-pulse-400" />
          </button>
          <button
            onClick={onOpenNewGroup}
            className="p-2 text-secondary hover:text-primary hover:bg-hover rounded-xl transition"
            title="New Group"
          >
            <Users className="w-4 h-4 text-pulse-400" />
          </button>
          <button
            onClick={() => navigate('/settings')}
            className="p-2 text-secondary hover:text-primary hover:bg-hover rounded-xl transition"
            title="Settings"
          >
            <Settings className="w-4 h-4 text-pulse-400" />
          </button>
          <button
            onClick={logout}
            disabled={isLoggingOut}
            className="p-2 text-muted hover:text-rose-400 hover:bg-hover rounded-xl transition"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── Search & Filter Box ─────────────────────────────────────────── */}
      <div className="p-3 border-b border-border">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Search or filter chats…"
            className="w-full pl-9 pr-8 py-2 bg-input border border-border rounded-xl text-xs text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500/50 transition"
          />
          {filterQuery && (
            <button
              onClick={() => setFilterQuery('')}
              className="absolute right-2.5 top-2.5 text-muted hover:text-primary"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ── Chat List ───────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-2 py-1.5 space-y-0.5">
        {isLoadingConversations && conversations.length === 0 ? (
          <ConversationSkeleton />
        ) : filteredConversations.length === 0 ? (
          <div className="p-8 text-center text-muted space-y-3">
            <MessageSquare className="w-8 h-8 mx-auto text-muted" />
            <p className="text-xs">
              {filterQuery ? 'No chats match your search.' : 'No conversations yet.'}
            </p>
            <button
              onClick={onOpenNewChat}
              className="btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Start New Chat</span>
            </button>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filteredConversations.map((conv) => {
              const other = getOtherParticipant(conv);
              const isConvOnline = other?._id ? isUserOnline(other._id) : false;
              const isSelected = activeConversation?._id === conv._id;
              const unread = unreadCounts[conv._id] || 0;
              const lastMsg = conv.lastMessage;
              const isLastMsgFromMe =
                (lastMsg?.sender?._id || lastMsg?.sender)?.toString() ===
                authUser?._id?.toString();

              return (
                <motion.button
                  key={conv._id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setActiveConversation(conv)}
                  className={`w-full p-2.5 flex items-center gap-3 rounded-xl text-left transition-all ${
                    isSelected
                      ? 'bg-pulse-600/20 border-l-4 border-pulse-500 shadow-md'
                      : 'hover:bg-input'
                  }`}
                >
                  {/* Avatar with Online Green Dot */}
                  <div className="relative flex-shrink-0">
                    {conv.isGroup ? (
                      <div className="w-12 h-12 rounded-full bg-pulse-600/30 border border-pulse-500/40 flex items-center justify-center font-bold text-pulse-300">
                        {conv.groupName?.charAt(0)?.toUpperCase() || 'G'}
                      </div>
                    ) : (
                      <img
                        src={
                          other?.avatar ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            other?.name || 'User'
                          )}&background=6366f1&color=fff`
                        }
                        alt={other?.name}
                        className="w-12 h-12 rounded-full object-cover border border-border"
                      />
                    )}

                    {isConvOnline && !conv.isGroup && (
                      <span
                        className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-app animate-pulse"
                        title="Online"
                      />
                    )}
                  </div>

                  {/* Chat Metadata */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-sm truncate font-medium ${
                          unread > 0 ? 'text-primary font-bold' : 'text-secondary'
                        }`}
                      >
                        {other?.name}
                      </span>
                      {lastMsg?.createdAt && (
                        <span className="text-[10px] text-muted flex-shrink-0 font-medium">
                          {formatSmartTime(lastMsg.createdAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1 mt-0.5">
                      <p className="text-xs text-muted truncate flex items-center gap-1">
                        {lastMsg ? (
                          <>
                            {isLastMsgFromMe && (
                              <span className="inline-flex items-center mr-0.5">
                                <WhatsAppTick status={lastMsg.status} />
                              </span>
                            )}
                            <span className="truncate">
                              {conv.isGroup && !isLastMsgFromMe && lastMsg.sender?.name
                                ? `${lastMsg.sender.name}: `
                                : ''}
                              {lastMsg.text ||
                                (lastMsg.type === 'image'
                                  ? '📷 Photo'
                                  : lastMsg.fileName
                                  ? `📎 ${lastMsg.fileName}`
                                  : '📎 Attachment')}
                            </span>
                          </>
                        ) : (
                          <span className="italic text-muted">No messages yet</span>
                        )}
                      </p>

                      {unread > 0 && (
                        <motion.span
                          key={unread}
                          initial={{ scale: 0.6 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                          className="flex-shrink-0 bg-pulse-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full min-w-4 text-center shadow-sm shadow-pulse-500/50"
                        >
                          {unread}
                        </motion.span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </aside>
  );
}
