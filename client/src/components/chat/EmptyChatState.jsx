import React from 'react';
import { motion } from 'framer-motion';
import { MessageSquare, ShieldCheck, Zap, Sparkles } from 'lucide-react';
import { useMotionSettings } from '../../hooks/useMotionSettings.js';

/**
 * Empty state shown on desktop when no conversation is selected.
 */
export default function EmptyChatState({ onStartNewChat }) {
  const { enable3DEffects, reducedMotion } = useMotionSettings();
  const canAnimate = enable3DEffects && !reducedMotion;

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-pulse-950/20 via-surface to-surface">
      <div className="glass max-w-md w-full p-8 rounded-3xl border border-border shadow-2xl flex flex-col items-center space-y-6 animate-fade-in">
        {/* Rotating 3D-styled bubble cluster */}
        <motion.div
          animate={canAnimate ? { rotateY: [0, 18, -18, 0], y: [0, -5, 0] } : undefined}
          transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut' }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative"
        >
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pulse-500/30 to-indigo-700/40 border border-pulse-500/40 flex items-center justify-center shadow-lg shadow-pulse-500/20">
            <MessageSquare className="w-10 h-10 text-pulse-400" />
          </div>
          <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-pink-500/25 border border-pink-400/40 flex items-center justify-center backdrop-blur-sm">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          </span>
          <span className="absolute -bottom-2 -left-2 w-6 h-6 rounded-full bg-sky-500/25 border border-sky-400/40 backdrop-blur-sm" />
        </motion.div>

        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-primary tracking-tight flex items-center justify-center gap-2">
            Pulse for Web
            <Sparkles className="w-4 h-4 text-pulse-400" />
          </h2>
          <p className="text-sm text-muted leading-relaxed">
            Send and receive real-time messages with end-to-end reliability, instant typing status, and WhatsApp-style receipts.
          </p>
        </div>

        <div className="w-full pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={onStartNewChat}
            className="btn-primary w-full sm:w-auto text-xs py-2.5 px-5 flex items-center justify-center gap-2 shadow-pulse-500/20"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Start a Conversation</span>
          </button>
        </div>

        <div className="pt-4 border-t border-border flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="w-4 h-4 text-emerald-400/80" />
          <span>Real-time presence & multi-tab synced</span>
        </div>
      </div>
    </div>
  );
}
