import React, { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';

const ORIGINAL_TITLE = 'Pulse – Real-time Chat';

/** Play a subtle, pleasant audio chime using Web Audio API */
export function playNotificationChime() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const audioCtx = new AudioContextClass();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    // Gentle two-tone chord (D5 -> A5)
    osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
    osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.08);

    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.35);
  } catch {
    // Autoplay restrictions or unsupported audio
  }
}

/**
 * Triggers a desktop notification if permissions are granted and document is hidden.
 */
export function triggerDesktopNotification(message, options = {}) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const senderName = message?.sender?.name || 'Pulse User';
  const body =
    message?.text ||
    (message?.type === 'image'
      ? '📷 Sent a photo'
      : message?.type === 'file'
      ? `📎 ${message?.fileName || 'Sent an attachment'}`
      : 'Sent a message');

  try {
    const notification = new Notification(senderName, {
      body,
      icon: message?.sender?.avatar || '/favicon.ico',
      badge: '/favicon.ico',
      tag: `pulse-${message?.conversationId || message?._id}`,
      renotify: true,
      ...options,
    });

    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch (err) {
    console.warn('Failed to display browser notification:', err);
  }
}

/**
 * Hook to manage:
 * 1. Document title with unread badge when the tab is hidden (e.g. "(3) Pulse").
 * 2. Requesting browser notification permission politely once after login.
 * 3. Clearing title badge immediately when the tab is focused / visible.
 */
export function useNotificationsAndTitle() {
  const { authUser } = useAuthStore();
  const unreadCounts = useChatStore((state) => state.unreadCounts);
  const isHiddenRef = useRef(typeof document !== 'undefined' ? document.hidden : false);

  // 1. Politely ask permission once after login
  useEffect(() => {
    if (!authUser) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    const alreadyAsked = localStorage.getItem('pulse_notifications_asked');
    if (Notification.permission === 'default' && !alreadyAsked) {
      // Prompt politely once with a non-intrusive interactive toast
      const timer = setTimeout(() => {
        toast(
          (t) =>
            React.createElement(
              'div',
              { className: 'flex items-center gap-3 select-none' },
              React.createElement('span', { className: 'text-xl' }, '🔔'),
              React.createElement(
                'div',
                { className: 'flex-1 text-xs' },
                React.createElement(
                  'p',
                  { className: 'font-semibold text-primary' },
                  'Enable Notifications?'
                ),
                React.createElement(
                  'p',
                  { className: 'text-secondary' },
                  'Get notified when you receive messages while in another tab.'
                )
              ),
              React.createElement(
                'div',
                { className: 'flex gap-1.5 flex-shrink-0' },
                React.createElement(
                  'button',
                  {
                    type: 'button',
                    onClick: () => {
                      localStorage.setItem('pulse_notifications_asked', 'true');
                      toast.dismiss(t.id);
                      Notification.requestPermission()
                        .then((perm) => {
                          if (perm === 'granted') {
                            toast.success('Notifications enabled!');
                          }
                        })
                        .catch(() => {});
                    },
                    className:
                      'px-2.5 py-1 bg-pulse-600 hover:bg-pulse-500 text-white rounded-lg text-xs font-semibold shadow-sm transition',
                  },
                  'Enable'
                ),
                React.createElement(
                  'button',
                  {
                    type: 'button',
                    onClick: () => {
                      localStorage.setItem('pulse_notifications_asked', 'true');
                      toast.dismiss(t.id);
                    },
                    className:
                      'px-2 py-1 text-muted hover:text-primary rounded-lg text-xs transition',
                  },
                  'Later'
                )
              )
            ),
          { duration: 8000, id: 'pulse-notification-permission-prompt' }
        );
      }, 1500);

      return () => clearTimeout(timer);
    }
  }, [authUser?._id]);

  // 2. Track total unread and tab visibility
  useEffect(() => {
    const totalUnread = Object.values(unreadCounts || {}).reduce(
      (sum, count) => sum + (count || 0),
      0
    );

    const updateTitle = () => {
      const isHidden = document.hidden;
      isHiddenRef.current = isHidden;

      if (isHidden && totalUnread > 0) {
        document.title = `(${totalUnread}) Pulse`;
      } else {
        document.title = ORIGINAL_TITLE;
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        // Clear title unread badge immediately when tab becomes visible
        document.title = ORIGINAL_TITLE;
      } else {
        updateTitle();
      }
    };

    const handleFocus = () => {
      // Clear title unread badge immediately when tab is focused
      isHiddenRef.current = false;
      document.title = ORIGINAL_TITLE;
    };

    updateTitle();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [unreadCounts]);

  return { playNotificationChime, triggerDesktopNotification };
}
