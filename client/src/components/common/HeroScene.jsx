import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useMotionSettings } from '../../hooks/useMotionSettings.js';

const LazyHeroSceneCanvas = lazy(() => import('./HeroSceneCanvas.jsx'));

function GradientBackdrop({ animate = true }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
      {/* Slowly shifting violet -> blue -> pink gradient glow */}
      <div
        className={`absolute -inset-8 opacity-45 blur-3xl ${animate ? 'animate-aurora-shift' : ''}`}
        style={{
          background:
            'radial-gradient(circle at 25% 30%, rgba(139, 92, 246, 0.55), transparent 55%), radial-gradient(circle at 75% 35%, rgba(59, 130, 246, 0.45), transparent 55%), radial-gradient(circle at 50% 80%, rgba(236, 72, 153, 0.45), transparent 55%)',
        }}
      />
      {/* Subtle CSS grid */}
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgb(var(--text-primary) / 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgb(var(--text-primary) / 0.35) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />
    </div>
  );
}

/**
 * Reusable 3D HeroScene:
 * - Lazy-loads React Three Fiber Canvas
 * - Caps DPR at 1.5 & pauses rendering when offscreen
 * - Renders shifting aurora glow + grid behind canvas
 * - Falls back to lightweight animated gradient when enable3DEffects=false,
 *   reducedMotion=true, or viewport width < 768px
 */
export default function HeroScene({ className = '' }) {
  const { enable3DEffects, reducedMotion } = useMotionSettings();
  const containerRef = useRef(null);
  const mouseRef = useRef({ x: 0, y: 0 });
  const [isVisible, setIsVisible] = useState(true);
  const [isWideScreen, setIsWideScreen] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    const onResize = () => setIsWideScreen(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setIsVisible(entry.isIntersecting));
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const shouldRender3D = enable3DEffects && !reducedMotion && isWideScreen;

  const handleMouseMove = (e) => {
    if (!shouldRender3D || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    mouseRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: ((e.clientY - rect.top) / rect.height) * 2 - 1,
    };
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className={`relative w-full h-full ${className}`}
    >
      <GradientBackdrop animate={!reducedMotion} />
      {shouldRender3D && (
        <div className="relative z-10 w-full h-full">
          <Suspense fallback={null}>
            <LazyHeroSceneCanvas isVisible={isVisible} mouseRef={mouseRef} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
