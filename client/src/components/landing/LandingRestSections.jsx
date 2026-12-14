import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Image as ImageIcon,
  Palette,
  ShieldCheck,
  KeyRound,
  Gauge,
  CheckCircle2,
  Download,
  Smartphone,
  ChevronDown,
  ArrowRight,
  Zap,
  Globe,
  Moon,
} from 'lucide-react';
import { useMotionSettings } from '../../hooks/useMotionSettings.js';
import toast from 'react-hot-toast';

const SHOWCASE_STEPS = [
  {
    step: '01',
    title: 'Real-time Socket.io messaging',
    desc: 'Messages appear with optimistic UI, live typing indicators, and instant delivery/read ticks.',
    icon: MessageSquare,
    screenTitle: 'Maya Chen',
    screenBadge: 'Online',
    messages: [
      { from: 'them', text: 'Did the WebSocket update land?' },
      { from: 'me', text: 'Yes! Latency dropped below 20ms.' },
    ],
  },
  {
    step: '02',
    title: 'Rich media & full-screen lightbox',
    desc: 'Upload images and documents up to 10MB with inline previews and keyboard-navigable lightbox.',
    icon: ImageIcon,
    screenTitle: 'Pulse Core Team',
    screenBadge: '5 members',
    messages: [
      { from: 'them', text: 'Sharing the new architecture diagram.' },
      { from: 'me', text: 'Preview looks crisp in the lightbox!' },
    ],
  },
  {
    step: '03',
    title: 'Themes, accents & privacy controls',
    desc: 'Switch between dark and light mode, 5 accent palettes, 8 wallpapers, and granular privacy toggles.',
    icon: Palette,
    screenTitle: 'Appearance',
    screenBadge: 'Synced',
    messages: [
      { from: 'them', text: 'Read receipts & online status are optional.' },
      { from: 'me', text: 'Everything updates across devices instantly.' },
    ],
  },
];

const TRUE_HIGHLIGHTS = [
  {
    icon: Zap,
    title: 'Real-time messaging',
    value: 'Socket.io',
    desc: 'Instant message delivery, typing indicators, and live presence.',
  },
  {
    icon: Globe,
    title: 'Works on mobile and web',
    value: 'Responsive',
    desc: 'Fluid desktop split view and mobile-first navigation.',
  },
  {
    icon: Moon,
    title: 'Dark and light themes',
    value: '5 Accents',
    desc: 'Circular reveal theme toggle with custom chat wallpapers.',
  },
];

const TECH_STACK = [
  'React',
  'Node.js',
  'MongoDB',
  'Socket.io',
  'Tailwind CSS',
  'Vercel',
];

const SECURITY_ITEMS = [
  {
    icon: KeyRound,
    title: 'JWT in httpOnly cookies',
    desc: 'Session tokens are stored in httpOnly cookies with token-version revocation across devices.',
  },
  {
    icon: ShieldCheck,
    title: 'Hashed passwords',
    desc: 'Credentials are salted and hashed with bcrypt before ever touching the database.',
  },
  {
    icon: Gauge,
    title: 'Rate limiting',
    desc: 'API routes are protected against abuse with express-rate-limit request windows.',
  },
  {
    icon: CheckCircle2,
    title: 'Input validation',
    desc: 'Every payload is strictly validated on the server with Zod schemas.',
  },
];

const FAQS = [
  {
    q: 'Is Pulse free to use?',
    a: 'Yes. Create an account in seconds and start messaging across desktop and mobile browsers.',
  },
  {
    q: 'Can I control my online status and read receipts?',
    a: 'Yes. In Settings → Privacy you can toggle read receipts, online status visibility, and last seen visibility.',
  },
  {
    q: 'How are files and images handled?',
    a: 'Images and common documents up to 10MB are uploaded securely via Cloudinary with inline previews.',
  },
  {
    q: 'Can I install Pulse as an app?',
    a: 'Yes. Use the Install app button in the Download section when supported by your browser.',
  },
];

export default function LandingRestSections() {
  const { reducedMotion } = useMotionSettings();
  const [activeStep, setActiveStep] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const stepRefs = useRef([]);

  // Capture PWA beforeinstallprompt
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Scroll-linked showcase step observer
  useEffect(() => {
    const observers = stepRefs.current.map((el, idx) => {
      if (!el) return null;
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) setActiveStep(idx);
          });
        },
        { rootMargin: '-35% 0px -35% 0px', threshold: 0.1 }
      );
      obs.observe(el);
      return obs;
    });
    return () => observers.forEach((o) => o?.disconnect());
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        toast.success('Pulse installed!');
      }
      setDeferredPrompt(null);
    } else {
      toast('Use your browser menu → "Install app" or "Add to Home Screen"');
    }
  };

  const currentShowcase = SHOWCASE_STEPS[activeStep] || SHOWCASE_STEPS[0];

  return (
    <>
      {/* ── (1) Sticky Scroll-Linked Showcase ──────────────────────────────── */}
      <section aria-labelledby="showcase-heading" className="py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center space-y-2 mb-14">
            <span className="text-xs font-semibold uppercase tracking-widest text-pulse-400">
              Walkthrough
            </span>
            <h2 id="showcase-heading" className="text-3xl sm:text-4xl font-bold text-primary">
              Designed for every moment
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
            {/* Scrolling Steps */}
            <div className="space-y-8">
              {SHOWCASE_STEPS.map((item, idx) => {
                const Icon = item.icon;
                const isActive = activeStep === idx;
                return (
                  <button
                    key={item.step}
                    type="button"
                    ref={(el) => (stepRefs.current[idx] = el)}
                    onClick={() => setActiveStep(idx)}
                    className={`w-full text-left p-6 rounded-2xl border transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-pulse-400 ${
                      isActive
                        ? 'glass border-pulse-500/50 shadow-lg shadow-pulse-900/20'
                        : 'bg-input border-border opacity-60 hover:opacity-90'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-xs font-bold text-pulse-400">{item.step}</span>
                      <Icon className="w-4 h-4 text-pulse-400" />
                      <h3 className="text-lg font-bold text-primary">{item.title}</h3>
                    </div>
                    <p className="text-sm text-secondary leading-relaxed">{item.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Sticky Phone Mockup */}
            <div className="lg:sticky lg:top-28 flex justify-center">
              <div className="w-[300px] sm:w-[320px] rounded-[2.2rem] p-3 glass border border-border shadow-2xl">
                <div className="rounded-[1.7rem] bg-[#0c0c16] border border-border overflow-hidden">
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-input">
                    <div>
                      <p className="text-xs font-bold text-primary">
                        {currentShowcase.screenTitle}
                      </p>
                      <p className="text-[10px] text-emerald-400">
                        {currentShowcase.screenBadge}
                      </p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-pulse-500/20 text-pulse-300">
                      Step {currentShowcase.step}
                    </span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentShowcase.step}
                      initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.25 }}
                      className="p-4 space-y-3 min-h-[210px] flex flex-col justify-center"
                    >
                      {currentShowcase.messages.map((m, i) => (
                        <div
                          key={i}
                          className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs ${
                            m.from === 'me'
                              ? 'ml-auto bg-gradient-to-r from-pulse-600 to-indigo-600 text-white rounded-tr-sm'
                              : 'bg-input border border-border text-secondary rounded-tl-sm'
                          }`}
                        >
                          {m.text}
                        </div>
                      ))}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── (2) Truthful Highlights / Stat Cards ───────────────────────────── */}
      <section aria-labelledby="highlights-heading" className="py-16 px-4 sm:px-6">
        <h2 id="highlights-heading" className="sr-only">
          Platform highlights
        </h2>
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
          {TRUE_HIGHLIGHTS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ delay: reducedMotion ? 0 : idx * 0.08 }}
                className="rounded-2xl glass border border-border p-6 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-lg font-extrabold text-pulse-400">{item.value}</span>
                  <Icon className="w-5 h-5 text-muted" />
                </div>
                <h3 className="text-base font-bold text-primary">{item.title}</h3>
                <p className="text-xs text-secondary leading-relaxed">{item.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ── (3) Infinite Tech Stack Marquee ────────────────────────────────── */}
      <section aria-label="Technology stack" className="py-12 overflow-hidden border-y border-border bg-input">
        <div className="max-w-6xl mx-auto px-4 mb-4 text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted">
            Powered by modern open-source tech
          </span>
        </div>
        <div className="relative flex overflow-hidden">
          <motion.div
            animate={reducedMotion ? undefined : { x: ['0%', '-50%'] }}
            transition={{ repeat: Infinity, duration: 22, ease: 'linear' }}
            className="flex shrink-0 items-center gap-10 pr-10"
          >
            {[...TECH_STACK, ...TECH_STACK].map((tech, idx) => (
              <span
                key={`${tech}-${idx}`}
                className="text-lg sm:text-xl font-bold text-muted hover:text-primary transition whitespace-nowrap"
              >
                {tech}
              </span>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── (4) Security Section ───────────────────────────────────────────── */}
      <section id="security" aria-labelledby="security-heading" className="py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="text-center space-y-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              Security
            </span>
            <h2 id="security-heading" className="text-3xl sm:text-4xl font-bold text-primary">
              Protected at every layer
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SECURITY_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ delay: reducedMotion ? 0 : idx * 0.06 }}
                  className="rounded-2xl glass border border-border p-5 space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-primary">{item.title}</h3>
                  <p className="text-xs text-secondary leading-relaxed">{item.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── (5) Download Section (APK + PWA Install) ───────────────────────── */}
      <section id="download" aria-labelledby="download-heading" className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto rounded-3xl glass border border-border p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <h2 id="download-heading" className="text-2xl sm:text-3xl font-bold text-primary">
              Take Pulse everywhere
            </h2>
            <p className="text-sm text-secondary max-w-md">
              Install the web app on your device or grab the Android companion APK.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleInstallPwa}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-pulse-600 hover:bg-pulse-500 text-white text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-pulse-400"
            >
              <Download className="w-4 h-4" />
              Install app
            </button>
            <a
              href="#download"
              onClick={(e) => {
                e.preventDefault();
                toast('Android APK download coming soon');
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-input hover:bg-input border border-border text-secondary text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-pulse-400"
            >
              <Smartphone className="w-4 h-4 text-emerald-400" />
              Download APK
            </a>
          </div>
        </div>
      </section>

      {/* ── (6) FAQ Accordion ──────────────────────────────────────────────── */}
      <section id="faq" aria-labelledby="faq-heading" className="py-16 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-6">
          <h2 id="faq-heading" className="text-3xl font-bold text-primary text-center">
            Frequently asked questions
          </h2>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl glass border border-border overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-semibold text-primary hover:bg-input transition focus:outline-none focus-visible:ring-2 focus-visible:ring-pulse-400"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-muted transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-secondary leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── (7) Final CTA Banner ───────────────────────────────────────────── */}
      <section aria-labelledby="cta-heading" className="py-16 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto relative rounded-3xl overflow-hidden border border-pulse-500/30 p-8 sm:p-14 text-center space-y-5 bg-sidebar">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{
              background:
                'radial-gradient(circle at 50% 0%, var(--accent-500), transparent 70%)',
            }}
          />
          <div className="relative z-10 space-y-4">
            <h2 id="cta-heading" className="text-3xl sm:text-4xl font-extrabold text-primary">
              Ready to start a conversation?
            </h2>
            <p className="text-sm sm:text-base text-secondary max-w-lg mx-auto">
              Create your free Pulse account and experience real-time messaging today.
            </p>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-gradient-to-r from-pulse-600 to-indigo-600 hover:from-pulse-500 hover:to-indigo-500 text-white font-semibold text-sm shadow-xl shadow-pulse-600/30 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Get started for free
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── (8) Footer ─────────────────────────────────────────────────────── */}
      <footer className="border-t border-border py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted">
          <p>© {new Date().getFullYear()} Pulse Chat. Built with React, Node.js & Socket.io.</p>
          <div className="flex items-center gap-5">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary transition focus:outline-none focus-visible:ring-2 focus-visible:ring-pulse-400 rounded"
            >
              GitHub
            </a>
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary transition focus:outline-none focus-visible:ring-2 focus-visible:ring-pulse-400 rounded"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
