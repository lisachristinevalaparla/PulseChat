import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap,
  Users,
  Image as ImageIcon,
  CheckCheck,
  Moon,
  Smartphone,
  Shield,
} from 'lucide-react';
import { useMotionSettings } from '../../hooks/useMotionSettings.js';

const DEMO_SCRIPT = [
  { id: 1, from: 'them', name: 'Alex', text: 'Hey! Did you test the live media upload?' },
  { id: 2, from: 'me', name: 'You', text: 'Yep — drag & drop + instant lightbox works.' },
  { id: 3, from: 'them', name: 'Alex', text: 'And read receipts update over Socket.io?' },
  { id: 4, from: 'me', name: 'You', text: 'Double ticks turn blue in real time!' },
];

const BENTO_FEATURES = [
  {
    icon: Zap,
    title: 'Real-time delivery',
    desc: 'Sub-second Socket.io messaging with optimistic UI and instant delivery ticks.',
    span: 'md:col-span-2',
    color: 'text-amber-400',
  },
  {
    icon: Users,
    title: 'Groups',
    desc: 'Create team or friend channels with member management and live typing indicators.',
    span: '',
    color: 'text-pulse-400',
  },
  {
    icon: ImageIcon,
    title: 'Media sharing',
    desc: 'Share images and documents up to 10MB with inline previews and a full-screen lightbox.',
    span: '',
    color: 'text-pink-400',
  },
  {
    icon: CheckCheck,
    title: 'Read receipts',
    desc: 'Know when messages are sent, delivered, and read — or toggle receipts off anytime.',
    span: '',
    color: 'text-sky-400',
  },
  {
    icon: Moon,
    title: 'Dark mode',
    desc: 'Theme-aware glassmorphism with 5 accent palettes, custom wallpapers, and smooth circular transitions.',
    span: '',
    color: 'text-indigo-400',
  },
  {
    icon: Smartphone,
    title: 'Android app',
    desc: 'Responsive mobile-first layout and native Android companion support on the go.',
    span: '',
    color: 'text-emerald-400',
  },
  {
    icon: Shield,
    title: 'Privacy controls',
    desc: 'Hide last seen, toggle online visibility, revoke all sessions, and control your data.',
    span: 'md:col-span-2',
    color: 'text-rose-400',
  },
];

function BentoCard({ feature, index, reducedMotion }) {
  const [glow, setGlow] = useState({ x: 50, y: 50, opacity: 0 });
  const Icon = feature.icon;

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setGlow({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      opacity: 1,
    });
  };

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.4, delay: reducedMotion ? 0 : index * 0.05 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setGlow((g) => ({ ...g, opacity: 0 }))}
      className={`relative overflow-hidden rounded-2xl glass border border-border p-6 group ${feature.span}`}
    >
      {/* Cursor-following glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: glow.opacity,
          background: `radial-gradient(circle at ${glow.x}% ${glow.y}%, rgba(99, 102, 241, 0.22), transparent 55%)`,
        }}
      />

      <div className="relative z-10 space-y-3">
        <motion.div
          whileHover={reducedMotion ? undefined : { scale: 1.12, rotate: 4 }}
          className={`w-10 h-10 rounded-xl bg-input border border-border flex items-center justify-center ${feature.color}`}
        >
          <Icon className="w-5 h-5" />
        </motion.div>
        <h3 className="text-base font-bold text-primary">{feature.title}</h3>
        <p className="text-sm text-secondary leading-relaxed">{feature.desc}</p>
      </div>
    </motion.div>
  );
}

export default function LandingDemoAndFeatures() {
  const { reducedMotion } = useMotionSettings();
  const [visibleCount, setVisibleCount] = useState(reducedMotion ? DEMO_SCRIPT.length : 1);
  const [isTyping, setIsTyping] = useState(false);

  // Auto-playing looping fake conversation (pure frontend, no backend calls)
  useEffect(() => {
    if (reducedMotion) {
      setVisibleCount(DEMO_SCRIPT.length);
      setIsTyping(false);
      return;
    }

    let timer;
    if (visibleCount < DEMO_SCRIPT.length) {
      timer = setTimeout(() => {
        setIsTyping(true);
        timer = setTimeout(() => {
          setIsTyping(false);
          setVisibleCount((c) => c + 1);
        }, 900);
      }, 1100);
    } else {
      timer = setTimeout(() => {
        setVisibleCount(1);
      }, 2600);
    }

    return () => clearTimeout(timer);
  }, [visibleCount, reducedMotion]);

  const displayedMessages = DEMO_SCRIPT.slice(0, visibleCount);

  return (
    <>
      {/* ── Live Demo Preview Section ─────────────────────────────────────── */}
      <section id="preview" className="py-20 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto space-y-8">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            className="text-center space-y-2"
          >
            <span className="text-xs font-semibold uppercase tracking-widest text-pulse-400">
              Live Preview
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-primary">
              See Pulse in motion
            </h2>
            <p className="text-sm sm:text-base text-secondary max-w-xl mx-auto">
              Every keystroke, typing pulse, and read receipt feels instantaneous.
            </p>
          </motion.div>

          {/* Device Frame */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            className="rounded-3xl glass border border-border p-3 sm:p-4 shadow-2xl"
          >
            <div className="rounded-2xl bg-[#0d0d18] border border-border overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-input">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 text-xs font-semibold text-secondary">
                    #pulse-demo
                  </span>
                </div>
                <span className="text-[11px] text-emerald-400 font-medium">
                  Connected
                </span>
              </div>

              <div className="p-4 sm:p-6 space-y-3 min-h-[260px] flex flex-col justify-end">
                <AnimatePresence initial={false}>
                  {displayedMessages.map((msg) => {
                    const isMe = msg.from === 'me';
                    return (
                      <motion.div
                        key={msg.id}
                        initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={reducedMotion ? undefined : { opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] sm:max-w-[65%] px-4 py-2.5 rounded-2xl text-sm ${
                            isMe
                              ? 'bg-gradient-to-r from-pulse-600 to-indigo-600 text-white rounded-tr-sm'
                              : 'bg-input border border-border text-secondary rounded-tl-sm'
                          }`}
                        >
                          <p>{msg.text}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {isTyping && (
                  <div className="flex justify-start">
                    <div className="px-4 py-2.5 rounded-2xl rounded-tl-sm bg-input border border-border flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-white/60 animate-bounce" />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-white/60 animate-bounce"
                        style={{ animationDelay: '150ms' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-white/60 animate-bounce"
                        style={{ animationDelay: '300ms' }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Bento-Grid Features Section ───────────────────────────────────── */}
      <section id="features" className="py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-10">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            className="text-center space-y-2"
          >
            <span className="text-xs font-semibold uppercase tracking-widest text-pulse-400">
              Features
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-primary">
              Everything you need to stay in sync
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {BENTO_FEATURES.map((feature, idx) => (
              <BentoCard
                key={feature.title}
                feature={feature}
                index={idx}
                reducedMotion={reducedMotion}
              />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
