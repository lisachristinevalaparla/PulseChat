import React, { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import LandingNavbar from '../components/landing/LandingNavbar.jsx';
import LandingHero from '../components/landing/LandingHero.jsx';
import LandingDemoAndFeatures from '../components/landing/LandingDemoAndFeatures.jsx';
import LandingRestSections from '../components/landing/LandingRestSections.jsx';
import { useMotionSettings } from '../hooks/useMotionSettings.js';

export default function LandingPage() {
  const { reducedMotion } = useMotionSettings();
  const lenisRef = useRef(null);

  useEffect(() => {
    if (reducedMotion) return;

    const lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    let rafId;
    function raf(time) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  const handleScrollTo = (selector) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(selector, { offset: -72 });
    } else {
      document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-app text-primary relative overflow-x-hidden">
      {/* Animated Aurora Gradient Background + Subtle Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className={`absolute -top-40 -left-32 w-[34rem] h-[34rem] rounded-full blur-3xl opacity-30 ${
            reducedMotion ? '' : 'animate-pulse'
          }`}
          style={{ background: 'radial-gradient(circle, var(--accent-500), transparent 70%)' }}
        />
        <div
          className="absolute top-1/3 -right-40 w-[32rem] h-[32rem] rounded-full blur-3xl opacity-20"
          style={{ background: 'radial-gradient(circle, #ec4899, transparent 70%)' }}
        />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      <div className="relative z-10">
        <LandingNavbar onScrollTo={handleScrollTo} />
        <main>
          <LandingHero onScrollTo={handleScrollTo} />
          <LandingDemoAndFeatures />
          <LandingRestSections />
        </main>
      </div>
    </div>
  );
}
