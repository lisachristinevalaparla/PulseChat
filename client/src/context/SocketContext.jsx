import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';
import { useNotificationsAndTitle, triggerDesktopNotification, playNotificationChime } from '../hooks/useNotificationsAndTitle.js';
import { isNativePlatform, getCachedNativeToken } from '../utils/capacitor.js';
import { RefreshCw, WifiOff } from 'lucide-react';

const SocketContext = createContext({
  socket: null,
  isConnected: false,
  isReconnecting: false,
});

export const useSocket = () => useContext(SocketContext);

// Global reference so non-React files (like Zustand store actions) can access socket
let globalSocket = null;
export const getActiveSocket = () => globalSocket;

/**
 * SocketProvider:
 * - Automatically connects when authUser is logged in (using withCredentials).
 * - Disconnects on logout.
 * - Automatically reconnects when network drops.
 * - Displays a sleek "Reconnecting..." banner when disconnected.
 * - Dispatches all real-time socket events into the Zustand chat store.
 */
export function SocketProvider({ children }) {
  const { authUser } = useAuthStore();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const socketRef = useRef(null);

  // Hook handles tab title unread count and notification permission
  useNotificationsAndTitle();

  useEffect(() => {
    // If not authenticated, disconnect if any socket was open
    if (!authUser) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        globalSocket = null;
        setSocket(null);
        setIsConnected(false);
        setIsReconnecting(false);
      }
      return;
    }

    // Clean up any existing socket before creating a new one (StrictMode-safe)
    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    // Server URL
    const serverUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

    // Initialize Socket.io connection with credentials & auto-reconnect
    const nativeToken = isNativePlatform() ? getCachedNativeToken() : null;
    const newSocket = io(serverUrl, {
      withCredentials: true,
      ...(nativeToken ? { auth: { token: nativeToken } } : {}),
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    });

    socketRef.current = newSocket;
    globalSocket = newSocket;
    setSocket(newSocket);

    // ── Connection Status Handlers ──────────────────────────────────────────
    const onConnect = () => {
      setIsConnected(true);
      setIsReconnecting(false);
    };
    const onDisconnect = (reason) => {
      setIsConnected(false);
      if (reason !== 'io client disconnect') {
        setIsReconnecting(true);
      }
    };
    const onConnectError = () => {
      setIsConnected(false);
      setIsReconnecting(true);
    };
    const onReconnectAttempt = () => setIsReconnecting(true);
    const onReconnect = () => {
      setIsConnected(true);
      setIsReconnecting(false);
    };

    newSocket.on('connect', onConnect);
    newSocket.on('disconnect', onDisconnect);
    newSocket.on('connect_error', onConnectError);
    newSocket.on('reconnect_attempt', onReconnectAttempt);
    newSocket.on('reconnect', onReconnect);

    // ── Wire Inbound Socket Events to Zustand Chat Store ────────────────────
    const onPresenceList = (onlineList) => {
      useChatStore.getState().handlePresenceList(onlineList);
    };
    const onPresenceOnline = (data) => {
      useChatStore.getState().handleUserOnline(data);
    };
    const onPresenceOffline = (data) => {
      useChatStore.getState().handleUserOffline(data);
    };
    const handleIncomingMessage = (message) => {
      useChatStore.getState().handleNewMessage(message);

      const isFromMe =
        (message.sender?._id || message.sender)?.toString() === authUser?._id?.toString();

      if (!isFromMe && typeof document !== 'undefined' && document.hidden) {
        const notificationsEnabled = authUser?.settings?.notificationsEnabled !== false;
        const notificationSound = authUser?.settings?.notificationSound !== false;

        if (notificationsEnabled) {
          triggerDesktopNotification(message);
        }
        if (notificationSound) {
          playNotificationChime();
        }
      }
    };
    const onMessageDelivered = (data) => {
      useChatStore.getState().handleMessageDelivered(data);
    };
    const onMessageRead = (data) => {
      useChatStore.getState().handleMessageRead(data);
    };
    const onTypingStart = (data) => {
      useChatStore.getState().handleTypingStart(data);
    };
    const onTypingStop = (data) => {
      useChatStore.getState().handleTypingStop(data);
    };
    const onMessageDeleted = (data) => {
      useChatStore.getState().handleMessageDeleted(data);
    };
    const onConversationNew = (conversation) => {
      useChatStore.getState().handleNewConversation(conversation);
    };
    const onGroupUpdated = (conversation) => {
      useChatStore.getState().handleGroupUpdated(conversation);
    };
    const onGroupMemberRemoved = (data) => {
      useChatStore.getState().handleGroupMemberRemoved(data);
    };

    newSocket.on('presence:list', onPresenceList);
    newSocket.on('presence:online', onPresenceOnline);
    newSocket.on('presence:offline', onPresenceOffline);
    newSocket.on('message:new', handleIncomingMessage);
    newSocket.on('message:delivered', onMessageDelivered);
    newSocket.on('message:read', onMessageRead);
    newSocket.on('typing:start', onTypingStart);
    newSocket.on('typing:stop', onTypingStop);
    newSocket.on('message:deleted', onMessageDeleted);
    newSocket.on('conversation:new', onConversationNew);
    newSocket.on('group:updated', onGroupUpdated);
    newSocket.on('group:member_removed', onGroupMemberRemoved);

    // Cleanup on unmount or when authUser changes (every socket.on has a matching socket.off)
    return () => {
      newSocket.off('connect', onConnect);
      newSocket.off('disconnect', onDisconnect);
      newSocket.off('connect_error', onConnectError);
      newSocket.off('reconnect_attempt', onReconnectAttempt);
      newSocket.off('reconnect', onReconnect);
      newSocket.off('presence:list', onPresenceList);
      newSocket.off('presence:online', onPresenceOnline);
      newSocket.off('presence:offline', onPresenceOffline);
      newSocket.off('message:new', handleIncomingMessage);
      newSocket.off('message:delivered', onMessageDelivered);
      newSocket.off('message:read', onMessageRead);
      newSocket.off('typing:start', onTypingStart);
      newSocket.off('typing:stop', onTypingStop);
      newSocket.off('message:deleted', onMessageDeleted);
      newSocket.off('conversation:new', onConversationNew);
      newSocket.off('group:updated', onGroupUpdated);
      newSocket.off('group:member_removed', onGroupMemberRemoved);
      newSocket.disconnect();
      socketRef.current = null;
      globalSocket = null;
      setSocket(null);
      setIsConnected(false);
      setIsReconnecting(false);
    };
  }, [authUser?._id]);

  return (
    <SocketContext.Provider value={{ socket, isConnected, isReconnecting }}>
      {/* Small Reconnecting Banner when disconnected and user is logged in */}
      {authUser && !isConnected && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-2 px-4 py-1.5 text-xs font-medium text-amber-200 bg-amber-950/80 border-b border-amber-500/30 backdrop-blur-md shadow-lg animate-fade-in"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400" />
          <span>
            {isReconnecting
              ? 'Reconnecting to Pulse server…'
              : 'Disconnected from Pulse real-time gateway'}
          </span>
        </div>
      )}
      {children}
    </SocketContext.Provider>
  );
}

export default SocketContext;
