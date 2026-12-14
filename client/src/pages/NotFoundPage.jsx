import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Compass, ArrowLeft } from 'lucide-react';
import { useMotionSettings } from '../hooks/useMotionSettings.js';

export default function NotFoundPage() {
  const { reducedMotion } = useMotionSettings();

  return (
    <div className="min-h-screen bg-app text-primary flex flex-col items-center justify-center px-4 text-center">
      <motion.div
        animate={reducedMotion ? undefined : { y: [0, -8, 0] }}
        transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
        className="w-20 h-20 rounded-3xl bg-pulse-600/20 border border-pulse-500/30 flex items-center justify-center mb-6 shadow-xl shadow-pulse-900/30"
      >
        <Compass className="w-10 h-10 text-pulse-400" />
      </motion.div>

      <p className="text-xs font-bold uppercase tracking-widest text-pulse-400 mb-2">
        404 — Lost in the ether
      </p>
      <h1 className="text-3xl sm:text-4xl font-extrabold mb-3">
        This channel doesn&apos;t exist
      </h1>
      <p className="text-sm text-secondary max-w-md mb-6">
        Looks like you wandered off the map. Let&apos;s get you back to your conversations.
      </p>

      <Link
        to="/"
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-pulse-600 hover:bg-pulse-500 text-white text-sm font-semibold transition shadow-lg shadow-pulse-900/30"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Pulse
      </Link>
    </div>
  );
}
