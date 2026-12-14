import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Play, CheckCheck, ShieldCheck } from 'lucide-react';
import { useMotionSettings } from '../../hooks/useMotionSettings.js';
import HeroScene from '../common/HeroScene.jsx';

const HEADLINE_WORDS = ['Conversations', 'that', 'feel', 'alive.'];

export default function LandingHero({ onScrollTo }) {
  const { enable3DEffects, reducedMotion } = useMotionSettings();
  const phoneRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const can3D = enable3DEffects && !reducedMotion;

  const handleMouseMove = (e) => {
    if (!can3D || !phoneRef.current) return;
    const rect = phoneRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-y * 14).toFixed(2)),
      ry: Number((x * 16).toFixed(2)),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <section className="relative pt-14 pb-20 sm:pt-20 sm:pb-28 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Left: Copy + CTAs */}
        <div className="space-y-6 text-center lg:text-left">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
            {HEADLINE_WORDS.map((word, idx) => (
              <motion.span
                key={word}
                initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: reducedMotion ? 0 : idx * 0.09,
                  duration: 0.45,
                  ease: 'easeOut',
                }}
                className="inline-block mr-3 bg-gradient-to-r from-primary via-pulse-500 to-pink-500 bg-clip-text text-transparent"
              >
                {word}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reducedMotion ? 0 : 0.35, duration: 0.45 }}
            className="text-base sm:text-lg text-secondary max-w-xl mx-auto lg:mx-0 leading-relaxed"
          >
            Instant messaging crafted with glassmorphic depth, real-time presence, media sharing, and zero-noise speed across desktop and mobile.
          </motion.p>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reducedMotion ? 0 : 0.45, duration: 0.45 }}
            className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3"
          >
            <Link
              to="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-pulse-600 to-indigo-600 hover:from-pulse-500 hover:to-indigo-500 text-white font-semibold text-sm shadow-xl shadow-pulse-600/30 transition"
            >
              Get started
              <ArrowRight className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => onScrollTo?.('#preview')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-input hover:bg-input border border-border text-secondary font-medium text-sm transition"
            >
              <Play className="w-4 h-4 text-pulse-400" />
              See how it works
            </button>
          </motion.div>

          <p className="text-xs sm:text-sm text-muted flex items-center justify-center lg:justify-start gap-2 pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Real-time. Secure. Open source.</span>
          </p>
        </div>

        {/* Right: 3D HeroScene behind Floating Parallax Phone Mockup */}
        <div
          ref={phoneRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="relative flex justify-center lg:justify-end"
          style={{ perspective: '1000px' }}
        >
          <div className="absolute -inset-6 z-0 pointer-events-none">
            <HeroScene />
          </div>
          <motion.div
            animate={
              reducedMotion
                ? undefined
                : { y: [0, -10, 0] }
            }
            transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}
            style={
              can3D
                ? {
                    transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                    transition: 'transform 0.14s ease-out',
                  }
                : undefined
            }
            className="w-[300px] sm:w-[325px] rounded-[2.2rem] p-3 bg-sidebar/90 border border-border shadow-2xl shadow-pulse-900/40 backdrop-blur-xl"
          >
            {/* Phone Screen */}
            <div className="rounded-[1.7rem] bg-[#0c0c16] border border-border overflow-hidden">
              {/* Mock Header */}
              <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-input">
                <div className="flex items-center gap-2.5">
                  <div className="relative">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-pulse-500 to-pink-500 flex items-center justify-center text-xs font-bold text-white">
                      M
                    </div>
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#0c0c16]" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-primary">Maya Chen</p>
                    <p className="text-[10px] text-emerald-400">Online</p>
                  </div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-pulse-500/20 text-pulse-300">
                  Live
                </span>
              </div>

              {/* Mock Messages */}
              <div className="p-3.5 space-y-2.5 text-xs">
                <div className="max-w-[82%] rounded-2xl rounded-tl-sm bg-input border border-border px-3 py-2 text-secondary">
                  Just pushed the new glassmorphism theme!
                </div>
                <div className="ml-auto max-w-[82%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-pulse-600 to-indigo-600 px-3 py-2 text-white flex flex-col gap-1">
                  <span>Looks unreal. Latency is under 20ms too.</span>
                  <span className="self-end flex items-center gap-1 text-[9px] text-secondary">
                    2:41 PM <CheckCheck className="w-3 h-3 text-sky-300" />
                  </span>
                </div>
                <div className="max-w-[78%] rounded-2xl rounded-tl-sm bg-input border border-border px-3 py-2 text-secondary">
                  Ready for launch?
                </div>
                <div className="ml-auto max-w-[65%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-pulse-600 to-indigo-600 px-3 py-2 text-white flex items-center justify-between gap-2">
                  <span>Ship it!</span>
                  <CheckCheck className="w-3 h-3 text-sky-300 flex-shrink-0" />
                </div>
              </div>

              {/* Mock Composer */}
              <div className="px-3 py-2.5 border-t border-border flex items-center gap-2 bg-input">
                <div className="flex-1 px-3 py-1.5 rounded-xl bg-input text-[11px] text-muted">
                  Type a message…
                </div>
                <div className="w-7 h-7 rounded-xl bg-pulse-600 flex items-center justify-center text-white text-[10px] font-bold">
                  ↑
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
