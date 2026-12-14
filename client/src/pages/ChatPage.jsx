import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useChatStore } from '../store/chatStore.js';
import { useMotionSettings } from '../hooks/useMotionSettings.js';
import Sidebar from '../components/chat/Sidebar.jsx';
import ConversationPanel from '../components/chat/ConversationPanel.jsx';
import EmptyChatState from '../components/chat/EmptyChatState.jsx';
import NewChatModal from '../components/chat/NewChatModal.jsx';
import NewGroupModal from '../components/chat/NewGroupModal.jsx';

export default function ChatPage() {
  const { activeConversation, setActiveConversation, fetchConversations } = useChatStore();
  const { reducedMotion } = useMotionSettings();

  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Track window width for responsive layout
  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkIsMobile();
    window.addEventListener('resize', checkIsMobile);
    return () => window.removeEventListener('resize', checkIsMobile);
  }, []);

  // Fetch conversations on initial mount
  useEffect(() => {
    fetchConversations();
  }, []);

  // First-time 4-step onboarding tour with driver.js
  useEffect(() => {
    const TOUR_KEY = 'pulse_onboarding_done';
    if (localStorage.getItem(TOUR_KEY)) return;

    const timer = setTimeout(() => {
      const driverObj = driver({
        showProgress: true,
        animate: !reducedMotion,
        steps: [
          {
            popover: {
              title: 'Welcome to Pulse!',
              description: 'Let us take a quick 4-step tour of your new workspace.',
            },
          },
          {
            element: '#tour-nav-rail',
            popover: {
              title: 'Quick Navigation',
              description: 'Switch seamlessly between Chats, Dashboard, Profile, and Settings.',
            },
          },
          {
            element: '#tour-chat-sidebar',
            popover: {
              title: 'Conversations & Search',
              description: 'Filter your conversations, start new chats, or create group channels.',
            },
          },
          {
            popover: {
              title: 'Command Palette (Ctrl/Cmd + K)',
              description: 'Press Ctrl+K (or Cmd+K) anytime to jump to chats, users, or actions.',
            },
          },
        ],
        onDestroyed: () => {
          localStorage.setItem(TOUR_KEY, 'true');
        },
      });
      driverObj.drive();
    }, 800);

    return () => clearTimeout(timer);
  }, [reducedMotion]);

  return (
    <div className="flex h-full w-full overflow-hidden bg-app text-primary">
      {/* ── DESKTOP LAYOUT (md and above) ─────────────────────────────────── */}
      <div className="hidden md:flex w-full h-full overflow-hidden">
        {/* Left Sidebar (fixed 360px) */}
        <div id="tour-chat-sidebar" className="h-full flex-shrink-0">
          <Sidebar
            onOpenNewChat={() => setShowNewChatModal(true)}
            onOpenNewGroup={() => setShowNewGroupModal(true)}
          />
        </div>

        {/* Right Conversation Panel or Empty State */}
        {activeConversation ? (
          <ConversationPanel onBack={() => setActiveConversation(null)} />
        ) : (
          <EmptyChatState onStartNewChat={() => setShowNewChatModal(true)} />
        )}
      </div>

      {/* ── MOBILE LAYOUT (under md with slide transition) ────────────────── */}
      <div className="flex md:hidden w-full h-full relative overflow-hidden">
        <AnimatePresence initial={false} mode="wait">
          {!activeConversation ? (
            <motion.div
              key="mobile-sidebar"
              initial={{ x: '-100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 240 }}
              className="w-full h-full"
            >
              <Sidebar
                onOpenNewChat={() => setShowNewChatModal(true)}
                onOpenNewGroup={() => setShowNewGroupModal(true)}
              />
            </motion.div>
          ) : (
            <motion.div
              key="mobile-conversation"
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 240 }}
              className="w-full h-full"
            >
              <ConversationPanel onBack={() => setActiveConversation(null)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Modals ────────────────────────────────────────────────────────── */}
      <NewChatModal
        isOpen={showNewChatModal}
        onClose={() => setShowNewChatModal(false)}
      />

      <NewGroupModal
        isOpen={showNewGroupModal}
        onClose={() => setShowNewGroupModal(false)}
      />
    </div>
  );
}
