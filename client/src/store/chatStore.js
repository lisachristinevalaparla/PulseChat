import { create } from 'zustand';
import { axiosInstance } from '../lib/axios.js';
import { useAuthStore } from './authStore.js';
import { getSocket } from '../lib/socket.js';
import { playSendSound, playReceiveSound } from '../utils/sound.js';
import toast from 'react-hot-toast';

/**
 * Pulse Real-time Chat Store (Zustand)
 *
 * Manages:
 * - Conversations list with live sorting & group management
 * - Active conversation & mobile view state
 * - Messages partitioned by conversation ID
 * - Cursor-based pagination (infinite scroll upward)
 * - Reply quote state
 * - Message deletion ('me' and 'everyone')
 * - Typing indicators by conversation ID
 * - Online users list (presence)
 * - Unread message counts
 * - Optimistic sending with WhatsApp-style tick states
 */
export const useChatStore = create((set, get) => ({
  conversations: [],
  activeConversation: null,
  selectedConversation: null, // alias for activeConversation
  messages: {},               // { [conversationId]: Array<Message> }
  typingUsers: {},            // { [conversationId]: Array<{ userId, username }> }
  onlineUsers: [],            // Array of online userId strings
  unreadCounts: {},           // { [conversationId]: number }
  replyingTo: null,           // message object currently being replied to
  hasMoreMessages: {},        // { [conversationId]: boolean }
  nextCursor: {},             // { [conversationId]: string | null }
  isLoadingConversations: false,
  isLoadingMessages: false,
  isLoadingOlderMessages: false,

  // ── 1. Fetch Conversations ─────────────────────────────────────────────────
  fetchConversations: async () => {
    set({ isLoadingConversations: true });
    try {
      const { data } = await axiosInstance.get('/conversations');
      const convs = data.conversations || [];

      const counts = {};
      convs.forEach((c) => {
        counts[c._id] = c.unreadCount || 0;
      });

      set({
        conversations: convs,
        unreadCounts: counts,
      });
      return convs;
    } catch (err) {
      console.error('Failed to load conversations:', err);
      return [];
    } finally {
      set({ isLoadingConversations: false });
    }
  },

  // ── 2. Select / Set Active Conversation ─────────────────────────────────────
  setActiveConversation: async (conversation) => {
    if (!conversation) {
      set({ activeConversation: null, selectedConversation: null, replyingTo: null });
      return;
    }

    const convId = conversation._id;
    set((state) => ({
      activeConversation: conversation,
      selectedConversation: conversation,
      replyingTo: null,
      unreadCounts: {
        ...state.unreadCounts,
        [convId]: 0,
      },
    }));

    // Fetch initial messages for this conversation if not already loaded
    if (!get().messages[convId] || get().messages[convId].length === 0) {
      await get().fetchMessages(convId);
    }

    // Mark unread messages as read
    const authUser = useAuthStore.getState().authUser;
    const currentMessages = get().messages[convId] || [];
    const unreadMsgs = currentMessages.filter(
      (m) =>
        m.sender?._id !== authUser?._id &&
        m.status !== 'read' &&
        !m.isOptimistic
    );

    const socket = getSocket();
    for (const msg of unreadMsgs) {
      if (socket?.connected) {
        socket.emit('message:read', { messageId: msg._id });
      }
      try {
        await axiosInstance.patch(`/messages/${msg._id}/read`);
      } catch {
        // silent fail for transient read marking
      }
    }
  },

  selectConversation: (conversation) => get().setActiveConversation(conversation),

  // ── 3. Fetch Initial Messages ──────────────────────────────────────────────
  fetchMessages: async (conversationId) => {
    if (!conversationId) return;
    set({ isLoadingMessages: true });
    try {
      const { data } = await axiosInstance.get(`/messages/${conversationId}?limit=30`);
      // API returns newest first (descending); reverse for chat timeline display
      const list = (data.messages || []).slice().reverse();

      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: list,
        },
        hasMoreMessages: {
          ...state.hasMoreMessages,
          [conversationId]: data.hasMore || false,
        },
        nextCursor: {
          ...state.nextCursor,
          [conversationId]: data.nextCursor || null,
        },
      }));
    } catch (err) {
      console.error(`Failed to fetch messages for conversation ${conversationId}:`, err);
    } finally {
      set({ isLoadingMessages: false });
    }
  },

  // ── 4. Infinite Scroll Upward (Fetch Older Messages) ───────────────────────
  fetchOlderMessages: async (conversationId) => {
    const hasMore = get().hasMoreMessages[conversationId];
    const cursor = get().nextCursor[conversationId];
    if (!conversationId || !hasMore || !cursor || get().isLoadingOlderMessages) return 0;

    set({ isLoadingOlderMessages: true });
    try {
      const { data } = await axiosInstance.get(
        `/messages/${conversationId}?cursor=${encodeURIComponent(cursor)}&limit=30`
      );

      const olderMessages = (data.messages || []).slice().reverse();

      set((state) => {
        const existing = state.messages[conversationId] || [];
        return {
          messages: {
            ...state.messages,
            [conversationId]: [...olderMessages, ...existing],
          },
          hasMoreMessages: {
            ...state.hasMoreMessages,
            [conversationId]: data.hasMore || false,
          },
          nextCursor: {
            ...state.nextCursor,
            [conversationId]: data.nextCursor || null,
          },
        };
      });

      return olderMessages.length;
    } catch (err) {
      console.error('Failed to load older messages:', err);
      return 0;
    } finally {
      set({ isLoadingOlderMessages: false });
    }
  },

  // ── 5. Reply Quote State ───────────────────────────────────────────────────
  setReplyingTo: (message) => set({ replyingTo: message }),
  clearReplyingTo: () => set({ replyingTo: null }),

  // ── 6. Optimistic Sending with WhatsApp Ticks ──────────────────────────────
  sendOptimisticMessage: async (conversationId, text = '', mediaData = {}) => {
    const trimmedText = text?.trim() || '';
    const hasMedia = Boolean(mediaData?.mediaUrl);
    if (!trimmedText && !hasMedia) return;
    if (!conversationId) return;

    const authUser = useAuthStore.getState().authUser;
    if (!authUser) return;

    const replyTarget = get().replyingTo;
    get().clearReplyingTo();

    // Temporary unique clientId for optimistic matching
    const clientId = `client_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    const optimisticMsg = {
      _id: clientId,
      clientId,
      conversationId,
      sender: {
        _id: authUser._id,
        name: authUser.name,
        username: authUser.username,
        avatar: authUser.avatar,
      },
      text: trimmedText,
      type: mediaData?.type || 'text',
      mediaUrl: mediaData?.mediaUrl || '',
      fileName: mediaData?.fileName || '',
      fileSize: mediaData?.fileSize || 0,
      status: 'sending', // clock tick icon
      replyTo: replyTarget
        ? {
            _id: replyTarget._id,
            text: replyTarget.text,
            sender: replyTarget.sender,
          }
        : null,
      readBy: [authUser._id],
      createdAt: new Date().toISOString(),
      isOptimistic: true,
    };

    // 1. Immediately append to state (instant visual feedback)
    playSendSound();
    set((state) => {
      const existing = state.messages[conversationId] || [];
      const updatedMessages = [...existing, optimisticMsg];

      // Update conversation's lastMessage
      const updatedConvs = state.conversations.map((c) =>
        c._id === conversationId
          ? { ...c, lastMessage: optimisticMsg, updatedAt: new Date().toISOString() }
          : c
      );

      return {
        messages: {
          ...state.messages,
          [conversationId]: updatedMessages,
        },
        conversations: updatedConvs,
      };
    });

    const payload = {
      conversationId,
      text: trimmedText,
      type: mediaData?.type || 'text',
      mediaUrl: mediaData?.mediaUrl || undefined,
      fileName: mediaData?.fileName || undefined,
      fileSize: mediaData?.fileSize || undefined,
      replyTo: replyTarget?._id || undefined,
      clientId,
    };

    const socket = getSocket();

    // 2. Send via socket with acknowledgment callback
    if (socket?.connected) {
      socket.emit('message:send', payload, (response) => {
        if (response?.success && response.message) {
          get().addMessage(conversationId, response.message);
        } else {
          console.error('Socket send error:', response?.error);
          get().updateMessageStatus(conversationId, clientId, 'failed');
        }
      });
    } else {
      // Fallback to REST API if socket is offline
      try {
        const { data } = await axiosInstance.post('/messages', payload);
        if (data.success && data.message) {
          get().addMessage(conversationId, data.message);
        }
      } catch (err) {
        console.error('REST send message fallback failed:', err);
        get().updateMessageStatus(conversationId, clientId, 'failed');
      }
    }
  },

  // Idempotent message insertion/replacement (dedupes by _id and clientId, preserves highest status)
  addMessage: (conversationId, serverMessage) => {
    if (!conversationId || !serverMessage) return;
    const rank = { failed: -1, sending: 0, sent: 1, delivered: 2, read: 3 };
    const pickStatus = (a, b) => ((rank[a] ?? 0) >= (rank[b] ?? 0) ? a : b);

    set((state) => {
      const list = state.messages[conversationId] || [];
      const incomingId = serverMessage._id?.toString();
      const incomingClientId = serverMessage.clientId;

      const existingIdx = list.findIndex(
        (m) =>
          (incomingId && m._id?.toString() === incomingId) ||
          (incomingClientId &&
            (m.clientId === incomingClientId || m._id === incomingClientId))
      );

      let updatedList;
      let mergedMessage;
      if (existingIdx !== -1) {
        const prev = list[existingIdx];
        mergedMessage = {
          ...prev,
          ...serverMessage,
          status: pickStatus(prev.status || 'sent', serverMessage.status || 'sent'),
          isOptimistic: false,
        };
        updatedList = list.map((m, idx) => (idx === existingIdx ? mergedMessage : m));
      } else {
        mergedMessage = { ...serverMessage, isOptimistic: false };
        updatedList = [...list, mergedMessage];
      }

      const updatedConvs = state.conversations.map((c) => {
        if (c._id !== conversationId) return c;
        const lastId = c.lastMessage?._id?.toString();
        const isSameLast =
          (incomingId && lastId === incomingId) ||
          (incomingClientId &&
            (c.lastMessage?.clientId === incomingClientId || lastId === incomingClientId));
        return isSameLast ? { ...c, lastMessage: mergedMessage } : c;
      });

      return {
        messages: {
          ...state.messages,
          [conversationId]: updatedList,
        },
        conversations: updatedConvs,
      };
    });
  },

  // Replace optimistic placeholder with real confirmed message from server
  replaceOptimisticMessage: (conversationId, _tempId, serverMessage) => {
    get().addMessage(conversationId, serverMessage);
  },

  // Update status of a specific message
  updateMessageStatus: (conversationId, messageId, status) => {
    set((state) => {
      const list = state.messages[conversationId] || [];
      const updatedList = list.map((msg) =>
        msg._id === messageId ? { ...msg, status } : msg
      );
      return {
        messages: {
          ...state.messages,
          [conversationId]: updatedList,
        },
      };
    });
  },

  // ── 7. Delete Message ──────────────────────────────────────────────────────
  deleteMessage: async (conversationId, messageId, mode = 'me') => {
    try {
      await axiosInstance.delete(`/messages/${messageId}?mode=${mode}`);
      set((state) => {
        const list = state.messages[conversationId] || [];
        if (mode === 'me') {
          // Remove from local array
          return {
            messages: {
              ...state.messages,
              [conversationId]: list.filter((m) => m._id !== messageId),
            },
          };
        } else {
          // Mode: everyone -> update in place
          return {
            messages: {
              ...state.messages,
              [conversationId]: list.map((m) =>
                m._id === messageId
                  ? { ...m, deletedForEveryone: true, text: 'This message was deleted' }
                  : m
              ),
            },
          };
        }
      });
      toast.success(mode === 'everyone' ? 'Deleted for everyone' : 'Deleted for you');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete message';
      toast.error(msg);
      throw err;
    }
  },

  // ── 8. Typing Indicators ───────────────────────────────────────────────────
  sendTypingStart: (conversationId) => {
    const socket = getSocket();
    if (socket?.connected && conversationId) {
      socket.emit('typing:start', { conversationId });
    }
  },

  sendTypingStop: (conversationId) => {
    const socket = getSocket();
    if (socket?.connected && conversationId) {
      socket.emit('typing:stop', { conversationId });
    }
  },

  // ── 9. Inbound Socket Event Handlers ───────────────────────────────────────

  // Presence List
  handlePresenceList: (onlineList) => {
    const ids = Array.isArray(onlineList) ? onlineList : [];
    set({ onlineUsers: ids });
  },

  // User online
  handleUserOnline: (payload) => {
    const userId = typeof payload === 'object' && payload?.userId ? payload.userId : payload;
    if (!userId) return;
    set((state) => {
      if (state.onlineUsers.includes(userId)) return state;
      return { onlineUsers: [...state.onlineUsers, userId] };
    });
  },

  // User offline
  handleUserOffline: (payload) => {
    const userId = typeof payload === 'object' && payload?.userId ? payload.userId : payload;
    if (!userId) return;
    set((state) => ({
      onlineUsers: state.onlineUsers.filter((id) => id !== userId),
    }));
  },

  // Inbound new message
  handleNewMessage: (message) => {
    if (!message || !message.conversationId) return;
    const convId = message.conversationId;
    const authUser = useAuthStore.getState().authUser;
    const currentActiveConv = get().activeConversation;
    const isActive = currentActiveConv?._id === convId;
    const isFromMe = message.sender?._id === authUser?._id;

    const socket = getSocket();

    if (!isFromMe) {
      playReceiveSound();
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(40);
      }
      if (socket?.connected) {
        socket.emit('message:delivered', { messageId: message._id });
      }

      if (isActive) {
        if (socket?.connected) {
          socket.emit('message:read', { messageId: message._id });
        }
        axiosInstance.patch(`/messages/${message._id}/read`).catch(() => {});
      }
    }

    // Idempotent insert/replace (dedupes by _id and clientId)
    get().addMessage(convId, message);

    set((state) => {
      const currentUnread = state.unreadCounts[convId] || 0;
      const newUnread = !isFromMe && !isActive ? currentUnread + 1 : currentUnread;

      const updatedConvs = state.conversations.map((c) => {
        if (c._id === convId) {
          return {
            ...c,
            lastMessage: message,
            unreadCount: newUnread,
            updatedAt: message.createdAt || new Date().toISOString(),
          };
        }
        return c;
      });

      updatedConvs.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));

      return {
        unreadCounts: {
          ...state.unreadCounts,
          [convId]: newUnread,
        },
        conversations: updatedConvs,
      };
    });
  },

  // Message delivered status update
  handleMessageDelivered: ({ messageId, conversationId }) => {
    if (!conversationId || !messageId) return;
    const targetId = messageId.toString();
    set((state) => {
      const list = state.messages[conversationId] || [];
      const updatedList = list.map((m) =>
        m._id?.toString() === targetId && m.status !== 'read'
          ? { ...m, status: 'delivered' }
          : m
      );
      const updatedConvs = state.conversations.map((c) =>
        c._id === conversationId &&
        c.lastMessage?._id?.toString() === targetId &&
        c.lastMessage?.status !== 'read'
          ? { ...c, lastMessage: { ...c.lastMessage, status: 'delivered' } }
          : c
      );
      return {
        messages: {
          ...state.messages,
          [conversationId]: updatedList,
        },
        conversations: updatedConvs,
      };
    });
  },

  // Message read status update
  handleMessageRead: ({ messageId, conversationId }) => {
    if (!conversationId || !messageId) return;
    const targetId = messageId.toString();
    set((state) => {
      const list = state.messages[conversationId] || [];
      const updatedList = list.map((m) =>
        m._id?.toString() === targetId ? { ...m, status: 'read' } : m
      );
      const updatedConvs = state.conversations.map((c) =>
        c._id === conversationId && c.lastMessage?._id?.toString() === targetId
          ? { ...c, lastMessage: { ...c.lastMessage, status: 'read' } }
          : c
      );
      return {
        messages: {
          ...state.messages,
          [conversationId]: updatedList,
        },
        conversations: updatedConvs,
      };
    });
  },

  // Message deleted
  handleMessageDeleted: ({ messageId, conversationId }) => {
    if (!conversationId || !messageId) return;
    set((state) => {
      const list = state.messages[conversationId] || [];
      return {
        messages: {
          ...state.messages,
          [conversationId]: list.map((m) =>
            m._id === messageId
              ? { ...m, deletedForEveryone: true, text: 'This message was deleted' }
              : m
          ),
        },
      };
    });
  },

  // Inbound new conversation (e.g. added to a group or new direct chat)
  handleNewConversation: (conversation) => {
    if (!conversation || !conversation._id) return;
    set((state) => {
      const exists = state.conversations.some((c) => c._id === conversation._id);
      if (exists) return state;
      return {
        conversations: [conversation, ...state.conversations],
      };
    });
  },

  // Group updated (e.g. member added/removed)
  handleGroupUpdated: (conversation) => {
    if (!conversation || !conversation._id) return;
    set((state) => {
      const updatedConvs = state.conversations.map((c) =>
        c._id === conversation._id ? { ...c, ...conversation } : c
      );
      const isCurrentActive = state.activeConversation?._id === conversation._id;
      return {
        conversations: updatedConvs,
        activeConversation: isCurrentActive
          ? { ...state.activeConversation, ...conversation }
          : state.activeConversation,
      };
    });
  },

  // Group member removed
  handleGroupMemberRemoved: ({ conversationId, userId }) => {
    const authUser = useAuthStore.getState().authUser;
    if (userId === authUser?._id) {
      // Current user was removed from group or left
      set((state) => ({
        conversations: state.conversations.filter((c) => c._id !== conversationId),
        activeConversation:
          state.activeConversation?._id === conversationId ? null : state.activeConversation,
      }));
    } else {
      // Another user was removed
      set((state) => {
        const updatedConvs = state.conversations.map((c) => {
          if (c._id === conversationId) {
            return {
              ...c,
              participants: (c.participants || []).filter((p) => (p._id || p) !== userId),
            };
          }
          return c;
        });
        const isCurrentActive = state.activeConversation?._id === conversationId;
        return {
          conversations: updatedConvs,
          activeConversation: isCurrentActive
            ? {
                ...state.activeConversation,
                participants: (state.activeConversation.participants || []).filter(
                  (p) => (p._id || p) !== userId
                ),
              }
            : state.activeConversation,
        };
      });
    }
  },

  // Typing start
  handleTypingStart: ({ conversationId, userId, username }) => {
    if (!conversationId || !userId) return;
    set((state) => {
      const current = state.typingUsers[conversationId] || [];
      if (current.some((u) => u.userId === userId)) return state;
      return {
        typingUsers: {
          ...state.typingUsers,
          [conversationId]: [...current, { userId, username: username || 'Someone' }],
        },
      };
    });
  },

  // Typing stop
  handleTypingStop: ({ conversationId, userId }) => {
    if (!conversationId || !userId) return;
    set((state) => {
      const current = state.typingUsers[conversationId] || [];
      return {
        typingUsers: {
          ...state.typingUsers,
          [conversationId]: current.filter((u) => u.userId !== userId),
        },
      };
    });
  },

  // Clear chat state on logout
  clearChat: () =>
    set({
      conversations: [],
      activeConversation: null,
      selectedConversation: null,
      messages: {},
      typingUsers: {},
      onlineUsers: [],
      unreadCounts: {},
      replyingTo: null,
      hasMoreMessages: {},
      nextCursor: {},
    }),
}));
